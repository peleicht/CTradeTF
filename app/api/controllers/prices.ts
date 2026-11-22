import { validate } from "@/lib/server";
import { sendPriceUpdates } from "@/lib/server/external";
import Logs from "@/mongo/Logs";
import MongoItem, { ItemDocument } from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import { PriceUpdate, PriceUpdateResponse, PriceUpdateSchema, PriceUpdates, PriceUpdatesSchema, FailedPriceUpdate } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { QueryFilter } from "mongoose";

const KEY_SKU = "5021;6";

/**
 * Update the price of a single item. Will sell to buy orders if the price is higher than the buy order price.
 * @param update
 * @param steam_id
 * @param wait_time Time in milliseconds to wait before updating the price. If the item was updated within this time, it will not be updated again.
 * @returns The new price of the item or -1 if the item was sold to a buy order.
 */
export async function updatePrice(update: PriceUpdate, steam_id: string, wait_time?: number): Promise<PriceUpdateResponse> {
	validate(PriceUpdateSchema, update);

	const now = Date.now();
	let item: ItemDocument | null = null;

	let updated = [];
	if ("sku" in update) {
		const query: QueryFilter<ItemDocument> = {
			steam_id,
			sku: update.sku
		};
		if (update.pricing_group !== undefined) query.pricing_group = update.pricing_group;
		let items_to_update = await MongoItem.find(query);
		if (items_to_update.length === 0) throw "Item not found";
		item = items_to_update[0];

		if (wait_time && update.cents != 0 && update.sku !== KEY_SKU) {
			// dont update any items if any of them were updated within the wait_time
			const not_update_item = items_to_update.find(item => item.last_price_update > now - wait_time);
			if (not_update_item) throw "Item was updated too recently";
		}

		for (let item of items_to_update) {
			if (item.pending) item.pending.previous_cents = update.cents;
			else item.cents = update.cents;

			if (update.cents != 0) item.last_price_update = now;
		}
		await Promise.all(items_to_update.map(item => item.save()));

		updated = items_to_update.map(item => item.item.id!);
		sendPriceUpdates({
			sku: update.sku,
			cents: update.cents,
			items: items_to_update.map(item => item.toObject().item)
		});
	} else {
		const query: QueryFilter<ItemDocument> = {
			steam_id,
			"item.id": update.item_id,
			pending: null
		};
		const item_to_update = await MongoItem.findOne(query);
		if (!item_to_update) throw "Item not found";
		if (wait_time && update.cents != 0 && item_to_update.sku !== KEY_SKU && item_to_update.last_price_update > now - wait_time) throw "Item was updated too recently";
		item = item_to_update;

		item_to_update.cents = update.cents;
		item_to_update.pricing_group = -1;
		if (update.cents != 0) item_to_update.last_price_update = now;
		await item_to_update.save();

		updated = [item_to_update.item.id!];
		sendPriceUpdates({
			sku: item_to_update.sku,
			cents: update.cents,
			items: [item_to_update.toObject().item]
		});
	}

	await OverviewItem.regetLowestPrice(item.sku, item.item, update.cents).catch();

	return {
		updated,
		failed: [] // filled in batch update
	};
}

/**
 * Update the price of items.
 * Expects an array of objects with either item_id or sku and cents. Max length of 200.
 * @returns The ids of items that were updated and the updates that failed to apply with error reasons.
 */
export async function updatePrices(updates: PriceUpdates, steam_id: string, wait_time?: number): Promise<PriceUpdateResponse> {
	validate(PriceUpdatesSchema, updates);

	const result: PriceUpdateResponse = {
		updated: [],
		failed: []
	};

	const successful_updates: PriceUpdate[] = [];
	const update_fail_reasons: string[] = [];
	await Promise.all(
		updates.map(async update => {
			try {
				const update_result = await updatePrice(update, steam_id, wait_time);
				result.updated = result.updated.concat(update_result.updated);
				successful_updates.push(update);
			} catch (err) {
				result.failed.push({ ...update, error: typeof err == "string" ? err : "Unknown error" });
				update_fail_reasons.push(String(err)); // log the real error instead of the generic "Unknown error"
			}
		})
	);

	if (result.updated.length > 0) logUpdates(steam_id, "update_prices_success", successful_updates, result.updated.join(","));
	if (result.failed.length > 0) logUpdates(steam_id, "update_prices_failed", result.failed, update_fail_reasons.join(","));

	return result;
}
function logUpdates(steam_id: string, type: string, updates: PriceUpdate[] | FailedPriceUpdate[], extra_info: string) {
	const log_updates = [];
	for (const update of updates) {
		if ("sku" in update) log_updates.push(update.sku + (update.pricing_group ? `-${update.pricing_group}` : "") + " -> " + update.cents);
		else log_updates.push(update.item_id + " -> " + update.cents);
	}

	Logs.log(steam_id, type, log_updates.join(", ") + " --- " + extra_info, ELogLevel.VERBOSE);
}
