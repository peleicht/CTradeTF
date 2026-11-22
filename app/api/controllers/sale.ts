import { determineFee, getIP, postSale, sendPurchaseConfirmationEmail } from "@/lib/server";
import { applyDiscountToSale, appyDiscountCodesToSale } from "@/lib/server/discounts";
import { makeImageURL } from "@/lib/server/images";
import sendNotification from "@/lib/server/notifications";
import { cancelOrRefundThirdPartyPayment } from "@/lib/server/payments";
import paypal from "@/lib/server/payments/paypal";
import { isBalanceSale, isInternalSale, isShelfExpanderSale } from "@/lib/server/sale";
import { SHELF_EXPANDER_SPACE } from "@/lib/shared/config";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import MongoConfig from "@/mongo/MongoConfig";
import MongoItem, { IItem, PendingTypes } from "@/mongo/MongoItem";
import { PendingSaleDocument } from "@/mongo/PendingSale";
import Sale, { SaleDocument } from "@/mongo/Sale";
import User, { UserDocument } from "@/mongo/User";
import { BuyBody, BuyGenericItem, BuySpecificItem, CryptoType, IPendingSale, ISale, IUser, PaymentMethod } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import mongoose, { ClientSession } from "mongoose";
import { KEY_PAYMENT_FEE, REFERRAL_TIME } from "../config";
import { sendTradeOfferTransfer } from "./service";

/**
 * Create the sales from the buy parameters. Creates multiple sales for key checkout (if needed).
 * @param body
 * @param user
 * @param stop_on_missing Abort the sale if any items are missing.
 * @param min_time_since_last_update Minimum age of the last price update of the item. Used for api limits.
 * @returns [sales, items, missing_items, error_text]
 */
export async function constructSales(
	body: BuyBody,
	user: IUser,
	stop_on_missing = false,
	min_time_since_last_update?: number
): Promise<[IPendingSale[] | undefined, IItem[], (BuyGenericItem | BuySpecificItem)[], string | undefined]> {
	const { specific_items, generic_items } = body;

	if (specific_items?.length == 0 && generic_items?.length == 0) return [undefined, [], [], "Items not found"];

	let items: IItem[] = [];
	let missing_items: (BuyGenericItem | BuySpecificItem)[] = [];

	const specific_item_ids = specific_items?.map(item => item.id);

	const [[found_specific_items, missing_specific_items], [found_generic_items, missing_generic_items]] = await Promise.all([
		MongoItem.getSpecificItems(specific_items, user.steam_id, min_time_since_last_update),
		MongoItem.getGenericItems(generic_items, user.steam_id, specific_item_ids, min_time_since_last_update)
	]);
	missing_items = missing_items.concat(missing_specific_items);
	missing_items = missing_items.concat(missing_generic_items);

	items = found_specific_items.concat(found_generic_items);
	if (items.length == 0) return [undefined, [], missing_items, "Items not found"];

	if (stop_on_missing && missing_items.length > 0) return [undefined, items, missing_items, "Items not found"];

	let sales: (IPendingSale | undefined)[] = [];
	if (body.payment_method != "keys") {
		const sale = await constructSalesFromItems(
			items,
			user,
			body.payment_method,
			body.balance_first,
			body.auto_withdraw,
			body.indempotency_key,
			undefined,
			undefined,
			body.crypto_type
		);
		if (!sale) return [undefined, items, missing_items, "Unknown error"];

		const err = await appyDiscountCodesToSale(user, sale, body);
		if (err) return [undefined, items, missing_items, err];

		sales = [sale];
	} else {
		// make one sale per bot since user can accept/decline single trades
		// TODO make promo codes work with key checkout?
		const grouped_bot_items: Map<number, IItem[]> = new Map();
		for (let item of items) {
			if (!grouped_bot_items.has(item.bot_id)) grouped_bot_items.set(item.bot_id, []);
			grouped_bot_items.get(item.bot_id)!.push(item);
		}

		const key_price = await MongoConfig.getConfig<number>("offer_key_price");
		const bot_ids = Array.from(grouped_bot_items.keys());
		sales = await Promise.all(
			bot_ids.map(bot_id =>
				constructSalesFromItems(
					grouped_bot_items.get(bot_id)!,
					user,
					body.payment_method,
					body.balance_first,
					body.auto_withdraw,
					body.indempotency_key,
					key_price,
					bot_id,
					body.crypto_type
				)
			)
		);
	}

	const err_text = sales.includes(undefined) ? "Not enough balance" : undefined;
	const sales_filtered = sales.filter(sale => sale) as IPendingSale[];
	return [sales_filtered, items, missing_items, err_text];
}
/**
 * Create a sale from the items. This is the main function for creating sales.
 * @param items
 * @param user
 * @param payment_method
 * @param balance_first
 * @param auto_withdraw
 * @param key_price
 * @param bot_id
 * @returns
 */
