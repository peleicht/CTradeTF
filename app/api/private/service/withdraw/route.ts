import { handleAPIError } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import BotItemCounter from "@/lib/server/classes/BotItemCounter";
import { hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { OutgoingOfferComplete } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		await botAuth(request);

		const body = (await request.json()) as OutgoingOfferComplete;

		await MongoItem.deleteItems(body.items_sent, body.bot_id);

		await Promise.all([checkUserNotWithdrawn(body.steam_id), checkSalesComplete(body.sale_ids)]);

		BotItemCounter.addItems(body.bot_id, -body.items_sent.length);
		Logs.log(body.steam_id, "withdraw_accepted", "bot_id " + body.bot_id + "; " + body.items_sent.join(","), ELogLevel.INFO);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

/**
 * check if user has any items that are not delivered (to display the client side banner)
 * @param body
 */
async function checkUserNotWithdrawn(steam_id: string) {
	const user = await User.findOne({ steam_id: steam_id });
	if (user && !hasRole(user, ERoles.SELLER)) {
		const not_delivered_item = await MongoItem.findOne({ steam_id: steam_id, pending: null });
		if (not_delivered_item) {
			if (!user.has_not_withdrawn_items) {
				user.has_not_withdrawn_items = true;
				await user.save();
			}
		} else {
			if (user.has_not_withdrawn_items) {
				user.has_not_withdrawn_items = false;
				await user.save();
			}
		}
	}
}

/**
 * check if sale fully delivered
 * @param sale_id
 * @returns
 */
async function checkSalesComplete(sale_ids?: string[]) {
	if (!sale_ids) return;

	const sales = await Sale.find({ _id: { $in: sale_ids } });
	await Promise.all(
		sales.map(async sale => {
			const ids = sale.items.map(item => item.ids).flat();
			const not_delivered_item = await MongoItem.findOne({ "item.id": { $in: ids } });
			if (!not_delivered_item) await sale.delivered();
		})
	);
}
