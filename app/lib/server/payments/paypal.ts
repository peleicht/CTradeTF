import { domain, makeItemLink } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import { PendingSaleDocument } from "@/mongo/PendingSale";
import { SaleDocument } from "@/mongo/Sale";
import { IPayout, PayoutStatus } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { IPendingSale, ISale } from "@/types/sales";
import { InitPaymentOptions, InitPaymentResult } from ".";
import { makeCancelURL, makeReturnURL } from "./shared";
import { DAY } from "@/api/config";
import Payout from "@/mongo/Payout";

interface IAuthToken {
	token: string;
	expires: number;
}

class Paypal {
	private base = process.env.NODE_ENV == "development" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
	private auth_token: IAuthToken = { token: "", expires: 0 };

	async createPayment(sale: IPendingSale, options: InitPaymentOptions): Promise<InitPaymentResult> {
		const accessToken = await this.getAuthToken();
		if (!accessToken) throw "Failed to get PayPal access token";

		const id = sale._id.toString();

		const discount_codes = sale.promo_codes?.filter(code => code.discount);
		let discount = discount_codes?.reduce((acc, code) => acc + code.discount!, 0) || 0;
		if (options.from_balance_cents) discount += options.from_balance_cents;

		// create order
		const payload = {
			intent: "AUTHORIZE",
			purchase_units: [
				{
					reference_id: id,
					custom_id: id,
					description: options.description.slice(0, 127), // max 127 characters (128 bytes),
					soft_descriptor: "Digital Purchase",
					items: sale.items
						.filter(item => !item.from_promo)
						.map(item => ({
							name: item.item.name,
							description: item.item.name,
							quantity: item.ids.length,
							// paypal is painfully strict about these URLs
							image_url: item.item.img?.match(/^(https:)([/|.|\w|\s|-])*\.(?:jpg|png)/) ? item.item.img : undefined,
							sku: item.sku,
							url: domain() + makeItemLink(item.item.name),
							category: "DIGITAL_GOODS",
							unit_amount: {
								currency_code: "USD",
								value: (item.price_per_item / 100).toFixed(2)
							}
						})),
					amount: {
						currency_code: "USD",
						value: (options.total_cents / 100).toFixed(2),
						breakdown: {
							item_total: {
								currency_code: "USD",
								value: ((options.total_cents + discount) / 100).toFixed(2)
							},
							discount: discount
								? {
										currency_code: "USD",
										value: (discount / 100).toFixed(2)
									}
								: undefined
						}
					}
				}
			],
			payment_source: {
				paypal: {
					experience_context: {
						brand_name: "CTrade.TF",
						shipping_preference: "GET_FROM_FILE", // "NO_SHIPPING",
						landing_page: "LOGIN",
						user_action: "PAY_NOW",
						payment_method_preference: "IMMEDIATE_PAYMENT_REQUIRED",
						return_url: makeReturnURL(id),
						cancel_url: makeCancelURL(sale)
					}
				}
			}
		};

		const response = await fetch(`${this.base}/v2/checkout/orders`, {
			headers: {
				"Content-Type": "application/json",
				"PayPal-Request-Id": id,
				Authorization: `Bearer ${accessToken}`
				//Prefer: "return=representation"
				// Uncomment one of these to force an error for negative testing (in sandbox mode only). Documentation:
				// https://developer.paypal.com/tools/sandbox/negative-testing/request-headers/
				// "PayPal-Mock-Response": '{"mock_application_codes": "MISSING_REQUIRED_PARAMETER"}'
				// "PayPal-Mock-Response": '{"mock_application_codes": "PERMISSION_DENIED"}'
				// "PayPal-Mock-Response": '{"mock_application_codes": "INTERNAL_SERVER_ERROR"}'
			},
			method: "POST",
			body: JSON.stringify(payload)
		});
		if (!response.ok) {
			const error = await response.text();
			Logs.log("system", "paypal_order_fail", error, ELogLevel.ERROR);
			throw "Failed to create PayPal order";
		}

		const data = await response.json();

		const approval_url = data.links.find((link: any) => link.rel === "payer-action")?.href;
		if (!approval_url) throw "Failed to get approval URL";

		return {
			redirect_url: approval_url,
			payment_id: data.id,
			payment_data: data
		};
	}