async function constructSalesFromItems(
	items: IItem[],
	user: IUser,
	payment_method: PaymentMethod = "balance",
	balance_first = true,
	auto_withdraw = false,
	indempotency_key?: string,
	key_price?: number,
	bot_id?: number,
	crypto_type?: CryptoType
): Promise<IPendingSale | undefined> {
	const sale: IPendingSale = {
		_id: new mongoose.Types.ObjectId(),
		buyer: user.steam_id,
		cents: 0,
		auto_withdraw,
		status: "open",
		timestamp: Date.now(),
		items: [],
		payment: {
			method: payment_method,
			from_balance: 0,
			crypto_type
		},
		indempotency_key,
		from_ip_address: await getIP()
	};

	// add items
	for (let item of items) {
		sale.cents += item.cents;

		const found_item = sale.items.find(sale_item => sale_item.sku == item.sku && sale_item.price_per_item == item.cents && sale_item.seller == item.steam_id);
		if (found_item) found_item.ids.push(item.item.id!);
		else {
			sale.items.push({
				sku: item.sku,
				price_per_item: item.cents,
				seller: item.steam_id,
				ids: [item.item.id!],
				item: {
					name: item.full_name,
					img: makeImageURL(item.item)
				}
			});
		}
	}

	if (items.length == 0) return;

	// take balance from user if needed
	if (payment_method == "balance") {
		if (user.balance < sale.cents) return;
		sale.payment.from_balance = sale.cents;
	} else if (balance_first) {
		sale.payment.from_balance = Math.min(user.balance, sale.cents);
		if (sale.payment.from_balance == sale.cents) sale.payment.method = "balance";
	}

	// referral bonus
	if (user.referred_by && payment_method != "balance" && sale.cents >= 50 && user.createdAt.getTime() > Date.now() - REFERRAL_TIME) {
		sale.referral = {
			steam_id: user.referred_by,
			cents: Math.round(sale.cents * 0.01) // 1% of the sale value
		};
	}

	// calculate how many keys are needed if payment method is keys
	if (payment_method == "keys") {
		if (!key_price) return;

		// pay with keys, calculate how many keys are needed
		const [total_keys, from_balance] = calculateFullKeyPaymentInfo(sale.cents, key_price, sale.payment.from_balance);

		sale.payment.keys = total_keys;
		sale.payment.from_balance = from_balance;
		sale.bot_id = bot_id;
	}

	return sale;
}
export function calculateFullKeyPaymentInfo(total_cents: number, key_price: number, from_balance: number) {
	const cents = total_cents - from_balance;

	const keys_before_fee = cents / key_price;
	const keys_after_fee = keys_before_fee + keys_before_fee * KEY_PAYMENT_FEE;
	const total_keys = Math.ceil(keys_after_fee);
	const add_balance = Math.floor((total_keys - keys_after_fee) * key_price);

	from_balance -= add_balance;

	return [total_keys, from_balance];
}

/**
 * Complete a checkout, including transfering items and balance. This is the main function for buying items.
 * @param sale
 * @param session
 * @returns
 */
