"use server";

import { updatePrice } from "@/api/controllers/prices";
import { withdrawItems } from "@/api/controllers/service";
import { itemTraitsToSKU } from "@/item/client";
import { validateJWTSC, validateJWTUserlessSC } from "@/lib/server/auth";
import { parseOutgoingOfferResponse } from "@/lib/server/trades";
import { checkPermissions } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import MongoItem, { ItemDocument } from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import { ItemDisplay, PriceUpdate } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { QueryFilter } from "mongoose";

/**
 * Update the price of an item
 * @param item
 * @param cents
 */
export async function priceUpdate(item: ItemDisplay, cents: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.SELLER], [EBans.SELLING])) throw "Unauthorized";

		let update: PriceUpdate;
		if (item.count! > 1) {
			update = {
				sku: itemTraitsToSKU(item.item)!,
				cents,
				pricing_group: item.pricing_group
			};
		} else {
			update = {
				item_id: item.item.id!,
				cents
			};
		}

		await updatePrice(update, user.steam_id);

		// @ts-ignore
		Logs.log(user.steam_id, "price_update", (update.sku || update.item_id) + " -> " + cents, ELogLevel.VERBOSE);
	} catch (err) {
		Logs.log("system", "price_update_failed", item.item.id + " -> " + cents + ": " + String(err), ELogLevel.VERBOSE);
	}
}

/**
 * Withdraw items with the specified ids from the site
 * @param ids
 * @returns
 */
export async function withdrawItemIDs(ids: string[]) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.WITHDRAW])) throw "Unauthorized";
		if (ids.length === 0) throw "No items to withdraw";

		const response = await withdrawItems(ids, user);

		return parseOutgoingOfferResponse(response, user.steam_id);
	} catch (err) {
		const all_ids = ids.length > 1 ? " + " + (ids.length - 1) : "";
		Logs.log("system", "withdraw_fail", ids[0] + all_ids + ": " + String(err), ELogLevel.WARN);

		return "Failed to withdraw items. Please try again later.";
	}
}

/**
 * Group the item with the specified id with the items with the specified pricing_group/id
 * @param id
 * @param sku
 * @param group_id
 * @param grouped_item_id
 * @returns
 */
export async function groupItems(id: string, sku: string, pricing_group?: number, grouped_item_id?: string, org_pricing_group?: number) {
	try {
		const user = await validateJWTUserlessSC();
		if (!user) return;

		// get grouped item & group
		let grouped_item: ItemDocument | null = null;
		if (pricing_group !== undefined) {
			// group with known pricing group
			grouped_item = await MongoItem.findOne({ sku, steam_id: user.steam_id, pricing_group });
			if (!grouped_item) return;
		} else if (grouped_item_id) {
			// grouped with other id priced item, make new group first
			[pricing_group, grouped_item] = await Promise.all([
				MongoItem.determinePriceGroup(user.steam_id, sku, true),
				MongoItem.findOne({ "item.id": grouped_item_id, steam_id: user.steam_id, pricing_group: -1 })
			]);
			if (!grouped_item) return;
			grouped_item.pricing_group = pricing_group;
			await grouped_item.save();
		} else return;

		// update items
		let result;
		const query: QueryFilter<ItemDocument> = { sku, steam_id: user.steam_id, pending: null };
		const set = { pricing_group, cents: grouped_item?.cents };
		if (org_pricing_group !== undefined && org_pricing_group != -1) {
			query.pricing_group = org_pricing_group;
			result = await MongoItem.updateMany(query, { $set: set });
		} else {
			query["item.id"] = id;
			result = await MongoItem.updateOne(query, { $set: set });
		}

		if (result.modifiedCount === 0) return;

		return pricing_group;
	} catch (err) {
		Logs.log("system", "group_fail", err, ELogLevel.WARN);
	}
}
export async function groupAllItems(sku: string) {
	try {
		const user = await validateJWTUserlessSC();
		if (!user) return;

		const pricing_group = await MongoItem.determinePriceGroup(user.steam_id, sku, true);
		await MongoItem.updateMany({ sku, steam_id: user.steam_id, pending: null }, { $set: { pricing_group, cents: 0 } });
		await OverviewItem.regetLowestPrice(sku);

		return pricing_group;
	} catch (err) {
		Logs.log("system", "group_all_fail", err, ELogLevel.WARN);
	}
}
/**
 * Ungroup the item with the specified id, pricing_group will be set to -1 (priced by id)
 * @param id
 * @returns
 */
export async function ungroupItem(id: string) {
	try {
		const user = await validateJWTUserlessSC();
		if (!user) throw "Invalid user";

		const result = await MongoItem.updateOne({ "item.id": id, steam_id: user.steam_id, pending: null }, { $set: { pricing_group: -1 } });

		return result.modifiedCount > 0;
	} catch (err) {
		Logs.log("system", "group_fail", err, ELogLevel.WARN);
		return false;
	}
}
