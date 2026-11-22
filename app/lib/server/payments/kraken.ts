import { createHash, createHmac } from "crypto";

const environment = "https://api.kraken.com";

class Kraken {
	private conversion_cache: Record<string, number> = {};

	async getBalances(): Promise<Record<string, number>> {
		const result: KrakenBalanceResponse = await this.krakenRequest({
			path: "/0/private/Balance",
			method: "POST"
		});

		Object.keys(result.result).forEach(key => {
			result.result[key] = Number(result.result[key]); // convert string to number
		});

		return result.result;
	}

	async getTradableAssetPairs(): Promise<KrakenAssetPairsResponse> {
		return await this.krakenRequest({
			path: "/0/public/AssetPairs",
			method: "GET"
		});
	}

	/**
	 * Estimate the amount of crypto resulting from a conversion of USD to target_crypto
	 * @param target_crypto - e.g. USDC
	 * @param amount in target currency
	 * @returns estimated amount in from currency
	 */
	async makeConversionEstimate(target_crypto: string, usd_cents_amount: number): Promise<number | undefined> {
		if (target_crypto === "USDC") return usd_cents_amount / 100;

		let price = this.conversion_cache[target_crypto];

		if (!price) {
			const ticker = this.getCryptoPair(target_crypto);

			const response: KrakenTickerResponse = await this.krakenRequest({
				path: "/0/public/Ticker",
				method: "GET",
				query: {
					pair: ticker
				}
			});

			const result = response.result[ticker];
			price = Number(result.c[0]);

			// sanity checks for reasonable volume, price
			if (Number(result.v[1]) < 100000 || Math.abs(price / Number(result.p[1]) - 1) > 0.01) return;
		}

		this.conversion_cache[target_crypto] = price;

		const amount = usd_cents_amount / (price * 100);
		if (amount < 0.000001) return;

		return Math.floor(amount * 1000000) / 1000000; // round to 6 decimal places
	}

	/**
	 * Create a conversion order. Order is not necessarily filled immediately.
	 * @param to - e.g. USDC
	 * @param amount in from currency
	 */
	async makeUSDConversionOrder(to: string, cents: number): Promise<KrakenConversionOrderResponse> {
		return await this.krakenRequest({
			path: "/0/private/AddOrder",
			method: "POST",
			body: {
				ordertype: "market",
				type: "buy",
				volume: (cents / 100).toFixed(2),
				pair: this.getCryptoPair(to)
			}
		});
	}

	async transferToCoinbase(cents: number) {
		return await this.krakenRequest({
			path: "/0/private/Withdraw",
			method: "POST",
			body: {
				asset: "USDC",
				key: "Coinbase",
				amount: (cents / 100).toFixed(2)
			}
		});
	}

	async krakenRequest({
		method = "GET",
		path = "",
		query = {},
		body = {}
	}: {
		method?: string;
		path?: string;
		query?: Record<string, string | number | boolean>;
		body?: any;
	}) {
		let url = environment + path;
		let queryString = "";
		if (Object.keys(query).length > 0) {
			queryString = mapToURLValues(query).toString();
			url += "?" + queryString;
		}

		let nonce = "";
		if (method != "GET") {
			nonce = body["nonce"];
			if (!nonce) {
				nonce = getNonce();
				body["nonce"] = nonce;
			}
		}

		const headers: Record<string, string> = {};
		let bodyString = null;
		if (Object.keys(body).length > 0) {
			bodyString = JSON.stringify(body);
			headers["Content-Type"] = "application/json";
		}

		headers["API-Key"] = process.env.KRAKEN_PUBLIC_KEY;
		headers["API-Sign"] = getSignature(process.env.KRAKEN_PRIVATE_KEY, queryString + (bodyString || ""), nonce, path);

		const response = await fetch(url, { method: method, headers: headers, body: bodyString });

		const data = await response.json();
		if (data.error?.length > 0) throw new Error(data.error[0]);

		return data;
	}

	private getCryptoPair(crypto: string) {
		switch (crypto) {
			case "USDC":
				return "USDCUSD";
			case "ETH":
				return "XETHZUSD";
			default:
				throw new Error(`Unsupported crypto: ${crypto}`);
		}
	}
}

export default new Kraken();

function getNonce() {
	return Date.now().toString();
}

function getSignature(privateKey = "", data = "", nonce = "", path = "") {
	return sign({
		privateKey: privateKey,
		message:
			path +
			createHash("sha256")
				.update(nonce + data)
				.digest("binary")
	});
}

function sign({ privateKey = "", message = "" }) {
	return createHmac("sha512", Buffer.from(privateKey, "base64")).update(message, "binary").digest("base64");
}

function mapToURLValues(object: Record<string, string | number | boolean>) {
	return new URLSearchParams(
		Object.entries(object).map(([k, v]) => {
			if (typeof v == "object") v = JSON.stringify(v);
			return [k, String(v)];
		})
	);
}

interface KrakenBalanceResponse {
	result: Record<string, number>; // e.g. ZUSD, USDC, USDT, etc.
	error: string[];
}

interface KrakenAssetPairsResponse {
	result: {
		[key: string]: {
			altname: string; // same as key, currency pair e.g. USDCUSD
			wsname: string; // same as altname but with / between pair e.g. USDC/USD
			aclass_base: string;
			base: string; // from currency e.g. USDC
			aclass_quote: string;
			quote: string; // to currency e.g. USD
			lot: string;
			cost_decimals: number;
			pair_decimals: number;
			lot_decimals: number;
			lot_multiplier: number;
			leverage_buy: number[];
			leverage_sell: number[];
			fees: [number, number][]; // [monthly volume, fee]
			fees_maker: [number, number][]; // [monthly volume, fee]
			fee_volume_currency: string;
			margin_call: number;
			margin_stop: number;
			ordermin: string; // minimum order size in quote currency
			costmin: string;
		};
	};
	error: string[];
}

interface KrakenTickerResponse {
	result: {
		[key: string]: {
			// currency pair e.g. USDCUSD
			a: [
				string, // ask price
				string, // ask whole lot volume
				string // ask lot volume
			];
			b: [
				string, // bid price
				string, // bid whole lot volume
				string // bid lot volume
			];
			c: [
				string, // last trade price
				string // last trade volume
			];
			v: [
				string, // volume today
				string // volume last 24h
			];
			p: [
				string, // average price today
				string // average price last 24h
			];
			t: [
				number, // number of trades today
				number // number of trades last 24h
			];
			l: [
				string, // low price today
				string // low price last 24h
			];
			h: [
				string, // high price today
				string // high price last 24h
			];
			o: string; // opening price
		};
	};
	error: string[];
}

interface KrakenConversionOrderResponse {
	result: {
		discr: {
			order: string;
			close: string;
		};
		txid: string[];
	};
	error: string[];
}