export async function transferItems(sale: IPendingSale, session?: ClientSession): Promise<SaleDocument> {
	if (!["open", "paid", "trade_sent", "review"].includes(sale.status)) {
		Logs.log("system", "transfer_status_error", sale._id + ": Sale has status " + sale.status, ELogLevel.ERROR);
		return sale as SaleDocument;
	}
	// check promo codes still good
	if (sale.promo_codes?.length) {
		const user = await User.getUserBySteamId(sale.buyer, session);
		if (!user) throw "Buyer not found";
		const original_cents = sale.items.filter(item => !item.from_promo).reduce((total, item) => total + item.price_per_item * item.ids.length, 0);
		for (let code of sale.promo_codes) {
			const result = await applyDiscountToSale(user, sale, code.code, original_cents);
			if (typeof result === "string") throw "Promo code " + code.code + " invalid: " + result;
		}
	}

	const completed_sale: ISale = {
		...sale,
		fee: 0, // set in giveCreditsToSeller
		status: !sale.auto_withdraw || isInternalSale(sale) ? "delivered" : "paid",
		items: sale.items.map(item => ({
			...item,
			fee_per_item: 0
		}))
	};
	sale.status = "ready";

	if (isBalanceSale(sale)) {
		await giveCreditsToBuyer(completed_sale, session);

		completed_sale.status = "delivered";
	} else {
		const buyer = await takeBalanceFromBuyer(sale, session); // these might also cause transaction errors when parallel ..?
		await giveCreditsToSeller(completed_sale, true, session);
		await giveItemsToBuyer(sale, session, buyer); // causes transaction error when in Promise.all

		autoWithdrawIfRequired(completed_sale);
	}

	completed_sale.timestamp = Date.now();
	return await Sale.setSale(completed_sale, session);
}
/**
 * Creates a trade offer for key checkouts.
 * @param sale
 * @param session
 * @returns
 */
export async function makeTradeOfferTransfer(sale: IPendingSale, session: ClientSession): Promise<[SaleDocument, string]> {
	const completed_sale: ISale = {
		...sale,
		fee: 0,
		status: "trade_sent",
		items: sale.items.map(item => ({
			...item,
			fee_per_item: 0
		}))
	};

	let buyer_promise;
	if (sale.payment.from_balance > 0) buyer_promise = takeBalanceFromBuyer.bind(null, sale, session);
	else buyer_promise = User.getUserBySteamId.bind(null, sale.buyer, session);

	const buyer = await buyer_promise();
	await determineFees(completed_sale, session);
	await markItemsAsPending(sale, "sale", session);
	if (!buyer?.trade_url) throw "No trade url specified";

	const result = await sendTradeOfferTransfer(completed_sale, buyer.trade_url, sale.payment.keys!);
	if (result.failure_reason) throw result.failure_reason;
	if (result.trade_id) {
		if (completed_sale.trade_ids) completed_sale.trade_ids.push(result.trade_id);
		else completed_sale.trade_ids = [result.trade_id];
	}

	const saved_sale = await Sale.setSale(completed_sale, session);

	return [saved_sale, result.trade_id!];
}

/**
 * Hold a sale for a moderator's review. Takes the balance from the buyer and marks the items as pending.
 * For PayPal sales, send an email to the buyer to authorize the payment (if not done before).
 * @param sale
 * @returns
 */
export async function holdSaleForReview(sale: IPendingSale, session: ClientSession): Promise<SaleDocument> {
	// construct completed sale
	const completed_sale: ISale = {
		...sale,
		fee: 0,
		status: "review",
		items: sale.items.map(item => ({
			...item,
			fee_per_item: 0
		}))
	};

	let buyer: UserDocument;
	if (isInternalSale(sale)) {
		buyer = (await User.getUserBySteamId(sale.buyer, session))!;
	} else {
		buyer = await takeBalanceFromBuyer(sale, session);
		await determineFees(completed_sale, session);
		await markItemsAsPending(sale, "review", session);
	}

	// special paypal confirmation email
	let paypal_email_sent = false;
	let paypal_email: string | undefined;
	if (sale.payment.method == "paypal") {
		paypal_email = sale.payment.payment_data?.payment_source.paypal?.email_address;
		if (paypal_email && !buyer.risk_rating?.verified_paypal_emails?.includes(paypal_email)) {
			const payer = sale.payment.payment_data?.payment_source?.paypal || sale.payment.payment_data?.payer;
			const real_name = payer?.business_name || payer?.name?.given_name + " " + payer?.name?.surname;
			const display_name = real_name ? `${real_name} ('${buyer.username}')` : buyer.username;

			try {
				const token = await sendPurchaseConfirmationEmail(paypal_email, display_name, completed_sale);
				if (token) {
					completed_sale.confirmation = {
						email: paypal_email,
						token
					};

					paypal_email_sent = true;

					await Logs.log(sale.buyer, "paypal_confirmation_email", paypal_email);
				}
			} catch (err) {
				await Logs.log(sale.buyer, "paypal_confirmation_email_error", err, ELogLevel.WARN);
			}
		}
	}

	// finish up
	completed_sale.timestamp = Date.now();
	const saved_sale = await Sale.setSale(completed_sale);

	await Promise.all([
		sendNotification({
			type: "review",
			steam_id: buyer.steam_id,
			message: paypal_email_sent
				? "We have sent you an email to confirm your order. Please click the link in the email."
				: "Your sale is being held for review. You will be notified once it has been processed."
		}),
		sendNotification({
			steam_id: sale.buyer,
			type: "event",
			message: sale._id + paypal_email ? ";" + paypal_email : "",
			event_type: sale.status
		})
	]);

	return saved_sale!;
}
/**
 * Finish a sale that has been held for review. Marks the sale as delivered and transfers the items and balance.
 * @param sale_id
 */
