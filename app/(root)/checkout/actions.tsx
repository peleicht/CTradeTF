"use server";

import { REFERRAL_TIME } from "@/api/config";
import { constructSales, makeTradeOfferTransfer, transferItems } from "@/api/controllers/sale";
import { withdrawItems } from "@/api/controllers/service";
import { postSale, validate } from "@/lib/server";
import { validateJWTSC, validateJWTUserlessSC } from "@/lib/server/auth";
import { applyDiscountToCart } from "@/lib/server/discounts";
import { initThirdPartyPayment } from "@/lib/server/payments";
import { parseOutgoingOfferResponse } from "@/lib/server/trades";
import { MAX_ITEM_CHECKOUT, MIN_CARD_CHECKOUT, MIN_PAYPAL_CHECKOUT } from "@/lib/shared/config";
import { checkPermissions, hasRole } from "@/lib/shared/user";
import { formatCentsToDollar } from "@/lib/shared/util";
import dbConnect from "@/mongo";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import PendingSale from "@/mongo/PendingSale";
import Sale from "@/mongo/Sale";
import User, { UserDocument } from "@/mongo/User";
import { BuyBody, BuyBodySchema, Cart, CheckoutCodeResult, IPendingSale, ISale, KeyPricePaymentInfo, PaymentMethod, stripe_payment_methods } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import mongoose from "mongoose";
import { redirect } from "next/navigation";

/**
 * Complete checkout process
 * User inits the checkout process, reserve items
 * balance: straight to success page
 * else: get items, make pending order, redirect to payment gateway
 * success: success page, transfer items, pending order to sale
 * fail: cart page
 */
export async function completeCheckout(body: BuyBody): Promise<string | never> {
	let redirect_url: string | undefined = undefined;

	let user: UserDocument | undefined = undefined;
	try {
		user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.BUYING])) {
			Logs.log(user.steam_id, "checkout_fail", "banned", ELogLevel.WARN);
			return "You are banned from buying items";
		}

		validate(BuyBodySchema, body);
		if (!hasRole(user, ERoles.SELLER)) body.auto_withdraw = true;
		if (body.payment_method == "keys" && body.discount_codes?.length) throw "Cannot use discount codes with keys";

		const total_items = (body.generic_items?.reduce((acc, item) => acc + item.amount, 0) || 0) + (body.specific_items?.length || 0);
		if (total_items > MAX_ITEM_CHECKOUT) throw "Cannot buy more than " + MAX_ITEM_CHECKOUT + " items at a time";

		const [[pending_sales, _, __, err], sale_in_progress] = await Promise.all([
			constructSales(body, user.toObject(), true),
			body.indempotency_key ? Sale.findOne({ buyer: user.steam_id, indempotency_key: body.indempotency_key }) : undefined
		]);
		if (!pending_sales || err) throw err;
		if (sale_in_progress) return "Checkout has already been started.";

		for (let i = 0; i < pending_sales.length; i++) {
			const pending_sale = pending_sales[i];

			const third_party_payment_amount = pending_sale.cents - pending_sale.payment.from_balance;
			if (stripe_payment_methods.includes(pending_sale.payment.method) && third_party_payment_amount < MIN_CARD_CHECKOUT)
				return "Minimum card payment is $" + (MIN_CARD_CHECKOUT / 100).toFixed(2);
			else if (pending_sale.payment.method == "paypal" && third_party_payment_amount < MIN_PAYPAL_CHECKOUT)
				return "Minimum PayPal payment is $" + (MIN_CARD_CHECKOUT / 100).toFixed(2);

			if (i != 0) user = await User.getUserBySteamId(user!.steam_id)!; // get fresh user for each sale

			try {
				const payment_method = pending_sale.payment.method + (pending_sale.payment.crypto_type ? " (" + pending_sale.payment.crypto_type + ")" : "");
				Logs.log(user!.steam_id, "checkout", `${formatCentsToDollar(pending_sale.cents)} ${payment_method} ${pending_sale._id?.toString()}`, ELogLevel.INFO);

				redirect_url = await doCheckout(user!, pending_sale);
			} catch (err) {
				if (pending_sales.length == 1 || (!redirect_url && i == pending_sales.length - 1)) throw err; // throw only if no other sales succeeded
			}
		}
	} catch (err) {
		Logs.log(user?.steam_id || "system", "checkout_init_fail", err, ELogLevel.ERROR);
		Logs.log(user?.steam_id || "system", "checkout_init_fail_details", JSON.stringify(body), ELogLevel.VERBOSE);

		if (typeof err == "string") return err;

		return "Failed to complete checkout";
	}

	if (!redirect_url) return "Failed to complete checkout";

	redirect(redirect_url);
}
async function doCheckout(user: UserDocument, pending_sale: IPendingSale): Promise<string | undefined> {
	let redirect_url: string = "";
	let balance_sale: ISale | undefined = undefined;

	try {
		const session = await mongoose.startSession();
		await session.withTransaction(async () => {
			if (
				!pending_sale.payment.method ||
				pending_sale.payment.method == "balance" ||
				(pending_sale.payment.from_balance > 0 && user.balance >= pending_sale.cents)
			) {
				// no need for pending sale if using balance since we dont need to wait for payment
				const sale = await transferItems(pending_sale, session);

				balance_sale = sale.toObject();
				redirect_url = "/checkout/done/" + sale._id + "?balance_used=1";
				return;
			} else if (pending_sale.payment.method == "keys") {
				// no need for pending sale if using keys since we dont need to wait for payment
				const [sale] = await makeTradeOfferTransfer(pending_sale, session);

				redirect_url = "/checkout/done/" + sale._id;
				return;
			}

			const item_ids = pending_sale.items.map(item => item.ids).flat();
			const item_skus = pending_sale.items.map(item => item.sku);
			const pending_promise = MongoItem.setPending(item_ids, item_skus, "sale", session).catch(() => {}); // dont need to wait for this

			// construct payment
			const { payment_id, redirect_url: new_redirect_url, payment_data } = await initThirdPartyPayment(pending_sale, user);

			// finish up pending sale
			pending_sale.payment.payment_id = payment_id;
			pending_sale.payment.payment_data = payment_data;

			// card is alias for stripe, lets not break backwards compatibility
			if (["cashapp", "afterpay"].includes(pending_sale.payment.method)) pending_sale.payment.method = "card";

			await PendingSale.create([pending_sale], { session });
			await pending_promise;

			// redirect to payment gateway
			redirect_url = new_redirect_url;
		});

		await session.endSession();
	} catch (err) {
		Logs.log("system", "checkout_fail", err, ELogLevel.ERROR);

		if (typeof err == "string" && err == "Insufficient Keys") throw err;
		throw "Failed to complete checkout";
	}

	if (!redirect_url) throw "Failed to complete checkout";
	if (balance_sale) {
		// finish up after session if transfer already done
		await postSale(balance_sale!);
	}

	return redirect_url;
}

