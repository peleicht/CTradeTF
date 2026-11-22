import { MISSING_ITEMS_STEAM_ID } from "@/api/config";
import { depositItems } from "@/api/controllers/service";
import { ItemTraits } from "@/item/shared/types";
import { handleAPIError } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import LostItem from "@/mongo/LostItem";
import MongoItem, { IItem } from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import { Deposit, ExistingItems } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		await botAuth(request);

		const body = (await request.json()) as ExistingItems;

		const existing_items = await MongoItem.find({ bot_id: body.bot_id }, { "item.id": 1, _id: 0 });
		const existing_ids = existing_items.map(item => item.item.id!);

		const body_ids = body.items.map(item => item.item.id!);

		for (let i = 0; i < body_ids.length; i++) {
			const bot_item_id = body_ids[i];
			const db_item_i = existing_ids.indexOf(bot_item_id);
			if (db_item_i != -1) {
				existing_ids.splice(db_item_i, 1);
				body_ids.splice(i, 1);
				i--;
			}
		}

		let item_ids_not_in_db = body_ids;
		const item_ids_not_in_bot = existing_ids;

		// delete items that are not in the bot's inventory, and save them in case they are found later
		if (existing_ids.length) {
			Logs.log("system", "db_items_lost", item_ids_not_in_bot.join(","), ELogLevel.INFO);
			const lost_items = await MongoItem.find({ bot_id: body.bot_id, "item.id": { $in: item_ids_not_in_bot } }, { _id: 0 });

			await Promise.all([LostItem.addLostItems(lost_items), MongoItem.deleteItems(item_ids_not_in_bot, body.bot_id)]);
			await Promise.all(lost_items.map(item => OverviewItem.regetLowestPrice(item.sku)));
		}

		// search lost items for missing items
		if (item_ids_not_in_db.length) {
			const found_lost_items = await LostItem.find({ bot_id: body.bot_id, "item.id": { $in: item_ids_not_in_db } }).lean();

			if (found_lost_items.length) {
				Logs.log("system", "bot_items_found_in_lost_items", found_lost_items.map(item => item.item.id!).join(","), ELogLevel.INFO);

				const deposits: Deposit[] = [];
				for (let item of found_lost_items) {
					const deposit_item = {
						item: item.item as ItemTraits,
						full_name: item.full_name,
						sku: item.sku
					};

					const deposit = deposits.find(deposit => deposit.steam_id == item.steam_id);
					if (deposit) {
						deposit.items.push(deposit_item);
					} else {
						deposits.push({
							steam_id: item.steam_id,
							bot_id: body.bot_id,
							items: [deposit_item]
						});
					}
				}

				await Promise.all(deposits.map(deposit => depositItems(deposit, false)));

				item_ids_not_in_db = item_ids_not_in_db.filter(id => !found_lost_items.some(item => item.item.id! == id));
			}
		}

		// missing items not found in lost items -> temp deposit to account for management, possible reassignment
		if (item_ids_not_in_db.length) {
			Logs.log("system", "unknown_items_found", item_ids_not_in_db.join(","), ELogLevel.INFO);

			const missing_items = body.items.filter(item => item_ids_not_in_db.includes(item.item.id!));
			const deposit: Deposit = {
				steam_id: MISSING_ITEMS_STEAM_ID,
				bot_id: body.bot_id,
				items: missing_items
			};

			await depositItems(deposit, false);
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