export async function finishTransfer(sale_id: string): Promise<void> {
	let sale: SaleDocument | null = null;

	const session = await mongoose.startSession();
	await session.withTransaction(async () => {
		sale = await Sale.findOne({ _id: sale_id }, null, { session });
		if (!sale) throw "Sale not found";
		if (sale.status != "review") throw "Sale is not held for review";

		if (sale.kyc_required) sale.kyc_required = false;

		if (sale.payment.method == "paypal") {
			// payment is authorized, but nor captured yet
			const success = await doPaypalCapture(sale);
			if (!success) throw "Do Paypal payment capture failed";
		}

		if (isBalanceSale(sale)) {
			await giveCreditsToBuyer(sale, session);

			sale.status = "delivered";
		} else {
			await giveCreditsToSeller(sale, false, session); // these might also cause transaction errors ..?
			await giveItemsToBuyer(sale, session);

			sale.status = !sale.auto_withdraw || isShelfExpanderSale(sale) ? "delivered" : "ready";
		}

		sale.timestamp = Date.now();
		await sale.save({ session });
	});

	await session.endSession();

	autoWithdrawIfRequired(sale!.toObject());
	await postSale(sale!.toObject());

	await Logs.log("system", "transfer_done", sale!._id.toString(), ELogLevel.INFO);
}
export async function doPaypalAuthorization(sale: PendingSaleDocument | SaleDocument): Promise<boolean> {
	const [response, err] = await paypal.authorizePayment(sale); // makes sure payment is valid without capturing it
	if (response) {
		sale.payment.payment_data = response;
		sale.payment.payment_id = response.id;
		sale.markModified("payment.payment_data");
		await sale.save().catch();
		Logs.log("system", "paypal_authorization_save", sale._id + ": " + response.id, ELogLevel.VERBOSE);
	}
	if (err) {
		switch (err) {
			case "ORDER_ALREADY_CAPTURED":
				return true;
			case "INSTRUMENT_DECLINED":
			case "TRANSACTION_REFUSED":
			case "INTERNAL_SERVER_ERROR":
			case "COMPLIANCE_VIOLATION":
			case "INVALID_RESOURCE_ID":
			case "PAYER_CANNOT_PAY":
				await Promise.all([sale.fail("failed"), MongoItem.unsetPending(sale)]);
		}
	}

	return !err;
}
export async function doPaypalCapture(sale: PendingSaleDocument | SaleDocument): Promise<boolean> {
	const [new_info, err] = await paypal.capturePayment(sale);

	if (new_info) {
		if (!sale.payment.payment_data.purchase_units) sale.payment.payment_data.purchase_units = [{}];
		if (!sale.payment.payment_data.purchase_units[0].payments) sale.payment.payment_data.purchase_units[0].payments = {};
		if (!sale.payment.payment_data.purchase_units[0].payments.captures) sale.payment.payment_data.purchase_units[0].payments.captures = [{}];

		sale.payment.payment_data.purchase_units[0].payments.captures[0] = new_info;
		const fee_val = new_info.seller_receivable_breakdown.paypal_fee.value;
		sale.payment.third_party_fee = fee_val ? Math.round(parseFloat(fee_val) * 100) : undefined;
		sale.markModified("payment.payment_data");
		await sale.save().catch();
		Logs.log("system", "paypal_capture_save", sale._id + ": " + new_info.id, ELogLevel.VERBOSE);
	} else if (err) {
		switch (err) {
			case "ORDER_ALREADY_CAPTURED": {
				await paypal.updateOrderDetails(sale);
				return true;
			}
			case "INSTRUMENT_DECLINED":
			case "TRANSACTION_REFUSED":
			case "INTERNAL_SERVER_ERROR":
			case "COMPLIANCE_VIOLATION":
			case "INVALID_RESOURCE_ID":
			case "PAYER_CANNOT_PAY":
				await Promise.all([sale.fail("failed"), MongoItem.unsetPending(sale)]);
		}
	}

	return !err;
}

