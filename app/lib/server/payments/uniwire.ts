import {
	crypto_types,
	IPendingSale,
	UniwireBalance,
	UniwireBalanceItem,
	UniwireBalanceResult,
	UniwireExchangeRate,
	UniwireExchangeRatesResult,
	UniwirePaymentResult
} from "@/types";
import crypto from "crypto";
import { Base64 } from "js-base64";
import { InitPaymentOptions, InitPaymentResult } from ".";
import { makeReturnURL } from "./shared";

class Uniwire {
	private base_url = "https://api.uniwire.com/v1";

	async getBalances(): Promise<UniwireBalance[]> {
		const result: UniwireBalanceResult = await this.uniwireAPIRequest("/wallets", undefined, "GET");
		return result.result;
	}
	async getExchangeRates(): Promise<UniwireExchangeRate[]> {
		const result: UniwireExchangeRatesResult = await this.uniwireAPIRequest("/exchange-rates", undefined, "GET");
		return result.result;
	}

	async getUSDCentsBalance(): Promise<number> {
		const [balances, exchange_rates] = await Promise.all([this.getBalances(), this.getExchangeRates()]);

		let usd_balance = 0;
		for (const balance of balances) {
			usd_balance += getUSDTotal(balance, exchange_rates);
		}

		return Math.floor(usd_balance * 100);

		function getUSDTotal(balance: UniwireBalance, exchange_rates: UniwireExchangeRate[]) {
			let usd_total = getSingleBalanceUSDTotal(balance.balances, exchange_rates);

			if (balance.token_balances) {
				for (let b of balance.token_balances) {
					usd_total += getSingleBalanceUSDTotal(b, exchange_rates);
				}
			}

			return usd_total;
		}
		function getSingleBalanceUSDTotal(balance: UniwireBalanceItem, exchange_rates: UniwireExchangeRate[]) {
			if (!balance.available) return 0;

			let usd_total = 0;

			let coin_total = parseFloat(balance.available || "0");
			if (balance.to_consolidate) coin_total += parseFloat(balance.to_consolidate);

			if (coin_total) {
				const symbol = networkOrCurrencyToExchangeRateSymbol(balance.currency || balance.network || "");
				if (!symbol) return 0;

				const exchange_rate = exchange_rates.find(rate => rate.symbol === symbol);
				if (exchange_rate) usd_total += coin_total * parseFloat(exchange_rate.rate_usd);
			}

			return usd_total;
		}
		function networkOrCurrencyToExchangeRateSymbol(s: string) {
			switch (s) {
				case "POLYGON":
					return "POL";
				case "BASE":
					return "ETH-BASE";
				case "ARBITRUM":
					return "ETH-ARBITRUM";
				default:
					return s;
			}
		}
	}

	/**
	 * Creates a crypto payment session.
	 * @returns [payment id, redirect url, third party payment data]
	 */
	async createPayment(sale: IPendingSale, options: InitPaymentOptions): Promise<InitPaymentResult> {
		if (!crypto_types.includes(sale.payment.crypto_type!)) throw "Invalid cryptocurrency type " + sale.payment.crypto_type;

		const id = sale._id.toString();

		const result: UniwirePaymentResult = await this.uniwireAPIRequest(
			"/invoices",
			{
				profile_id: process.env.UNIWIRE_PROFILE_ID,
				amount: options.total_cents / 100,
				currency: "USD",
				kind: sale.payment.crypto_type,
				passthrough: id,
				notes: options.description
			},
			"POST"
		);

		return {
			redirect_url: "https://uniwire.com/invoice/" + result.result.id + "?success_url=" + makeReturnURL(id),
			payment_id: result.result.id,
			payment_data: result.result
		};
	}

	async refundPaymentIfNeeded(sale: IPendingSale) {
		if (!sale.payment.payment_data.checkout) return;

		// TODO
	}

	private async uniwireAPIRequest(path: string, payload: any = {}, method: string = "GET") {
		payload.request = "/v1" + path + "/";
		payload.nonce = Date.now();

		const encoded_payload = JSON.stringify(payload);
		const b64 = Base64.encode(encoded_payload);
		const signature = this.encode_hmac(process.env.UNIWIRE_API_SECRET, b64);

		const url = this.base_url + path + "/";
		const response = await fetch(url, {
			method: method,
			headers: {
				"X-CC-KEY": process.env.UNIWIRE_API_KEY,
				"X-CC-PAYLOAD": b64,
				"X-CC-SIGNATURE": signature
			}
		});

		if (!response.ok) {
			const error = await response.text();
			throw new Error(response.status + " " + error);
		}

		return response.json();
	}
	private encode_hmac(key: string, msg: string) {
		return crypto.createHmac("sha256", key).update(msg).digest("hex");
	}

	verifyUniwireWebhook(body: any) {
		const signature = body.signature;
		const callback_id = body.callback_id;

		return signature == this.encode_hmac(process.env.UNIWIRE_CALLBACK_TOKEN, callback_id);
	}
}

export default new Uniwire();
