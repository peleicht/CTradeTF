import { KEYS_STEAM_ID } from "@/api/config";
import { giveCreditsToSeller, takeBalanceFromBuyer } from "@/api/controllers/sale";
import Item from "@/item/server/Item";
import { handleAPIError, postSale, saleHasShelfExpander } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import BotItemCounter from "@/lib/server/classes/BotItemCounter";
import { SHELF_EXPANDER_SPACE } from "@/lib/shared/config";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { INewItem, OutgoingOfferComplete } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		await botAuth(request);

		const body = (await request.json()) as OutgoingOfferComplete;

		let pricing_group = 0;
		try {
			pricing_group = await MongoItem.determinePriceGroup(KEYS_STEAM_ID, "5021;6");
		} catch {}

		const new_keys: INewItem[] = body.items_received!.map(id => {
			return {
				full_name: "Mann Co. Supply Crate Key",
				steam_id: KEYS_STEAM_ID,
				bot_id: body.bot_id,
				sku: "5021;6",
				item: {
					...Item.KEY.toJSON(),
					id
				},
				pricing_group
			};
		});

		await Promise.all([MongoItem.deleteItems(body.items_sent, body.bot_id), MongoItem.addNewItems(new_keys), completeSale(body.sale_ids![0])]);

		const items_gained = (body.items_received?.length || 0) - body.items_sent.length;
		BotItemCounter.addItems(body.bot_id, items_gained);

		Logs.log(body.steam_id, "offer_accepted", "bot_id " + body.bot_id + "; " + body.items_sent.join(","), ELogLevel.VERBOSE);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

async function completeSale(sale_id: string) {
	const sale = await Sale.findOne({ _id: sale_id });
	if (!sale) return;

	const promises: Promise<any>[] = [sale.delivered(), giveCreditsToSeller(sale, false)];
	if (sale.payment.from_balance < 0) promises.push(takeBalanceFromBuyer(sale)); // give extra balance to buyer (>0 taken before offer sent)

	await Promise.all(promises);

	if (saleHasShelfExpander(sale)) {
		const buyer = await User.getUserBySteamId(sale.buyer);
		if (buyer) {
			const shelf_space_items = sale.items.filter(i => i.sku == "ctrade_shelf_expander");
			const total_expanders = shelf_space_items.reduce((acc, i) => acc + i.ids.length, 0);
			buyer.shelf_space += SHELF_EXPANDER_SPACE * total_expanders;
			await buyer.save();
		}
	}

	await postSale(sale.toObject());

	Logs.log("system", "transfer_done", sale!._id.toString(), ELogLevel.INFO);
}
