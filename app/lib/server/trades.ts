import Logs from "@/mongo/Logs";
import { OutgoingOfferResponse } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";

/**
 * Gets the response from the trade offer and logs the result. Returns an error message if the trade offer failed.
 */
export function parseOutgoingOfferResponse(response: OutgoingOfferResponse[], steam_id: string, sale_id?: string) {
	const codes = response.filter(r => r.failure_reason).map(r => r.failure_reason);
	if (codes.length === 0) {
		Logs.log(steam_id, "withdraw_start", sale_id, ELogLevel.INFO);
		return;
	}

	Logs.log(steam_id, "withdraw_fail", sale_id + ": " + codes.join(", "), ELogLevel.WARN);

	if (codes[0] != "Failed" && codes.every(code => code === codes[0])) return "Failed to withdraw items: " + codes[0]; // send reason if all reasons are the same
	if (codes.length == response.length) return "Failed to withdraw items. Please try again later.";
	return "Failed to withdraw some of your items. Please try again later.";
}

export function samePriceAmount(price1: number, price2: number, tolerance = 0.002) {
	return Math.abs(price1 - price2) / price1 <= tolerance;
}
