import Logs from "@/mongo/Logs";
import OverviewItem from "@/mongo/OverviewItem";
import { SaleDocument } from "@/mongo/Sale";
import User, { UserDocument } from "@/mongo/User";
import { IPendingSale, ISale } from "@/types";
import sendNotification from "./notifications";
import { calculateFee, formatCentsToDollar } from "../shared/util";
import ELogLevel from "@/types/enums/ELogLevel";
import { SHELF_EXPANDER_SPACE } from "../shared/config";

/**
 * Sends notifications to the buyer and sellers of a sale. Updates the fee tier of the sellers and regets the cheapest prices of the items sold.
 * @param items
 * @param sale
 */
export async function postSale(sale: ISale | SaleDocument) {
	const use_sale = "toObject" in sale ? sale.toObject() : sale;
	await Promise.all([
		regetCheapestPrices(use_sale),
		sendNotifications(use_sale),
		updateUsedPromoCodes(use_sale),
		Logs.log("system", "sale_completed", String(sale._id), ELogLevel.VERBOSE)
	]);
}

async function regetCheapestPrices(sale: ISale) {
	try {
		const checked_items = new Set<string>();
		await Promise.all(
			sale.items.map(async item => {
				if (checked_items.has(item.sku)) return;
				checked_items.add(item.sku);

				await OverviewItem.regetLowestPrice(item.sku);
			})
		);
	} catch (err) {
		Logs.log("system", "reget_cheapest_prices_fail", err, ELogLevel.WARN);
	}
}
async function sendNotifications(sale: ISale) {
	const all_notifications: Promise<boolean>[] = [];

	try {
		// buyer notification
		const total_items = sale.items.reduce((acc, item) => acc + item.ids.length, 0);

		if (!isInternalSale(sale)) {
			all_notifications.push(
				sendNotification({
					steam_id: sale.buyer,
					type: "buy",
					message: `You bought ${total_items} item${total_items > 1 ? "s" : ""} for ${formatCentsToDollar(sale.cents)}`
				})
			);
		} else if (saleHasShelfExpander(sale)) {
			const shelf_expanders = sale.items
				.filter(item => item.sku == "ctrade_shelf_expander")
				.map(item => item.ids.length)
				.reduce((acc, val) => acc + val, 0);
			all_notifications.push(
				sendNotification({
					steam_id: sale.buyer,
					type: "buy",
					message: `Your shelf space has been increased by ${shelf_expanders * SHELF_EXPANDER_SPACE} slots`
				})
			);
		} else if (isBalanceSale(sale)) {
			all_notifications.push(
				sendNotification({
					steam_id: sale.buyer,
					type: "buy",
					message: `Added ${formatCentsToDollar(sale.cents)} to your balance`
				})
			);
		}

		all_notifications.push(
			sendNotification({
				steam_id: sale.buyer,
				type: "event",
				message: sale._id,
				event_type: sale.status
			})
		);

		// seller notifications
		const seller_sales = new Map<string, [number, number]>(); // steam_id -> [price, #items]
		for (const sale_item of sale.items) {
			const seller = sale_item.seller;
			if (seller == "system") continue;

			const [price, num_items] = seller_sales.get(seller) || [0, 0];

			const item_number = sale_item.ids.length;
			seller_sales.set(seller, [price + sale_item.price_per_item * item_number, num_items + item_number]);
		}

		for (const [seller, [price, num_items]] of seller_sales) {
			all_notifications.push(
				sendNotification({
					steam_id: seller,
					type: "sale",
					message: `You sold ${num_items} item${num_items > 1 ? "s" : ""} for ${formatCentsToDollar(price)}`
				})
			);
		}

		if (sale.referral) {
			all_notifications.push(
				sendNotification({
					steam_id: sale.referral.steam_id,
					type: "referral",
					message: `You earned ${formatCentsToDollar(sale.referral.cents)} from a referral sale!`
				})
			);
		}

		await Promise.all(all_notifications);
	} catch (err) {
		Logs.log("system", "send_notifications_fail", err, ELogLevel.WARN);
	}
}

async function updateUsedPromoCodes(sale: ISale) {
	const one_time_promo_codes = sale.promo_codes?.filter(code => code.one_time_use);
	if (one_time_promo_codes?.length) {
		try {
			const user = await User.getUserBySteamId(sale.buyer);
			if (!user) return;

			if (!user.used_promo_codes) user.used_promo_codes = [];
			user.used_promo_codes.push(...one_time_promo_codes.map(code => code.code));
			await user.save();
		} catch (err) {
			Logs.log("system", "update_used_promo_codes_fail", err, ELogLevel.WARN);
		}
	}
}

/**
 * Determines the fee to be paid on a sale. Rounded to the nearest cent. When fee would be 0, it is instead 1 (cent).
 * @param cents
 * @param seller
 */
export function determineFee(cents: number, seller: UserDocument) {
	const fee_level_decimal = seller.getFee();
	return calculateFee(cents, fee_level_decimal);
}

export function isInternalSale(sale: IPendingSale | ISale) {
	return sale.items[0].seller == "system" && sale.items.length == 1 && sale.items[0].sku.startsWith("ctrade_");
}
export function isBalanceSale(sale: IPendingSale | ISale) {
	return sale.items[0].seller == "system" && sale.items.length == 1 && sale.items[0].sku.startsWith("ctrade_balance_");
}
export function isShelfExpanderSale(sale: IPendingSale | ISale) {
	return sale.items[0].seller == "system" && sale.items.length == 1 && sale.items[0].sku == "ctrade_shelf_expander";
}
export function saleHasShelfExpander(sale: IPendingSale | ISale) {
	return sale.items.some(item => item.sku == "ctrade_shelf_expander");
}
