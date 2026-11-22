import { MISSING_ITEMS_STEAM_ID } from "@/api/config";
import { ItemTraits } from "@/item/server/Item";
import { SHELF_EXPANDER_COST } from "@/lib/shared/config";
import bots from "@/resources/bots";
import { BaseItem, BotItemCount, BuyGenericItem, BuySpecificItem, INewItem, IPendingSale, ItemCountByPrice, ItemSearch, ItemSearchResponseItem } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { randomUUID } from "crypto";
import { ClientSession, Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import "."; // ensure db connection is made
import Logs from "./Logs";
import LostItem from "./LostItem";
import OverviewItem from "./OverviewItem";

const KEY_SKU = "5021;6";

export type PendingTypes = "sale" | "withdrawal" | "review" | string;
export interface IItem {
	full_name: string;
	steam_id: string;
	bot_id: number;
	sku: string;
	item: ItemTraits;
	cents: number;
	last_price_update: number;
	pricing_group: number; // grouped items are prices together (-1 is no group, price by id)
	pending?: {
		type: PendingTypes;
		previous_cents: number;
	};
}
export interface ItemDocument extends IItem, Document {
	toJSON(): BaseItem;
}
interface ItemModel extends Model<ItemDocument> {
	getItemsBySteamID(steam_id: string, skip_unpriced: boolean): Promise<ItemDocument[]>;
	getCheapestItemBySKU(sku: string, exclude_steam_id?: string, session?: ClientSession): Promise<ItemDocument | null>;
	/**
	 * Gets the corresponding items. Will return the found items, and the items that were not found.
	 */
	getSpecificItems(items?: BuySpecificItem[], exclude_steam_id?: string, min_time_since_last_update?: number): Promise<[IItem[], BuySpecificItem[]]>;
	/**
	 * Gets the corresponding items. Will return the found items, and the items that were not found.
	 */
	getGenericItems(
		items?: BuyGenericItem[],
		exclude_steam_id?: string,
		exclude_item_ids?: string[],
		min_time_since_last_update?: number
	): Promise<[IItem[], BuyGenericItem[]]>;
	/**
	 * Pages items by SKU, sorted by cents (ascending).
	 */
	pageItemsBySKU(sku: string, limit: number, page?: number): Promise<IItem[]>;
	searchItems(search: ItemSearch, limit: number): Promise<ItemSearchResponseItem[]>;
	pageUserUniqueItems(steam_id: string, page: number, limit: number, skip_unpriced: boolean, get_all_traits: boolean): Promise<IItemWithCount[]>;
	pageUserUniqueItemsOpt(steam_id: string, last_group: string | undefined, limit: number, skip_unpriced: boolean, get_all_traits: boolean): Promise<IItemWithCount[]>;
	/**
	 * Gets the amount of items with this sku as well as the amount of items with this sku by cents.
	 * @returns [priceCounts, totalCount]
	 */
	getItemCountsByPriceSKU(sku: string): Promise<[ItemCountByPrice[], number]>;
	getUserItemCountsByPriceSKU(steam_id: string, sku: string): Promise<[ItemCountByPrice[], number]>;
	getBotItemCount(): Promise<BotItemCount[]>;
	determinePriceGroup(steam_id: string, sku: string, new_group?: boolean): Promise<number>;
	addNewItems(items: INewItem[]): Promise<void>;
	deleteItems(ids: string[], bot_id?: number): Promise<number>;
	setPending(ids: string[], skus: string[], pending: PendingTypes, session?: ClientSession): Promise<void>;
	unsetPending(ids: string[], skus?: string[], set_to_0?: Boolean, session?: ClientSession): Promise<void>;
	unsetPending(sale: IPendingSale): Promise<void>;
}

const itemSchema: Schema<ItemDocument> = new Schema(
	{
		full_name: {
			type: String,
			required: true
		},
		steam_id: {
			type: String,
			required: true,
			index: true
		},
		bot_id: {
			type: Number,
			required: true,
			index: true
		},
		sku: {
			type: String,
			required: true,
			index: true
		},
		item: {
			type: new Schema(
				{
					id: {
						type: String,
						required: true,
						index: true,
						unique: true
					}
				},
				{
					_id: false,
					strict: false,
					timestamps: false,
					versionKey: false
				}
			),
			required: true
		},
		cents: {
			type: Number,
			default: 0,
			index: true
		},
		last_price_update: {
			type: Number,
			default: 0
		},
		pricing_group: {
			type: Number,
			default: -1
		},
		pending: {
			type: new Schema(
				{
					type: { type: String, required: true },
					previous_cents: { type: Number, required: true }
				},
				{ _id: false }
			)
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

itemSchema.methods.toJSON = function () {
	return {
		full_name: this.full_name,
		sku: this.sku,
		item: this.item,
		cents: this.cents
	} as BaseItem;
};

itemSchema.statics.getItemsBySteamID = function (steam_id: string, skip_unpriced: boolean) {
	if (skip_unpriced) return MongoItem.find({ steam_id, cents: { $ne: 0 }, pending: null }).lean();
	else return MongoItem.find({ steam_id }).lean();
};
itemSchema.statics.getCheapestItemBySKU = async function (sku: string, exclude_steam_id?: string, session?: ClientSession) {
	const query: QueryFilter<ItemDocument> = {
		sku,
		cents: {
			$ne: 0
		},
		pending: null
	};
	if (exclude_steam_id) query.steam_id = { $ne: exclude_steam_id };

	return await MongoItem.findOne(query, null, { sort: { cents: 1 }, session }).lean();
};
itemSchema.statics.getSpecificItems = async function (
	items?: BuySpecificItem[],
	exclude_steam_id?: string,
	min_time_since_last_update?: number
): Promise<[IItem[], BuySpecificItem[]]> {
	if (!items || items.length === 0) return [[], []];

	const query: QueryFilter<ItemDocument> = {
		"item.id": {
			$in: items.map(item => item.id)
		},
		cents: {
			$ne: 0
		},
		pending: null
	};
	if (exclude_steam_id) query.steam_id = { $ne: exclude_steam_id };
	if (min_time_since_last_update) {
		query.$or = [{ sku: KEY_SKU }, { last_price_update: { $lte: Date.now() - min_time_since_last_update } }];
	}

	const mongo_items: ItemDocument[] = await MongoItem.find(query);

	const found_items: IItem[] = [];
	const missing_items: BuySpecificItem[] = [];
	for (const item of items) {
		const mongo_item = mongo_items.find(mongo_item => mongo_item.item.id === item.id);
		if (mongo_item && mongo_item.cents <= item.expected_price) found_items.push(mongo_item.toObject());
		else missing_items.push(item);
	}

	return [found_items, missing_items];
};
itemSchema.statics.getGenericItems = async function (
	items?: BuyGenericItem[],
	exclude_steam_id?: string,
	exclude_item_ids?: string[],
	min_time_since_last_update?: number
): Promise<[IItem[], BuyGenericItem[]]> {
	if (!items || items.length === 0) return [[], []];

	// group by same sku
	const grouped_items: { [key: string]: BuyGenericItem[] } = {};
	for (const item of items) {
		if (!grouped_items[item.sku]) grouped_items[item.sku] = [];
		grouped_items[item.sku].push(item);
	}

	// make internal items (ctrade_...)
	const internal_grouped_items = Object.keys(grouped_items).filter(sku => sku.startsWith("ctrade_"));
	let internal_items: IItem[] = [];
	for (let internal_item_sku of internal_grouped_items) {
		if (internal_item_sku == "ctrade_shelf_expander") {
			const internal_item = grouped_items[internal_item_sku];
			const new_internal_items = Array(internal_item[0].amount).fill(makeShelfExpander());
			internal_items = internal_items.concat(new_internal_items);
		} else throw new Error("Unknown internal item " + internal_item_sku);
		delete grouped_items[internal_item_sku];
	}

	// get items from db
	const grouped_item_keys = Object.keys(grouped_items);
	const missing_items: BuyGenericItem[] = [];
	const mongo_items = await Promise.all(
		grouped_item_keys.map(async sku => {
			const items = grouped_items[sku];
			if (items.length == 1) {
				const item = items[0];
				const query: QueryFilter<ItemDocument> = {
					sku,
					cents: {
						$lte: item.max_price,
						$ne: 0
					},
					pending: null
				};
				if (exclude_steam_id) query.steam_id = { $ne: exclude_steam_id };
				if (exclude_item_ids?.length) query["item.id"] = { $nin: exclude_item_ids };
				if (min_time_since_last_update && sku !== KEY_SKU) query.last_price_update = { $lte: Date.now() - min_time_since_last_update };
				const found_items = (await MongoItem.find(query, null, { sort: { cents: 1, last_price_update: 1 } }).lean()) as IItem[];

				const selected_items = pickItems(item, found_items);

				if (selected_items.length < item.amount) {
					missing_items.push({
						...item,
						amount: item.amount - selected_items.length
					});
				}

				return selected_items;
			} else {
				// multiple of the same item, so find all first then filter
				const sorted_items = items.sort((a, b) => a.max_price - b.max_price);
				const max_price = sorted_items[sorted_items.length - 1].max_price;

				const query: QueryFilter<ItemDocument> = {
					sku,
					cents: {
						$lte: max_price,
						$ne: 0
					},
					pending: null
				};
				if (exclude_steam_id) query.steam_id = { $ne: exclude_steam_id };
				if (exclude_item_ids?.length) query["item.id"] = { $nin: exclude_item_ids };
				if (min_time_since_last_update && sku !== KEY_SKU) query.last_price_update = { $lte: Date.now() - min_time_since_last_update };
				const new_items = (await MongoItem.find(query, null, { sort: { cents: 1, last_price_update: 1 } }).lean()) as IItem[];

				let filtered_items: IItem[] = [];
				for (const item of sorted_items) {
					const selected_items = pickItems(item, new_items);

					filtered_items = filtered_items.concat(selected_items);

					if (selected_items.length < item.amount) {
						missing_items.push({
							...item,
							amount: item.amount - selected_items.length
						});
					}
				}

				return filtered_items;
			}
		})
	);

	return [mongo_items.flat().concat(internal_items), missing_items];

	function pickItems(item: BuyGenericItem, found_items: IItem[]) {
		// find items that are below the max price
		const below_price_items = found_items.filter(new_item => new_item.cents <= item.max_price);

		// select oldest item first + items in same bot as oldest item
		let all_selected_items: IItem[] = [];

		while (all_selected_items.length < item.amount && below_price_items.length) {
			const oldest_item = below_price_items.splice(0, 1)[0];
			const selected_items = [oldest_item];
			for (let i = 0; i < below_price_items.length; i++) {
				if (all_selected_items.length + selected_items.length >= item.amount) break;

				const found_item = below_price_items[i];
				if (found_item.bot_id === oldest_item.bot_id) {
					selected_items.push(found_item);
					below_price_items.splice(i, 1);
					i--;
				}
			}

			all_selected_items = all_selected_items.concat(selected_items);
		}

		// remove from found items to prevent duplicates
		for (const selected_item of all_selected_items) {
			const index = found_items.findIndex(item => item.item.id === selected_item.item.id);
			if (index !== -1) found_items.splice(index, 1);
		}

		return all_selected_items;
	}
};
itemSchema.statics.pageItemsBySKU = async function (sku: string, limit: number, page = 0): Promise<IItem[]> {
	return (await MongoItem.find(
		{
			sku,
			cents: {
				$ne: 0
			},
			pending: null
		},
		null,
		{
			sort: { cents: 1 },
			skip: page * limit,
			limit
		}
	).lean()) as IItem[];
};
itemSchema.statics.searchItems = async function (search: ItemSearch, limit: number): Promise<ItemSearchResponseItem[]> {
	const query: QueryFilter<ItemDocument> = {
		sku: search.sku,
		cents: {
			$ne: 0
		},
		pending: null,
		$or: []
	};

	if (search.killstreak_sheen && search.killstreak_sheen.length > 0) query.$or!.push({ "item.killstreak_sheen": { $in: search.killstreak_sheen } });
	if (search.killstreaker && search.killstreaker.length > 0) query.$or!.push({ "item.killstreaker": { $in: search.killstreaker } });
	if (search.paint && search.paint.length > 0) query.$or!.push({ "item.paint": { $in: search.paint } });
	if (search.spells && search.spells.length > 0) query.$or!.push({ "item.spells": { $in: search.spells } });
	if (search.strange_parts && search.strange_parts.length > 0) query.$or!.push({ "item.strange_parts": { $in: search.strange_parts } });
	if (search.min_remaining_uses && search.min_remaining_uses > 1) query.$or!.push({ "item.remaining_uses": { $gte: search.min_remaining_uses } });
	if (search.level) query.$or!.push({ "item.level": search.level });

	if (query.$or!.length === 0) delete query.$or;
	else if (query.$or!.length === 1) {
		const or = query.$or![0];
		query[Object.keys(or)[0]] = or[Object.keys(or)[0]];
		delete query.$or;
	}

	const items = await MongoItem.aggregate([
		{
			$match: query
		},
		{ $sort: { cents: 1 } },
		{ $skip: (search.page || 0) * limit },
		{ $limit: limit },
		{
			$lookup: {
				from: "users",
				localField: "steam_id",
				foreignField: "steam_id",
				as: "user"
			}
		},
		{ $unwind: "$user" },
		{
			$project: {
				_id: 0,
				steam_id: 1,
				item: 1,
				cents: 1,
				bot_id: 1,
				user: {
					username: 1,
					display_name: 1,
					hide_display_name: 1,
					avatar_small: 1
				}
			}
		}
	]);

	return items.map(item => ({
		steam_id: item.user?.hide_display_name ? undefined : item.steam_id,
		item: item.item,
		cents: item.cents,
		bot_steam_id: bots.get(item.bot_id)?.steam_id,
		username: item.user?.hide_display_name ? undefined : item.user?.display_name || item.user?.username
	}));
};

type IItemWithCount = IItem & { count: number; all_traits?: ItemTraits[]; _id?: any };
itemSchema.statics.pageUserUniqueItems = async function (
	steam_id: string,
	page: number,
	limit: number,
	skip_unpriced: boolean,
	get_all_traits: boolean
): Promise<IItemWithCount[]> {
	const pipeline: PipelineStage[] = [
		{
			$match: {
				steam_id
			}
		},
		{ $project: { full_name: 1, sku: 1, item: 1, cents: 1, pricing_group: 1, last_price_update: 1, pending: 1 } },
		{
			$group: {
				_id: {
					$cond: [
						{ $ifNull: ["$pending", false] },
						{ $concat: ["$sku", "|", "$pending.type"] }, // dont lump pending items in with the others
						{ $cond: [{ $eq: ["$pricing_group", -1] }, "$item.id", { $concat: ["$sku", "|", { $toString: "$pricing_group" }] }] }
					]
				},
				cheapestItem: { $min: "$cents" },
				full_name: { $first: "$full_name" },
				sku: { $first: "$sku" },
				item: { $first: "$item" },
				cents: { $first: "$cents" },
				pricing_group: { $first: "$pricing_group" },
				last_price_update: { $first: "$last_price_update" },
				pending: { $first: "$pending" },
				count: { $sum: 1 }
			}
		},
		{
			$addFields: {
				_unpriced_sort: { $cond: [{ $eq: ["$cents", 0] }, 0, 1] }
			}
		},
		{ $sort: { _unpriced_sort: 1, sku: 1 } },
		{ $skip: page * limit },
		{ $limit: limit },
		{ $project: { _unpriced_sort: 0 } }
	];

	// @ts-ignore
	if (skip_unpriced) pipeline[0].$match.cents = { $ne: 0 };
	// @ts-ignore
	if (get_all_traits) pipeline[2].$group.all_traits = { $push: "$item" };

	return await MongoItem.aggregate(pipeline, { allowDiskUse: true });
};
itemSchema.statics.pageUserUniqueItemsOpt = async function (
	steam_id: string,
	last_group: string | undefined,
	limit: number,
	skip_unpriced: boolean,
	get_all_traits: boolean
): Promise<IItemWithCount[]> {
	const pipeline: PipelineStage[] = [
		{
			$match: {
				steam_id
			}
		},
		{ $project: { full_name: 1, sku: 1, item: 1, cents: 1, pricing_group: 1, last_price_update: 1, pending: 1 } },
		{
			$group: {
				_id: {
					$cond: [
						{ $ifNull: ["$pending", false] },
						{ $concat: ["$sku", "|", "$pending.type"] }, // dont lump pending items in with the others
						{ $cond: [{ $eq: ["$pricing_group", -1] }, "$item.id", { $concat: ["$sku", "|", { $toString: "$pricing_group" }] }] }
					]
				},
				cheapestItem: { $min: "$cents" },
				full_name: { $first: "$full_name" },
				sku: { $first: "$sku" },
				item: { $first: "$item" },
				cents: { $first: "$cents" },
				pricing_group: { $first: "$pricing_group" },
				last_price_update: { $first: "$last_price_update" },
				pending: { $first: "$pending" },
				count: { $sum: 1 }
			}
		},
		{ $sort: { _id: 1 } },
		{ $limit: limit }
	];

	// @ts-ignore
	if (skip_unpriced) pipeline[0].$match.cents = { $ne: 0 };
	// @ts-ignore
	if (get_all_traits) pipeline[2].$group.all_traits = { $push: "$item" };
	if (last_group) pipeline.splice(3, 0, { $match: { _id: { $gt: last_group } } });

	return await MongoItem.aggregate(pipeline, { allowDiskUse: true });
};
itemSchema.statics.getItemCountsByPriceSKU = async function (sku: string): Promise<[ItemCountByPrice[], number]> {
	const result = await MongoItem.aggregate([
		{
			$match: {
				sku,
				cents: {
					$ne: 0
				},
				pending: null
			}
		},
		{
			$group: {
				_id: "$cents",
				count: { $sum: 1 }
			}
		},
		{ $sort: { _id: 1 } }
	]);

	const priceCounts: ItemCountByPrice[] = [];
	let totalCount = 0;
	for (const item of result) {
		priceCounts.push({
			cents: item._id,
			count: item.count
		});
		totalCount += item.count;
	}

	return [priceCounts, totalCount];
};
itemSchema.statics.getUserItemCountsByPriceSKU = async function (steam_id: string, sku: string): Promise<[ItemCountByPrice[], number]> {
	const result = await MongoItem.aggregate([
		{
			$match: {
				steam_id,
				sku,
				cents: {
					$ne: 0
				},
				pending: null
			}
		},
		{
			$group: {
				_id: "$cents",
				count: { $sum: 1 }
			}
		},
		{ $sort: { _id: 1 } }
	]);

	const priceCounts: ItemCountByPrice[] = [];
	let totalCount = 0;
	for (const item of result) {
		priceCounts.push({
			cents: item._id,
			count: item.count
		});
		totalCount += item.count;
	}

	return [priceCounts, totalCount];
};
itemSchema.statics.getBotItemCount = function (): Promise<BotItemCount[]> {
	return MongoItem.aggregate([
		{
			$group: {
				_id: "$bot_id",
				count: { $sum: 1 }
			}
		},
		{
			$project: {
				_id: 0,
				bot_id: "$_id",
				count: 1
			}
		}
	]);
};
itemSchema.statics.determinePriceGroup = async function (steam_id: string, sku: string, new_group = false): Promise<number> {
	// return price group with cents 0, or new price group if not found or new_group is true
	const result = await MongoItem.aggregate([
		{
			$match: {
				steam_id,
				sku,
				pricing_group: { $ne: -1 },
				pending: null
			}
		},
		{
			$group: {
				_id: "$pricing_group",
				cents: { $first: "$cents" }
			}
		}
	]);

	if (!new_group) {
		// if there is a group with unlisted items, return that group
		const unlisted_group = result.find(item => item.cents === 0);
		if (unlisted_group) return unlisted_group._id;
	}

	// otherwise, return the highest group + 1 (new group)
	return result.reduce((acc, item) => Math.max(acc, item._id), -1) + 1;
};
itemSchema.statics.addNewItems = async function (items: INewItem[]): Promise<void> {
	if (items.length > 0) {
		try {
			await MongoItem.insertMany(items, { ordered: false });
		} catch (error: any) {
			if (error.writeErrors) {
				// just log normal errors
				const update_items: INewItem[] = [];
				for (const writeError of error.writeErrors) {
					if (writeError.err?.code === 11000) {
						update_items.push(items[writeError.index]);
					} else {
						Logs.log("system", "item_insert_error", JSON.stringify(writeError), ELogLevel.ERROR);
					}
				}

				// may encounter duplicate key error, usually caused by item sync entering item into backup item inventory (overwrite this with new info)
				if (update_items.length > 0) {
					const found_items = await MongoItem.find({ "item.id": { $in: update_items.map(item => item.item.id) } });

					const promises = [];
					for (let item of update_items) {
						if (found_items.find(found_item => found_item.item.id === item.item.id)?.steam_id == MISSING_ITEMS_STEAM_ID) {
							promises.push(MongoItem.updateOne({ "item.id": item.item.id }, { $set: item }));
							Logs.log("system", "item_insert_duplicate_update", JSON.stringify(item), ELogLevel.VERBOSE);
						} else {
							Logs.log("system", "item_insert_duplicate_not_found", JSON.stringify(item), ELogLevel.WARN);
						}
					}

					await Promise.all(promises);
				}
			}
		}
	}
};

itemSchema.statics.deleteItems = async function (ids: string[], bot_id?: number): Promise<number> {
	const result = await MongoItem.deleteMany({ "item.id": { $in: ids }, bot_id });

	if (result.deletedCount < ids.length) {
		// missing items may have already been moved to lost items
		const lost_deleted = await LostItem.deleteMany({ "item.id": { $in: ids }, bot_id });
		return result.deletedCount + lost_deleted.deletedCount;
	}

	return result.deletedCount;
};

itemSchema.statics.setPending = async function (ids: string[], skus: string[], pending_type: PendingTypes, session?: ClientSession): Promise<void> {
	await MongoItem.updateMany(
		{ "item.id": { $in: ids } },
		[
			{
				$set: {
					pending: {
						$cond: {
							if: { $ifNull: ["$pending", false] },
							then: {
								type: pending_type,
								previous_cents: "$pending.previous_cents"
							},
							else: {
								type: pending_type,
								previous_cents: "$cents"
							}
						}
					}
				}
			},
			{
				$set: {
					cents: 0
				}
			}
		],
		{ session }
	);

	const undoubled_skus = Array.from(new Set(skus));
	if (undoubled_skus.length > 0) await Promise.all(undoubled_skus.map(sku => OverviewItem.regetLowestPrice(sku, undefined, undefined, session)));
};
itemSchema.statics.unsetPending = async function (ids: string[] | IPendingSale, skus?: string[], set_to_0 = false, session?: ClientSession): Promise<void> {
	if (!Array.isArray(ids)) {
		if (ids.items[0].sku.startsWith("ctrade_")) return;

		// get ids + skus from sale
		const item_ids = ids.items.map(it => it.ids).flat();
		skus = ids.items.map(it => it.sku);
		ids = item_ids;
	}

	await MongoItem.updateMany(
		{ "item.id": { $in: ids }, pending: { $exists: true } },
		[
			{
				$set: {
					cents: set_to_0 ? 0 : "$pending.previous_cents"
				}
			},
			{
				$unset: "pending"
			}
		],
		{ session }
	);

	if (!set_to_0) {
		if (!skus) {
			const items = await MongoItem.find({ "item.id": { $in: ids } }, { sku: 1 });
			skus = items.map(item => item.sku);
		}

		const undoubled_skus = Array.from(new Set(skus));
		await Promise.all(undoubled_skus.map(sku => OverviewItem.regetLowestPrice(sku, undefined, undefined, session)));
	}
};

let MongoItem: ItemModel;
try {
	MongoItem = model("Item") as unknown as ItemModel; //nextjs hot reload might already have created the model
} catch (e) {
	MongoItem = model<ItemDocument, ItemModel>("Item", itemSchema);
}
export default MongoItem;
export type ItemsType = InferSchemaType<typeof itemSchema>;

function makeShelfExpander(): IItem {
	return {
		full_name: "CTrade Shelf Expander (100)",
		steam_id: "system",
		bot_id: Math.floor(Math.random() * bots.size) + 1,
		sku: "ctrade_shelf_expander",
		item: {
			def_index: -1,
			id: randomUUID()
		},
		cents: SHELF_EXPANDER_COST,
		last_price_update: 0,
		pricing_group: -1
	};
}
