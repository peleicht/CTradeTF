import { DAY, EXPIRE_SALES_TIME } from "@/api/config";
import Logs from "@/mongo/Logs";
import { IPendingSale, IUser } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { Stripe as NativeStripe } from "stripe";
import { InitPaymentResult } from ".";
import { makeCancelURL, makeReturnURL } from "./shared";
import { domain } from "@/lib/shared/util";

class Stripe {
	private stripe: NativeStripe | null = null;

	constructor() {
		this.getStripe();
	}

	getStripe() {
		if (!this.stripe) {
			this.stripe = new NativeStripe(process.env.STRIPE_SECRET_KEY, {
				apiVersion: "2026-07-29.dahlia"
			});
		}

		return this.stripe;
	}

	/**
	 * Creates a stripe payment session.
	 * @param sale
	 * @param user
	 * @param balance_first
	 * @returns [payment id, redirect url, third party payment data]
	 */
	async createPayment(sale: IPendingSale): Promise<InitPaymentResult> {
		const stripe = this.getStripe();

		const id = sale._id.toString();

		let payment_method: NativeStripe.Checkout.SessionCreateParams.PaymentMethodType[] | undefined = undefined;
		if (sale.payment.method == "cashapp") payment_method = ["cashapp"];
		else if (sale.payment.method == "afterpay") {
			payment_method = ["klarna", "afterpay_clearpay"];
			if (sale.cents > 5000) payment_method.push("affirm");
		}

		const payment = await stripe.checkout.sessions.create(
			{
				client_reference_id: id,
				customer_creation: "if_required",
				mode: "payment",
				payment_method_types: payment_method,
				line_items: formatToLineItems(sale),
				success_url: makeReturnURL(id),
				cancel_url: makeCancelURL(sale),
				expires_at: Math.floor((Date.now() + EXPIRE_SALES_TIME) / 1000 + 10),
				metadata: {
					id
				},
				payment_intent_data: {
					metadata: {
						id,
						steam_id: sale.buyer
					}
				}
			},
			{
				idempotencyKey: id
			}
		);

		return {
			redirect_url: payment.url!,
			payment_id: payment.id,
			payment_data: {
				checkout: payment
			}
		};

		/**
		 * Formats the sale items to Stripe line items.
		 * If a discount promo code is used, it will add a free item to the line items. Only supports cases where the discount is a single item!
		 */
		function formatToLineItems(sale: IPendingSale): NativeStripe.Checkout.SessionCreateParams.LineItem[] {
			let discount_promo_used = false;
			const discount_promo_code = sale.promo_codes?.find(code => code.discount);

			const result = sale.items.map(item => {
				if (item.from_promo) return mapToStripeItem(item, true);
				if (
					!discount_promo_used &&
					discount_promo_code?.target_sku &&
					item.sku === discount_promo_code.target_sku &&
					item.price_per_item === discount_promo_code.discount
				) {
					discount_promo_used = true;
					if (item.ids.length > 1) {
						return [mapToStripeItem(item, false, 1), mapToStripeItem(item, true, item.ids.length - 1)];
					} else {
						return mapToStripeItem(item, true);
					}
				}

				return mapToStripeItem(item);
			});

			return result.flat();

			function mapToStripeItem(item: IPendingSale["items"][number], free = false, subtract_amount = 0): NativeStripe.Checkout.SessionCreateParams.LineItem {
				return {
					price_data: {
						currency: "usd",
						product_data: {
							name: item.item.name,
							images: [item.item.img!]
						},
						unit_amount: free ? 0 : item.price_per_item,
						tax_behavior: "exclusive" as const
					},
					quantity: item.ids.length - subtract_amount
				};
			}
		}
	}