	/**
	 * Authorize a PayPal payment without capturing it. Used to ensure payment is valid when holding order for review.
	 * Has to be called before capturePaypalPayment.
	 * @param sale
	 * @returns
	 */
	async authorizePayment(sale: IPendingSale): Promise<[any | undefined, string | undefined]> {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const response = await fetch(`${this.base}/v2/checkout/orders/${sale.payment.payment_id!}/authorize`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`
					// Prefer: "return=representation"
					// Uncomment one of these to force an error for negative testing (in sandbox mode only). Documentation:
					// https://developer.paypal.com/tools/sandbox/negative-testing/request-headers/
					// "PayPal-Mock-Response": '{"mock_application_codes": "INSTRUMENT_DECLINED"}'
					// "PayPal-Mock-Response": '{"mock_application_codes": "TRANSACTION_REFUSED"}'
					// "PayPal-Mock-Response": '{"mock_application_codes": "INTERNAL_SERVER_ERROR"}'
				}
			});
			if (!response.ok) {
				const error = await response.json();

				const issue = error.details?.[0]?.issue;
				if (issue) throw issue;
				throw response.status + " " + JSON.stringify(error);
			}

			const body = await response.json();
			if (body.status !== "COMPLETED") throw "Failed to authorize payment: " + body.status;

			return [body, undefined];
		} catch (err) {
			Logs.log("system", "paypal_authorize_fail", err, ELogLevel.ERROR);

			return [undefined, String(err)];
		}
	}
	async capturePayment(sale: IPendingSale): Promise<[any | undefined, string | undefined]> {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const auth_id = sale.payment.payment_data?.purchase_units[0].payments.authorizations[0]?.id;
			if (!auth_id) throw "No authorization ID";

			const response = await fetch(`${this.base}/v2/payments/authorizations/${auth_id}/capture`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`,
					Prefer: "return=representation"
					// Uncomment one of these to force an error for negative testing (in sandbox mode only). Documentation:
					// https://developer.paypal.com/tools/sandbox/negative-testing/request-headers/
					// "PayPal-Mock-Response": '{"mock_application_codes": "INSTRUMENT_DECLINED"}'
					// "PayPal-Mock-Response": '{"mock_application_codes": "TRANSACTION_REFUSED"}'
					// "PayPal-Mock-Response": '{"mock_application_codes": "INTERNAL_SERVER_ERROR"}'
				}
			});

			const body = await response.json();

			if (!response.ok) {
				const issue = body.details?.[0]?.issue;
				if (issue) throw issue;
				throw response.status + " " + JSON.stringify(body);
			}

			if (body.status !== "COMPLETED") throw "Failed to capture payment: " + body.status;

			return [body, undefined];
		} catch (err) {
			Logs.log("system", "paypal_capture_fail", err, ELogLevel.ERROR);

			return [undefined, String(err)];
		}
	}

	async getOrderDetails(order_id: string) {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) return;

			const response = await fetch(`${this.base}/v2/checkout/orders/${order_id}`, {
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`
				},
				cache: "no-store"
			});
			if (!response.ok) {
				const error = await response.text();
				throw response.status + " " + error;
			}

			return await response.json();
		} catch (err) {
			Logs.log("system", "paypal_order_fail", err, ELogLevel.ERROR);
			return;
		}
	}
	async updateOrderDetails(sale: PendingSaleDocument | SaleDocument) {
		let new_info = await this.getOrderDetails(sale.payment.payment_id!);
		if (!new_info) return;

		sale.payment.payment_data = new_info;
		sale.payment.payment_id = new_info.id;
		const fee_val = new_info.purchase_units[0].payments?.captures[0].seller_receivable_breakdown.paypal_fee.value;
		sale.payment.third_party_fee = fee_val ? Math.round(parseFloat(fee_val) * 100) : undefined;
		sale.markModified("payment.payment_data");
		await sale.save().catch();
	}

	/**
	 * Adds shipping information to PayPal for tracking, or updates existing tracking information
	 * @param sale
	 * @param transaction_id
	 * @returns
	 */
	async setSaleStatus(sale: ISale, transaction_id: string) {
		if (!sale.payment.payment_data?.id || !sale.trade_ids?.length) return;

		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const known_tracking_ids = this.getTrackingIDs(sale);

			const create_trade_ids = [];

			// ignore existing trackers
			for (let trade_id of sale.trade_ids) {
				const tracker_id = transaction_id + "-" + trade_id;
				if (!known_tracking_ids.includes(tracker_id)) create_trade_ids.push(trade_id);
			}

			if (create_trade_ids.length == 0) return;

			// create missing trackers
			let response: Response;
			for (let trade_id of create_trade_ids) {
				const tracker: any = {
					tracking_number: trade_id,
					carrier_name_other: "Valve Corporation",
					carrier: "OTHER",
					capture_id: transaction_id
				};
				if (create_trade_ids.length == 1) {
					tracker.items = sale.items.map(item => ({
						name: item.item.name,
						quantity: item.ids.length,
						sku: item.sku,
						url: domain() + makeItemLink(item.item.name),
						image_url: item.item.img?.match(/^(https:)([/|.|\w|\s|-])*\.(?:jpg|png)/) ? item.item.img : undefined
					}));
				}

				response = await fetch(`${this.base}/v2/checkout/orders/${sale.payment.payment_data.id}/track`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${accessToken}`
					},
					body: JSON.stringify(tracker)
				});
				if (!response.ok) {
					const error = await response.text();
					throw response.status + " " + error;
				}
			}

			return await response!.json();
		} catch (err) {
			Logs.log("system", "paypal_tracking_fail", err, ELogLevel.WARN);
		}
	}
	private getTrackingIDs(sale: ISale) {
		const tracking_ids: string[] = [];
		for (let unit of sale.payment.payment_data?.purchase_units || []) {
			for (let tracker of unit.shipping?.trackers || []) {
				tracking_ids.push(tracker.id);
			}
		}
		return tracking_ids;
	}
	async refundPaymentIfNeeded(sale: IPendingSale | ISale, transaction_id: string) {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const payment_id = sale.payment.payment_id!;

			const order = await this.getOrderDetails(payment_id);
			if (!order) throw "Failed to get PayPal order status";

			if (order.status !== "COMPLETED") return;

			const payload = {
				custom_id: sale.buyer,
				invoice_id: sale._id.toString(),
				note_to_payer: "DIGITAL_TRANSFER_FAILED"
			};

			const response = await fetch(`${this.base}/v2/payments/captures/${transaction_id}/refund`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`
				},
				body: JSON.stringify(payload)
			});
			if (!response.ok) {
				const error = await response.text();
				throw response.status + " " + error;
			}
		} catch (err) {
			Logs.log("system", "paypal_refund_fail", err, ELogLevel.ERROR);
		}
	}
	async cancelAuthorizedPayment(sale: IPendingSale) {
		const authorization_id = sale.payment.payment_data?.purchase_units[0].payments.authorizations[0].id;
		if (!authorization_id) return;

		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const response = await fetch(`${this.base}/v2/payments/authorizations/${authorization_id}/void`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`
				}
			});
			if (!response.ok) {
				const error = await response.text();
				throw response.status + " " + error;
			}
		} catch (err) {
			Logs.log("system", "paypal_void_fail", err, ELogLevel.ERROR);
		}
	}

	async makePayouts(payouts: IPayout[]): Promise<{ retry: boolean; data?: IPaypalPayoutBatchResponse }> {
		const accessToken = await this.getAuthToken();
		if (!accessToken) {
			Logs.log("system", "paypal_payout_fail", "Failed to get PayPal access token", ELogLevel.VERBOSE);
			return { retry: true };
		}

		try {
			const payload = {
				sender_batch_header: {
					// unique per item-set so a retry of the same batch is rejected by PayPal
					sender_batch_id: payouts
						.map(p => p._id?.toString())
						.sort()
						.join("-")
						.slice(0, 256),
					recipient_type: "EMAIL",
					email_subject: "Payout from CTrade",
					email_message: "You have received your Payout. Thank you for using our service!"
				},
				items: payouts.map(payout => ({
					recipient_type: "EMAIL",
					amount: {
						value: ((payout.amount - payout.fee) / 100).toFixed(2),
						currency: "USD"
					},
					note: "Payout from CTrade",
					receiver: payout.email,
					sender_item_id: payout._id?.toString(),
					purpose: "GOODS"
				}))
			};

			const response = await fetch(`${this.base}/v1/payments/payouts`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`
				},
				body: JSON.stringify(payload)
			});
			const data = (await response.json()) as IPaypalPayoutBatchResponse & { name?: string };
			if (!response.ok) {
				if (response.status === 422 && data.name === "INSUFFICIENT_FUNDS") {
					Logs.log("system", "paypal_payout_fail", response.status + " " + JSON.stringify(data), ELogLevel.VERBOSE);
					return { retry: true };
				}
				throw response.status + " " + JSON.stringify(data);
			}

			Logs.log("system", "paypal_payout_success", payouts.map(p => p._id).join(", "), ELogLevel.INFO);
			return { retry: false, data };
		} catch (err) {
			Logs.log("system", "paypal_payout_fail", err, ELogLevel.VERBOSE);
			return { retry: false };
		}
	}

	/**
	 * Fetches the current balance of the PayPal account
	 * @returns The current balance in cents
	 */
	async getBalance() {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const response = await fetch(`${this.base}/v1/reporting/balances`, {
				headers: {
					Authorization: `Bearer ${accessToken}`
				}
			});
			if (!response.ok) {
				const error = await response.text();
				throw response.status + " " + error;
			}

			const data = await response.json();

			const usd_balance = data.balances.find((balance: any) => balance.currency === "USD").total_balance;

			if (usd_balance) return parseFloat(usd_balance.value) * 100;
		} catch (err) {
			Logs.log("system", "paypal_get_balance_fail", err, ELogLevel.ERROR);
		}
	}

	async getRecentBankPayouts() {
		const [own, other] = await Promise.all([this.getRecentBankPayoutFetch(true), this.getRecentBankPayoutFetch(false)]);
		return [...(own || []), ...(other || [])];
	}
	private async getRecentBankPayoutFetch(own = false) {
		try {
			const accessToken = await this.getAuthToken();
			if (!accessToken) throw "Failed to get PayPal access token";

			const query = new URLSearchParams({
				start_date: new Date(Date.now() - DAY * 4).toISOString(),
				end_date: new Date(Date.now() + DAY).toISOString(), // + day to account for timezone differences
				transaction_type: own ? "T0403" : "T0400"
			});

			const response = await fetch(`${this.base}/v1/reporting/transactions?${query.toString()}`, {
				headers: {
					Authorization: `Bearer ${accessToken}`
				}
			});
			if (!response.ok) throw "Status " + response.status;

			const data = await response.json();
			if (!data?.transaction_details) return [];

			return data.transaction_details.map((transaction: any) => ({
				cents: Math.round(-parseFloat(transaction.transaction_info.transaction_amount.value) * 100),
				sent_at: new Date(transaction.transaction_info.transaction_initiation_date).getTime(),
				reference: transaction.transaction_info.bank_reference_id || transaction.transaction_info.transaction_id
			})) as { cents: number; sent_at: number; reference: string }[];
		} catch (err) {
			Logs.log("system", "paypal_get_recent_bank_payouts_fail", err, ELogLevel.WARN);
		}
	}

	/**
	 * Fetches a the current PayPal access token. If use_alt_credentials is true, it will use the alternate client ID and secret (from alt account)
	 */
	private async getAuthToken() {
		if (this.auth_token.expires > Date.now()) return this.auth_token.token;

		try {
			const auth = Buffer.from(process.env.PAYPAL_CLIENT_ID + ":" + process.env.PAYPAL_CLIENT_SECRET).toString("base64");
			const response = await fetch(`${this.base}/v1/oauth2/token`, {
				method: "POST",
				body: "grant_type=client_credentials",
				headers: {
					Authorization: `Basic ${auth}`
				}
			});
			if (!response.ok) throw "Status " + response.status;

			const data = await response.json();

			this.auth_token.token = data.access_token;
			this.auth_token.expires = Date.now() + data.expires_in * 1000 - 1000;

			return data.access_token;
		} catch (err) {
			Logs.log("system", "paypal_token_fail", err, ELogLevel.ERROR);
			return;
		}
	}
}

const paypal = new Paypal();
export default paypal;

export interface IPaypalPayoutBatchResponse {
	batch_header: BatchHeader;
}
interface BatchHeader {
	sender_batch_header: SenderBatchHeader;
	payout_batch_id: string;
	batch_status: string;
}
interface SenderBatchHeader {
	sender_batch_id: string;
	email_subject: string;
	email_message: string;
}
