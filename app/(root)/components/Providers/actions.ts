"use server";

import { withdrawItems } from "@/api/controllers/service";
import { validateJWTSC } from "@/lib/server/auth/jwt_auth";
import { parseOutgoingOfferResponse } from "@/lib/server/trades";
import { logServerActionError } from "@/lib/server/util";
import { checkPermissions } from "@/lib/shared/user";
import { domain } from "@/lib/shared/util";
import Sale from "@/mongo/Sale";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";

/**
 * Withdraw all of the users items from the site
 * @returns
 */
export async function withdrawAllItems() {
	try {
		const user = await validateJWTSC();
		if (!user) return "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.WITHDRAW])) return "Failed to withdraw items. Please try again later.";

		// get all pending sales that havent been delivered (ready, trade_failed, trade_declined)
		const pending_sales = await Sale.find({ buyer: user.steam_id, status: { $in: ["paid", "ready", "trade_failed", "trade_declined"] } });

		const response = await withdrawItems([], user, pending_sales);

		return parseOutgoingOfferResponse(response, user.steam_id);
	} catch (err) {
		await logServerActionError("withdraw_fail", err, ELogLevel.WARN);

		if (typeof err == "string") return "Failed to withdraw: " + err;
		return "Failed to withdraw items. Please try again later.";
	}
}

export async function checkTradeURL() {
	try {
		const user = await validateJWTSC();
		if (!user) return "Invalid user";
		if (!user.trade_url) return "No trade URL";

		fetch(domain() + "/api/private/service/async-trade-url-check?steam_id=" + user.steam_id, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.CRON_SECRET}`,
				"Content-Type": "application/json"
			}
		}).catch();
	} catch (err) {
		await logServerActionError("trade_url_check_fail", err, ELogLevel.WARN);
	}
}