/**
 * Abort a sale that has been held for review. Marks the sale as refunded and refunds the buyer's payment.
 * TODO may be exploitable if this is called multiple times at once!!
 * @param sale_id
 */
export async function abortSale(sale: SaleDocument): Promise<void>;
export async function abortSale(sale_id: string): Promise<void>;
export async function abortSale(sale_doc: string | SaleDocument): Promise<void> {
	let sale: SaleDocument | null = null;
	if (typeof sale_doc == "string") {
		sale = await Sale.findOne({ _id: sale_doc });
		if (!sale) throw "Sale not found";
	} else sale = sale_doc;

	if (sale.status != "review") throw "Sale is not held for review";

	await Promise.all([MongoItem.unsetPending(sale), refundPayment(sale, true)]);

	sendNotification({
		type: "review",
		steam_id: sale.buyer,
		message: `Your review has been denied, and your ${formatCentsToDollar(sale.cents)} has been refunded.`
	});
}

/**
 * Take the balance from the buyer for a sale.
 * @param sale
 * @param session
 * @returns
 */
export async function takeBalanceFromBuyer(sale: IPendingSale, session?: ClientSession) {
	const buyer = await User.getUserBySteamId(sale.buyer, session);
	if (!buyer) throw "Buyer not found";
	if (sale.payment.from_balance != 0) {
		if (sale.payment.from_balance > 0 && buyer.balance < sale.payment.from_balance) throw "Buyer does not have enough balance";
		const old_balance = buyer.balance;

		buyer.balance -= sale.payment.from_balance;
		if (buyer.bought_balance && sale.payment.from_balance > 0) buyer.bought_balance = Math.max(buyer.bought_balance - sale.payment.from_balance, 0);

		Logs.log("system", "balance_snapshot", `${buyer.steam_id}: ${old_balance} -> ${buyer.balance}`, ELogLevel.VERBOSE);

		await buyer.save(session ? { session } : undefined);
	}

	return buyer;
}
/**
 * Give the credits to the seller for a sale. Also gives the referral bonus if applicable.
 * @param sale
 * @param determine_fee
 * @param session
 * @returns
 */
