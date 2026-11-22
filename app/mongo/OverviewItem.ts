import Item, { ItemTraits, ItemType, global_info } from "@/item/server/Item";
import { getSlot } from "@/item/server/lib";
import { getItemDescription } from "@/lib/server/llm";
import { INewItem, ItemDisplay } from "@/types";
import { AllFilters, AllFiltersQuery } from "@/types/listings";
import { ClientSession, Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import { MAX_PRICE_VALUE } from "@/api/config";
import MongoItem from "./MongoItem";
import { makeMergedImageIfNeeded } from "@/lib/server/images";
import "."; // ensure db connection is made
import { getItemEstimate } from "@/lib/server/external";
import Logs from "./Logs";
import ELogLevel from "@/types/enums/ELogLevel";

export interface IOverviewItem {
	full_name: string;
	sku: string;
	lowest_price: number;
	item: ItemTraits;
	img: string;
	classes?: string[];
	slot?: string;
	description?: string;
	generated_description?: string;
	estimate?: number; // estimated value in cents
	estimate_updated_at?: number; // timestamp of when the estimate was last updated. Can be set even if estimate is undefined when request succeeded but no estimate was found
	discount?: number;
	r: number; // random number for homepage sorting
	last_price_update: number;
}

export interface OverviewItemDocument extends IOverviewItem, Document {
	toItemDisplay(): ItemDisplay;
}
interface OverviewItemModel extends Model<OverviewItemDocument> {
	getOverviewItems(skus: string[]): Promise<OverviewItemDocument[]>;
	getOrMakeOverviewItem(sku: string): Promise<OverviewItemDocument | null>;
	getOrMakeOverviewItemByName(sku: string): Promise<OverviewItemDocument | undefined>;
	getLowestPrice(sku: string, ignore_cache?: boolean): Promise<number>;
	getLowestPrices(skus: string[]): Promise<Map<string, number>>;
	getDeals(min_discount: number, limit: number): Promise<IOverviewItem[]>;
	setOverviewItems(items: INewItem[]): Promise<void>;
	makeOverviewItemFromSKU(sku: string): Promise<OverviewItemDocument | null>;
	regetLowestPrice(sku: string, updated_item?: ItemTraits, new_price?: number, session?: ClientSession): Promise<void>;
	search(query: string, limit: number): Promise<IOverviewItem[]>;
	searchAllItems(filters: AllFilters): Promise<[IOverviewItem[], number]>;
}

const OverviewItemSchema: Schema<OverviewItemDocument> = new Schema(
	{
		full_name: {
			type: String,
			required: true
		},
		sku: {
			type: String,
			required: true,
			index: true,
			unique: true
		},
		lowest_price: {
			type: Number,
			default: 0,
			index: true
		},
		item: {
			type: Object,
			required: true
		},
		img: {
			type: String,
			required: true
		},
		classes: {
			type: [String],
			index: true
		},
		slot: {
			type: String,
			index: true
		},
		description: String,
		generated_description: String,
		estimate: Number,
		estimate_updated_at: Number,
		discount: Number,
		r: {
			type: Number,
			default: () => Math.floor(Math.random() * 1000000)
		},
		last_price_update: {
			type: Number,
			index: true,
			default: Date.now
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);
OverviewItemSchema.index({ full_name: "text" });

OverviewItemSchema.methods.toItemDisplay = function () {
	return toItemDisplay(this as OverviewItemDocument);
};
export function toItemDisplay(item: IOverviewItem): ItemDisplay {
	return {
		name: item.full_name,
		cents: item.lowest_price,
		img: item.img,
		item: item.item,
		discount: item.discount
	};
}

OverviewItemSchema.statics.getOverviewItems = function (skus: string[]) {
	return OverviewItem.find({ sku: { $in: skus } });
};
OverviewItemSchema.statics.getOrMakeOverviewItem = async function (sku: string) {
	let overview_item: OverviewItemDocument | null = await OverviewItem.findOne({ sku });
	if (!overview_item) overview_item = await OverviewItem.makeOverviewItemFromSKU(sku);

	return overview_item;
};
OverviewItemSchema.statics.getOrMakeOverviewItemByName = async function (name: string) {
	let overview_item: OverviewItemDocument | null = await OverviewItem.findOne({ full_name: name });
	if (!overview_item) {
		const item = Item.fromName(name);
		if (!item) return;
		const sku = item.toSKU();
		if (!sku) return;

		overview_item = await OverviewItem.getOrMakeOverviewItem(sku);
	}

	return overview_item;
};

OverviewItemSchema.statics.getLowestPrice = async function (sku: string) {
	const item = await OverviewItem.findOne({ sku, pending: null }, { lowest_price: 1 });
	return item?.lowest_price || 0;
};
OverviewItemSchema.statics.getLowestPrices = async function (skus: string[]) {
	const price_map = new Map<string, number>();
	const not_found_skus: string[] = [];

	if (not_found_skus.length == 0) return price_map;

	const items = await OverviewItem.find({ sku: { $in: skus }, pending: null });
	for (const item of items) {
		price_map.set(item.sku, item.lowest_price);
	}

	return price_map;
};
OverviewItemSchema.statics.getDeals = async function (min_discount: number, limit: number) {
	return await OverviewItem.aggregate([{ $match: { lowest_price: { $ne: 0 }, discount: { $gte: min_discount } } }, { $sample: { size: limit } }]);
};

/**
 * Adds items to the db of known items if they dont exist.
 */
OverviewItemSchema.statics.setOverviewItems = async function (items: INewItem[]) {
	const unduplicated_items: INewItem[] = [];
	for (const item of items) {
		if (!unduplicated_items.find(i => i.sku == item.sku)) unduplicated_items.push(item);
	}

	const existing_items = await OverviewItem.getOverviewItems(unduplicated_items.map(item => item.sku));

	const new_items = [];
	for (let item of unduplicated_items) {
		const known_item = existing_items.find(i => i.sku == item.sku);

		if (!known_item) {
			new_items.push(item);
			continue;
		} else if (known_item.img?.includes("-S-") && item.item.img && !item.item.img.includes("-S-")) {
			// old image has paint splotch and new one doesnt, replace with new one
			const new_img = await makeMergedImageIfNeeded(item.item, item.item.img);
			known_item.img = new_img || item.item.img;
			known_item.save().catch(() => {});
		}
	}
	if (new_items.length == 0) return;

	await Item.startInitIfNotStarted();

	const new_overview_items = await Promise.all(
		new_items.map(async item => {
			const schema_item = global_info.schema!.getItemByDefindex(item.item.def_index!);
			const [[estimate_success, estimate], new_img] = await Promise.all([
				getItemEstimate(item.sku, item.item),
				makeMergedImageIfNeeded(item.item, item.item.img || "")
			]);
			const img = new_img || item.item.img!;
			const generated_description = await getItemDescription(item.full_name, item.item, img, schema_item?.used_by_classes);

			return {
				insertOne: {
					document: new OverviewItem({
						full_name: item.full_name,
						sku: item.sku,
						item: item.item,
						img,
						classes: schema_item?.used_by_classes,
						slot: getSlot(item.item.def_index!),
						description: schema_item?.item_description,
						generated_description,
						estimate,
						estimate_updated_at: estimate_success ? Date.now() : undefined // assign even if estimate is undefined
					})
				}
			};
		})
	);

	await OverviewItem.bulkWrite(new_overview_items);
};
OverviewItemSchema.statics.makeOverviewItemFromSKU = async function (sku: string): Promise<OverviewItemDocument | undefined> {
	const item = Item.fromSKU(sku);
	if (!item) return;

	await Item.startInitIfNotStarted();

	const full_name = item.toString(false);
	const schema_item = global_info.schema!.getItemByDefindex(item.def_index!);

	const [[estimate_success, estimate], new_img] = await Promise.all([getItemEstimate(sku, item), makeMergedImageIfNeeded(item, item.img || "")]);
	const img = new_img || item.img!;
	const generated_description = await getItemDescription(full_name, item, img, schema_item?.used_by_classes);

	Logs.log("system", "makeOverviewItemFromSKU", `${full_name} (${sku})${estimate ? ` - estimate: ${estimate}` : ""}`, ELogLevel.VERBOSE);

	const overview_item = new OverviewItem({
		full_name,
		sku: sku,
		item: item.toJSON(),
		img: new_img || item.img,
		classes: schema_item?.used_by_classes,
		slot: getSlot(item.def_index),
		description: schema_item?.item_description,
		generated_description,
		estimate,
		estimate_updated_at: estimate_success ? Date.now() : undefined
	});
	return await overview_item.save();
};
OverviewItemSchema.statics.regetLowestPrice = async function (sku: string, updated_item?: ItemTraits, new_price?: number, session?: ClientSession) {
	const overview_item = await OverviewItem.findOne({ sku }, null, { session });
	if (!overview_item) {
		await OverviewItem.makeOverviewItemFromSKU(sku);
		return;
	}

	if (!overview_item.estimate_updated_at || Date.now() - overview_item.estimate_updated_at > 1000 * 60 * 60 * 24 * 90) {
		// update estimate if it's older than 90 days
		const [estimate_success, estimate] = await getItemEstimate(sku, overview_item.item);
		if (estimate_success) {
			overview_item.estimate = estimate;
			overview_item.estimate_updated_at = Date.now();
		}
	}

	// if new price is lower than current lowest price, update it to that
	if (new_price && (overview_item.lowest_price == 0 || new_price < overview_item.lowest_price)) {
		overview_item.lowest_price = new_price;
		overview_item.discount = calculateDiscount(new_price, overview_item.estimate);
		overview_item.item = updated_item!;
		overview_item.last_price_update = Date.now();
		await overview_item.save();
		return;
	}

	// otherwise look up the lowest price
	const item = await MongoItem.getCheapestItemBySKU(sku, undefined, session);
	const lowest_price = item?.cents || 0;

	if (overview_item.lowest_price != lowest_price || overview_item.item.id != item?.item.id) {
		overview_item.lowest_price = lowest_price;
		overview_item.discount = calculateDiscount(lowest_price, overview_item.estimate);
		if (item) overview_item.item = item?.item;
		overview_item.last_price_update = Date.now();
		await overview_item.save();
	}
};
/**
 * Calculates the discount percentage between the lowest price and the estimate.
 * @param lowest_price
 * @param estimate
 * @returns
 */
export function calculateDiscount(lowest_price: number | undefined, estimate: number | undefined) {
	if (!estimate || !lowest_price) return;
	if (lowest_price > estimate) return 0; // estimate is higher than lowest price (no discount)

	return Math.round((1 - lowest_price / estimate) * 100);
}
OverviewItemSchema.statics.search = async function (query: string, limit: number) {
	if (!query) return [];
	// TODO synonyms for ks, unus

	let items: OverviewItemDocument[];
	if (process.env.NODE_ENV == "production") {
		// use atlas search in production
		items = await OverviewItem.aggregate([
			{
				$search: {
					index: "default",
					autocomplete: {
						query,
						path: "full_name"
					},
					returnStoredSource: true
				}
			},
			{ $limit: limit },
			{ $lookup: { from: "overviewitems", localField: "_id", foreignField: "_id", as: "item" } },
			{ $unwind: "$item" },
			{ $replaceRoot: { newRoot: "$item" } }
		]);
	} else {
		// use text index in dev
		items = await OverviewItem.find({ $text: { $search: query } })
			.sort({ score: { $meta: "textScore" } })
			.limit(limit);
	}

	return items.map(item => {
		return {
			full_name: item.full_name,
			sku: item.sku,
			lowest_price: item.lowest_price,
			item: item.item,
			img: item.img
		} as OverviewItemType;
	});
};
OverviewItemSchema.statics.searchAllItems = async function (filters: AllFiltersQuery) {
	const query: QueryFilter<OverviewItemDocument> = {
		lowest_price: {
			$gte: filters.min_price ? Math.max(filters.min_price, 1) : 1,
			$lte: filters.max_price && filters.max_price < MAX_PRICE_VALUE ? filters.max_price : MAX_PRICE_VALUE
		}
	};

	let use_atlas_search = false;
	if (filters.filter_text) {
		if (process.env.NODE_ENV == "production") {
			// use atlas search in production (below)
			use_atlas_search = true;
		} else {
			// use text index in dev
			query.$text = { $search: filters.filter_text };
		}
	}

	if (filters.filtered_types.length > 0) query["item.type"] = { $in: filters.filtered_types as ItemType[] };
	if (filters.filtered_qualities.length > 0) {
		query["item.quality"] = { $in: filters.filtered_qualities };
		// @ts-ignore
		if (filters.filtered_qualities.includes(6)) query["item.quality"].$in.push(null);
	}
	if (filters.filtered_australium !== undefined) {
		if (!filters.filtered_australium) query["item.australium"] = { $exists: false };
		else query["item.australium"] = true;
	}
	if (filters.filtered_killstreaks.length > 0) {
		query["item.killstreak"] = { $in: filters.filtered_killstreaks };
		// @ts-ignore
		if (filters.filtered_killstreaks.includes(0)) query["item.killstreak"].$in.push(null);
	}
	if (filters.filtered_effects.length > 0) query["item.unusual"] = { $in: filters.filtered_effects };
	if (filters.filtered_craftable !== undefined) {
		if (filters.filtered_craftable) query["item.craftable"] = { $exists: false };
		else query["item.craftable"] = filters.filtered_craftable;
	}
	if (filters.filtered_festivized !== undefined) {
		if (!filters.filtered_festivized) query["item.festivized"] = { $exists: false };
		else query["item.festivized"] = true;
	}
	if (filters.filtered_textures.length > 0) query["item.texture"] = { $in: filters.filtered_textures };
	if (filters.filtered_wears.length > 0) query["item.wear"] = { $in: filters.filtered_wears };
	if (filters.filtered_grades && filters.filtered_grades.length > 0) query["item.grade"] = { $in: filters.filtered_grades };
	if (filters.filtered_spells.length > 0) query["item.spells"] = { $in: filters.filtered_spells };
	if (filters.filtered_sheens.length > 0) query["item.sheen"] = { $in: filters.filtered_sheens };
	if (filters.filtered_killstreakers.length > 0) query["item.killstreaker"] = { $in: filters.filtered_killstreakers };
	if (filters.filtered_paints.length > 0) query["item.paint"] = { $in: filters.filtered_paints };
	if (filters.filtered_strange_parts.length > 0) query["item.strange_parts"] = { $in: filters.filtered_strange_parts };
	if (filters.filtered_min_remaining_uses !== undefined) query["item.remaining_uses"] = { $gte: filters.filtered_min_remaining_uses };
	if (filters.filtered_level !== undefined) query["item.level"] = filters.filtered_level;
	if (filters.filtered_classes && filters.filtered_classes.length > 0) {
		if (filters.filtered_classes.includes("All")) {
			query.$or = [{ classes: { $exists: false } }, { classes: { $size: 0 } }];

			const filtered_classes = filters.filtered_classes.filter(c => c != "All");
			if (filtered_classes.length > 0) query.$or.push({ classes: { $in: filters.filtered_classes } });
		} else {
			query.classes = { $in: filters.filtered_classes };
		}
	}

	const sort: Record<string, 1 | -1 | { $meta: "textScore" }> = {};
	if (filters.filter_text && !use_atlas_search) sort.score = { $meta: "textScore" };
	if (filters.sort == "relevant" && !filters.filter_text) {
		sort.r = 1; // default sort on empty query
	} else if (filters.sort == "new") sort.last_price_update = -1;
	else if (filters.sort == "price_ascending") sort.lowest_price = 1;
	else if (filters.sort == "price_descending") sort.lowest_price = -1;

	const stages: PipelineStage[] = [
		{ $match: query },
		{ $group: { _id: null, total: { $sum: 1 }, data: { $push: "$$ROOT" } } },
		{ $project: { total: 1, data: { $slice: ["$data", (filters.limit || 50) * filters.page, filters.limit] } } }
	];

	if (Object.keys(sort).length) stages.splice(1, 0, { $sort: sort });
	if (use_atlas_search) {
		stages.unshift({
			$search: {
				index: "default",
				autocomplete: {
					query: filters.filter_text,
					path: "full_name"
				}
			}
		});
	}

	const result = await OverviewItem.aggregate(stages);

	if (result.length == 0) return [[], 0];
	return [result[0].data, result[0].total];
};

let OverviewItem: OverviewItemModel;
try {
	OverviewItem = model("OverviewItem") as unknown as OverviewItemModel;
} catch {
	OverviewItem = model<OverviewItemDocument, OverviewItemModel>("OverviewItem", OverviewItemSchema);
}
export default OverviewItem;
export type OverviewItemType = InferSchemaType<typeof OverviewItemSchema>;
