import Logs from "@/mongo/Logs";
import MongoConfig from "@/mongo/MongoConfig";
import { do_not_send_price_update_items_skus, do_not_send_price_update_items_types, WebsocketPriceUpdate } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { priceUpdateDomain } from "../shared/util";
import { ItemTraits } from "@/item/shared/types";

const METAL_TO_KEY_RATIO = 60; // 60 ref = 1 key
const SELL_PLACEHOLDER_KEYS = 10000;

/**
 * Gets the estimated price (sell_median or ai estimate) of an item, in cents
 * @returns -1 if the request succeeded but no estimate was found
 */
export async function getItemEstimate(sku: string, item: ItemTraits): Promise<[boolean, number | undefined]> {
	if (item.texture !== undefined) return [true, undefined]; // pricer doesnt support warpaint items

	try {
		const [response, key_price] = await Promise.all([
			fetch(`${process.env.PRICER_URL}/price?sku=${sku}`, {
				headers: {
					Authorization: `Bearer ${process.env.PRICER_API_KEY}`
				},
				signal: AbortSignal.timeout(5000)
			}),
			MongoConfig.getConfig<number>("sale_key_price")
		]);
		if (!response.ok) throw response.statusText;

		const data: PricerResponse = await response.json();

		// estimate should be lowest valid sell price
		const potential_estimates = [];
		if (data.sell.keys != SELL_PLACEHOLDER_KEYS) potential_estimates.push(currencyToCents(data.sell, key_price));
		if (data.sell_average.keys != SELL_PLACEHOLDER_KEYS) potential_estimates.push(currencyToCents(data.sell_average, key_price));
		if (item.unusual) {
			if (data.estimate) potential_estimates.push(Math.ceil(data.estimate * key_price));
			if (potential_estimates.length) {
				// only include if there are other potential estimates so no stupid values are used
				if (data.sell_median) potential_estimates.push(Math.ceil(data.sell_median * key_price));
				if (data.lowest_sell_price && data.lowest_sell_price.keys != SELL_PLACEHOLDER_KEYS) {
					potential_estimates.push(currencyToCents(data.lowest_sell_price, key_price));
				}
			}
		} else {
			if (data.sell_median) potential_estimates.push(Math.ceil(data.sell_median * key_price));
			if (data.lowest_sell_price && data.lowest_sell_price.keys != SELL_PLACEHOLDER_KEYS) {
				potential_estimates.push(currencyToCents(data.lowest_sell_price, key_price));
			}
		}

		if (!potential_estimates.length) return [true, undefined];

		const lowest_estimate = Math.min(...potential_estimates);

		return [true, lowest_estimate];
	} catch (error: any) {
		const str_error = error.toString();
		if (!str_error.includes("Not found")) Logs.log("system", "estimate_fail", sku + ": " + str_error, ELogLevel.VERBOSE);
		return [false, undefined];
	}
}
function currencyToCents(currency: Currency, key_price: number): number {
	const metal = currency.metal + currency.small_metal / 9;
	const keys = currency.keys + metal / METAL_TO_KEY_RATIO;
	return Math.ceil(keys * key_price);
}

export async function sendPriceUpdates(...updates: WebsocketPriceUpdate[]) {
	try {
		// remove items from updates if they are not needed, or if they are too many
		updates = updates.map(u => {
			if (u.items) {
				if (do_not_send_price_update_items_types.includes(u.items[0].type!) || do_not_send_price_update_items_skus.includes(u.sku)) delete u.items;
				else if (u.items.length > 100) u.items = u.items.slice(0, 100);
			}
			return u;
		});

		const resp = await fetch(priceUpdateDomain() + "/update", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.WEBSOCKET_SECRET}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify(updates)
		});
		if (!resp.ok) throw resp.status;
	} catch (err: any) {
		Logs.log("system", "send_price_update_fail", err.cause?.code || err, ELogLevel.VERBOSE);
	}
}

interface PricerResponse {
	sku: string;
	buy: Currency;
	sell: Currency;
	buy_average: Currency;
	sell_average: Currency;
	estimate?: number; // in keys (float)
	buy_median?: number; // in keys (float)
	sell_median?: number; // in keys (float)
	lowest_sell_price?: Currency;
}
interface Currency {
	keys: number;
	metal: number; // represents amount of ref (7.55ref -> 7 metal)
	small_metal: number; // represents amount of scrap (7.55ref -> 5 small metal)
	time: number;
}