	async cancelOrRefundPayment(payment_intent: string) {
		const stripe = this.getStripe();

		// cancel if not complete, refund otherwise
		const intent = await stripe.paymentIntents.retrieve(payment_intent);
		if (intent.status === "succeeded") {
			await stripe.refunds.create({
				payment_intent
			});
		} else {
			await stripe.paymentIntents.cancel(payment_intent);
		}

		// TODO try stripe.checkout.sessions.expire(payment_id)
	}
	async cancelPayment(payment_intent: string) {
		const stripe = this.getStripe();
		await stripe.paymentIntents.cancel(payment_intent);
	}

	/**
	 * Get the balance of the stripe account
	 * @returns balance in cents
	 */
	async getBalance(include_pending = true) {
		const stripe = this.getStripe();

		try {
			const balance = await stripe.balance.retrieve();

			const usd_balance = balance.available.find(b => b.currency === "usd")?.amount;
			const usd_pending_balance = include_pending ? balance.pending.find(b => b.currency === "usd")?.amount : 0;
			return (usd_balance || 0) + (usd_pending_balance || 0);
		} catch (err) {
			Logs.log("system", "stripe_get_balance", "Failed to get stripe balance: " + err, ELogLevel.WARN);
		}
	}

	async getRecentBankPayouts() {
		const stripe = this.getStripe();

		try {
			const payouts = await stripe.payouts.list({
				status: "paid",
				created: {
					gt: Math.floor(new Date(Date.now() - DAY * 4).getTime() / 1000)
				}
			});

			return payouts.data.map(p => ({
				id: p.id,
				amount: p.amount,
				sent_at: p.created * 1000
			}));
		} catch (err) {
			Logs.log("system", "stripe_get_recent_bank_payouts_fail", err, ELogLevel.ERROR);
		}
	}

	async makePayout(cents: number) {
		const stripe = this.getStripe();

		return await stripe.payouts.create({
			amount: cents,
			currency: "usd",
			statement_descriptor: "CTRADETF, LLC"
		});
	}

	/**
	 * Create a verification session for KYC
	 * @param user - The user requiring KYC
	 * @returns verification session
	 */
	async createVerificationSession(user: IUser) {
		try {
			const stripe = this.getStripe();

			const existing_session = await stripe.identity.verificationSessions.list({
				client_reference_id: user.steam_id
			});

			const valid_session = existing_session.data.find(s => ["processing"].includes(s.status)); // cant check for "requires_input" since link is only usable once
			if (valid_session) return valid_session;

			const session = await stripe.identity.verificationSessions.create({
				type: "document",
				options: {
					document: {
						require_matching_selfie: user.risk_rating?.kyc?.request_selfie ?? false
					}
				},
				client_reference_id: user.steam_id,
				return_url: `${domain()}/kyc/return`
			});

			Logs.log(user.steam_id, "stripe_identity_session_created", session.id, ELogLevel.INFO);

			return session;
		} catch (error) {
			Logs.log("system", "stripe_identity_session_create_fail", `${user.steam_id}: ${error}`, ELogLevel.ERROR);
			throw error;
		}
	}

	/**
	 * Retrieve a verification session
	 * @param session_id - The verification session ID
	 * @returns verification session data
	 */
	async getVerificationSession(session_id: string, expand?: string[]) {
		try {
			const stripe = this.getStripe();

			const session = await stripe.identity.verificationSessions.retrieve(session_id, { expand });

			return session;
		} catch (error) {
			Logs.log("system", "stripe_identity_session_retrieve_fail", `${session_id}: ${error}`, ELogLevel.ERROR);
		}
	}

	/**
	 * Cancel a verification session
	 * @param session_id - The verification session ID
	 */
	async cancelVerificationSession(session_id: string) {
		try {
			const stripe = this.getStripe();

			await stripe.identity.verificationSessions.cancel(session_id);

			Logs.log("system", "stripe_identity_session_cancelled", session_id, ELogLevel.INFO);
		} catch (error) {
			Logs.log("system", "stripe_identity_session_cancel_fail", `${session_id}: ${error}`, ELogLevel.ERROR);
			throw error;
		}
	}
}

export default new Stripe();