export async function giveCreditsToSeller(sale: ISale, determine_fee: Boolean, session?: ClientSession): Promise<UserDocument[]> {
	const seller_cache = new Map<string, UserDocument>();
	for (let item of sale.items) {
		if (item.seller == "system") continue;

		let seller = seller_cache.get(item.seller);
		if (!seller) seller = await User.getUserBySteamId(item.seller, session);
		if (!seller) throw "Seller not found";
		seller_cache.set(item.seller, seller);

		const old_balance = seller.balance;

		let fee = item.fee_per_item;
		if (determine_fee) fee = determineFee(item.price_per_item, seller);
		seller.balance += (item.price_per_item - fee) * item.ids.length;

		Logs.log("system", "balance_snapshot", `${seller.steam_id}: ${old_balance} -> ${seller.balance}`, ELogLevel.VERBOSE);

		if (determine_fee) {
			item.fee_per_item = fee;
			sale.fee += fee * item.ids.length;
		}
	}

	if (sale.referral) {
		const referrer = await User.findOneAndUpdate(
			{ steam_id: sale.referral.steam_id },
			{
				$inc: {
					balance: sale.referral.cents
				}
			},
			{ session }
		);

		if (!referrer) Logs.log("system", "referral_error", "Could not find referrer " + sale.referral.steam_id, ELogLevel.WARN);
		else {
			Logs.log("system", "balance_snapshot", `${sale.referral.steam_id}: ${referrer?.balance} -> ${referrer?.balance + sale.referral.cents}`, ELogLevel.VERBOSE);
			Logs.log("system", "referral_bonus", `${sale.referral.cents} to ${sale.referral.steam_id}`, ELogLevel.VERBOSE);
		}
	}

	for (const seller of seller_cache.values()) {
		await seller.save({ session });
	}

	return Array.from(seller_cache.values());
}
async function giveItemsToBuyer(sale: IPendingSale, session?: ClientSession, buyer?: UserDocument) {
	for (const item of sale.items) {
		if (item.seller == "system") {
			// add shelf space
			const shelf_space_items = sale.items.filter(i => i.sku == "ctrade_shelf_expander");
			if (shelf_space_items.length == 0) continue;

			if (!buyer) buyer = await User.getUserBySteamId(sale.buyer, session);
			if (!buyer) throw "Buyer not found";

			const total_expanders = shelf_space_items.reduce((acc, i) => acc + i.ids.length, 0);
			buyer.shelf_space += SHELF_EXPANDER_SPACE * total_expanders;
			await buyer.save({ session });
			continue;
		}

		// transfer normal items
		const pricing_group = await MongoItem.determinePriceGroup(item.seller, item.sku);

		const result = await MongoItem.updateMany(
			{ "item.id": { $in: item.ids }, steam_id: item.seller },
			{
				$set: {
					steam_id: sale.buyer,
					last_updated: 0,
					cents: 0,
					pricing_group
				},
				$unset: {
					pending: ""
				}
			},
			{ session }
		);
		if (result.modifiedCount != item.ids.length) {
			Logs.log("system", "transfer_error", sale._id + ": " + item.sku + ": " + item.ids.length + " != " + result.modifiedCount, ELogLevel.ERROR);
			throw "Could not transfer all items";
		}
	}
}
async function giveCreditsToBuyer(sale: ISale, session?: ClientSession) {
	const buyer = await User.getUserBySteamId(sale.buyer, session);
	if (!buyer) throw "Buyer not found";

	buyer.balance += sale.cents;
	buyer.bought_balance = buyer.bought_balance ? buyer.bought_balance + sale.cents : sale.cents;
	await buyer.save({ session });

	return buyer;
}

async function determineFees(sale: ISale, session?: ClientSession) {
	const seller_cache = new Map<string, UserDocument>();
	for (let item of sale.items) {
		if (item.seller == "system") continue;

		let seller = seller_cache.get(item.seller);
		if (!seller) seller = await User.getUserBySteamId(item.seller, session);
		if (!seller) throw "Seller not found";
		seller_cache.set(item.seller, seller);

		const fee = determineFee(item.price_per_item, seller);
		item.fee_per_item = fee;
		sale.fee += fee * item.ids.length;
	}
}
async function markItemsAsPending(sale: IPendingSale, status: PendingTypes, session?: ClientSession) {
	const ids: string[] = [];
	const skus: string[] = [];

	for (let item of sale.items) {
		ids.push(...item.ids);
		skus.push(item.sku);
	}

	await MongoItem.setPending(ids, skus, status, session);
}

/**
 * Refund a sale. Refunds the buyer's third party payment and optionally refunds the balance.
 * @param sale
 * @param refund_balance
 * @returns
 */
export async function refundPayment(sale: PendingSaleDocument | SaleDocument, refund_balance = false) {
	try {
		const buyer = await User.getUserBySteamId(sale.buyer);
		if (!buyer) throw "Buyer not found";

		const promises: Promise<any>[] = [];

		if (refund_balance) {
			const balance_refund = sale.payment.from_balance;
			if (balance_refund) {
				buyer.balance += balance_refund;
				promises.push(buyer.save());
			}
		}

		if (sale.payment.method != "balance") {
			promises.push(cancelOrRefundThirdPartyPayment(sale));
		}

		promises.push(sale.fail("refunded"));

		await Promise.all(promises);
	} catch (err) {
		Logs.log("system", "refund_error", sale?._id + ": " + err, ELogLevel.ERROR);
	}
}

function autoWithdrawIfRequired(sale: ISale) {
	if (isInternalSale(sale)) return;

	if (sale.auto_withdraw) {
		const params = new URLSearchParams({
			sale_id: sale._id,
			steam_id: sale.buyer
		});

		fetch(domain() + "/api/private/service/async-auto-withdraw?" + params.toString(), {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.CRON_SECRET}`,
				"Content-Type": "application/json"
			}
		}).catch();
	}
}
