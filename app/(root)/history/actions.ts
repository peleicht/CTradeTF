"use server";

import { withdrawItems } from "@/api/controllers/service";
import { validateJWT } from "@/lib/server/auth";
import { logServerActionError } from "@/lib/server/util";
import { hasRole } from "@/lib/shared/user";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import Payout from "@/mongo/Payout";
import User from "@/mongo/User";
import { PayoutStatus } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";

export async function makeWithdrawl() {
	try {
		const user = await validateJWT();
		if (!user.trade_url) return "No trade url set";

		if (user && !hasRole(user, ERoles.SELLER)) {
			const not_delivered_items = await MongoItem.find({
				steam_id: user.steam_id,
				$or: [{ pending: null }, { "pending.type": "withdrawal" }]
			});

			if (not_delivered_items.length == 0) return "No items to withdraw";

			const ids = not_delivered_items.map(item => item.item.id!);
			await withdrawItems(ids, user, undefined, false);
		}
	} catch (err) {
		await logServerActionError("check_not_withdrawn_items_error", err, ELogLevel.WARN);
		if (typeof err == "string") return err;
		return "Failed to withdraw items";
	}
}

export async function cancelPendingPayout(timestamp: number) {
	try {
		const user = await validateJWT();

		const canceled_payout = await Payout.findOneAndUpdate(
			{
				steam_id: user.steam_id,
				timestamp,
				status: PayoutStatus.PENDING,
				locked: { $ne: true }
			},
			{
				status: PayoutStatus.CANCELLED
			}
		);
		if (!canceled_payout) throw "Payout not found: " + timestamp;

		await User.updateOne({ steam_id: user.steam_id }, { $inc: { balance: canceled_payout.amount } });

		Logs.log(user.steam_id, "cancel_payout", `${canceled_payout.method.toUpperCase()} ${formatCentsToDollar(canceled_payout.amount)}`);
	} catch (err) {
		await logServerActionError("cancel_pending_payout_error", err, ELogLevel.WARN);
		if (typeof err == "string") return err;
		return "Failed to cancel payout";
	}
}