export async function getKeyPaymentInfo(body: BuyBody): Promise<KeyPricePaymentInfo> {
	try {
		let user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.BUYING])) throw "You are banned from buying items";
		if (body.payment_method != "keys") throw "Wrong payment method";

		validate(BuyBodySchema, body);

		if (!hasRole(user, ERoles.SELLER)) body.auto_withdraw = true;

		const [pending_sales, _, __, err] = await constructSales(body, user.toObject(), true);
		if (!pending_sales || err) throw err;

		let total_keys = 0;
		let total_balance = 0;
		for (let sale of pending_sales) {
			total_keys += sale.payment.keys!;
			total_balance += sale.payment.from_balance;
		}

		return {
			keys: total_keys,
			from_balance: total_balance
		} as KeyPricePaymentInfo;
	} catch (err) {
		if (typeof err == "string") throw err;

		Logs.log("system", "key_payment_info_fail", err, ELogLevel.ERROR);

		throw "Failed to get payment info";
	}
}

/**
 * Withdraw items from sale
 * @param sale
 * @returns
 */
export async function withdrawSaleItems(sale: ISale | IPendingSale) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.WITHDRAW])) return "Failed to withdraw items. Please try again later.";

		const ids = sale.items.map(item => item.ids).flat();
		if (ids.length === 0) return "No items to withdraw";

		const response = await withdrawItems(ids, user, [sale._id?.toString()]);

		return parseOutgoingOfferResponse(response, user.steam_id, sale._id?.toString());
	} catch (err) {
		Logs.log("system", "withdraw_fail", sale._id?.toString() + ": " + String(err), ELogLevel.WARN);

		if (typeof err == "string") return "Failed to withdraw: " + err;
		return "Failed to withdraw items. Please try again later.";
	}
}

/**
 * Expire pending sale with the specified id
 * @param id
 */
export async function expirePendingSale(id: string) {
	try {
		const user = await validateJWTUserlessSC();
		if (!user) throw "Invalid user";
		dbConnect();

		const sale = await PendingSale.findOne({ _id: id, buyer: user.steam_id });
		if (!sale) throw "sale not found";

		await sale.expire(true);

		Logs.log(user.steam_id, "expire", id, ELogLevel.INFO);
	} catch (err) {
		Logs.log("system", "expire_fail", id + " - " + err, ELogLevel.VERBOSE);
	}
}

export async function applyCheckoutCode(cart: Cart, code: string, payment_method: PaymentMethod): Promise<CheckoutCodeResult> {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		const can_apply_referral = Boolean(user?.createdAt && user.createdAt.getTime() >= Date.now() - REFERRAL_TIME && !user.referred_by);

		const normalized_code = code.trim().toUpperCase();
		if (!normalized_code) return { type: "error", message: "Enter a valid " + (can_apply_referral ? "promo or referral code" : "promo code") };

		let total = cart.generic_items.reduce((acc, item) => acc + item.amount * item.max_price, 0);
		total += cart.specific_items.reduce((acc, item) => acc + item.expected_price, 0);

		const discount = await applyDiscountToCart(user, cart, normalized_code);
		if (typeof discount !== "string") {
			if (payment_method === "keys") return { type: "error", message: "Promo codes cannot be used when paying with Keys" };
			return { type: "promo", code: discount };
		}
		if (discount !== "Unknown code") return { type: "error", message: discount };

		const referral = await User.findOne({ steam_id: { $ne: user.steam_id }, referral_code: normalized_code });
		if (!referral) return { type: "error", message: "Unknown " + (can_apply_referral ? "promo or referral code" : "promo code") };
		if (user.referred_by) return { type: "error", message: "A referral code has already been applied" };
		if (!can_apply_referral) return { type: "error", message: "Referral codes can only be applied to new accounts" };

		await User.updateOne({ steam_id: user.steam_id }, { $set: { referred_by: referral.steam_id } });

		return { type: "referral", referred_by: referral.username };
	} catch (err) {
		Logs.log("system", "apply_checkout_code_fail", code + " - " + err, ELogLevel.WARN);
		return { type: "error", message: "Failed to apply code" };
	}
}
