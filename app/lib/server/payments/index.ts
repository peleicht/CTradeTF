import Logs from "@/mongo/Logs";
import { SaleDocument } from "@/mongo/Sale";
import { IPendingSale, ISale, PersonalUserInfo, SaleStatus } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import paypal from "./paypal";
import stripe from "./stripe";
import uniwire from "./uniwire";

export interface InitPaymentOptions {
	email?: string;
	from_balance_cents: number;
	total_cents: number;
	description: string;
}
export interface InitPaymentResult {
	redirect_url: string;
	payment_id: string;
	payment_data: any;
}

/**
 * Initialize a payment for a sale. Returns the payment ID and the redirect url.
 * @param sale
 * @param user
 * @param balance_first default false
 */
export async function initThirdPartyPayment(sale: IPendingSale, user: PersonalUserInfo): Promise<InitPaymentResult> {
	const from_balance_cents = sale.payment.from_balance;

	const use_items = sale.items.filter(item => !item.from_promo);
	const item = use_items[0];
	const item_ids = use_items.map(item => item.ids).flat();
	let description = item.item.name;
	if (item.ids.length > 1) description = item.ids.length + "x " + description;
	const remaining = item_ids.length - item.ids.length;
	if (remaining > 0) description += " and " + remaining + " more";

	const options: InitPaymentOptions = {
		email: user.emails[0],
		from_balance_cents,
		total_cents: sale.cents - from_balance_cents,
		description
	};

	switch (sale.payment.method) {
		case "card":
		case "cashapp":
		case "afterpay": {
			return await stripe.createPayment(sale);
		}
		case "paypal": {
			return await paypal.createPayment(sale, options);
		}
		case "crypto": {
			return await uniwire.createPayment(sale, options);
		}
	}

	throw "Invalid payment method";
}

/**
 * Cancel or refund a payment for a sale. No action for crypto since there is no refund.
 * @param sale
 * @returns
 */
export async function cancelOrRefundThirdPartyPayment(sale: ISale | IPendingSale) {
	const transaction_id = getThirdPartyTransactionID(sale);

	try {
		switch (sale.payment.method) {
			case "card": {
				if (transaction_id) await stripe.cancelOrRefundPayment(transaction_id);
				else Logs.log("system", "payment_cancel_fail", "No transaction_id for " + sale._id, ELogLevel.VERBOSE);
				return;
			}
			case "paypal": {
				if (!transaction_id) await paypal.cancelAuthorizedPayment(sale);
				else if (transaction_id) await paypal.refundPaymentIfNeeded(sale, transaction_id);
				//else Logs.log("system", "payment_cancel_fail", "No transaction_id for " + sale._id, ELogLevel.VERBOSE);
				return;
			}
			case "crypto": {
				await uniwire.refundPaymentIfNeeded(sale);
				return;
			}
		}
	} catch (err) {
		Logs.log("system", "payment_cancel_fail", sale._id + ": " + err, ELogLevel.VERBOSE);
	}
}
/**
 * Cancel a payment for a sale.
 * No action for paypal since payments just wont be captured. No action for crypto since there is no cancel.
 * @param sale
 * @returns
 */
export async function cancelThirdPartyPayment(sale: ISale | IPendingSale) {
	try {
		switch (sale.payment.method) {
			case "card": {
				const transaction_id = getThirdPartyTransactionID(sale);
				if (transaction_id) await stripe.cancelPayment(transaction_id);
				else Logs.log("system", "payment_cancel_fail", "No transaction_id for " + sale._id, ELogLevel.VERBOSE);
				return;
			}

			// paypal: just dont capture funds after confirming payment, so no third party action needed
		}
	} catch (err) {
		Logs.log("system", "payment_cancel_fail", sale._id + ": " + err, ELogLevel.VERBOSE);
	}
}

/**
 * Update the shipping info for a sale (Paypal only).
 * @param sale
 * @returns
 */
export async function updateThirdPartyShippingInfo(sale: SaleDocument) {
	if (!shouldAddTracking(sale.status)) return;

	try {
		switch (sale.payment.method) {
			case "paypal":
				const transaction_id = getThirdPartyTransactionID(sale);
				if (transaction_id) await paypal.setSaleStatus(sale, transaction_id);
				else Logs.log("system", "payment_tracking_fail", "No transaction_id for " + sale._id, ELogLevel.WARN);
				return;
		}
	} catch (err) {
		Logs.log("system", "payment_tracking_fail", sale._id + ": " + err, ELogLevel.WARN);
	}
}
function shouldAddTracking(status: SaleStatus) {
	return ["review", "ready", "trade_declined", "delivered"].includes(status);
}

export function getThirdPartyTransactionID(sale: ISale | IPendingSale) {
	const data = sale.payment.payment_data;
	if (!data) return;

	switch (sale.payment.method) {
		case "card":
			if (!data.checkout?.payment_intent) return;

			if (typeof data.checkout.payment_intent == "string") return data.checkout.payment_intent;
			else return data.checkout.payment_intent.id;
		case "paypal":
			try {
				return data.purchase_units[0].payments?.captures[0].id;
			} catch {}
			return;
	}
}
