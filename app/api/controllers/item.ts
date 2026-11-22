import Item from "@/item/server/Item";
import { getItemSetOf, getSlot } from "@/item/server/lib";
import getCommonLoadoutWeapons, { getCommonLoadoutMiscs, LoadoutItemOptions } from "@/item/server/lib/loadout_items";
import { makeMergedImageIfNeeded } from "@/lib/server/images";
import { getItemDescription } from "@/lib/server/llm";
import MongoItem from "@/mongo/MongoItem";
import OverviewItem, { IOverviewItem, OverviewItemDocument, toItemDisplay } from "@/mongo/OverviewItem";
import Sale from "@/mongo/Sale";
import { LoadoutInfo, StaticItemInfo } from "@/types";
import { QueryFilter } from "mongoose";

export const maxDuration = 60;

/**
 * Get static information about an item, such as total count, price distribution, and daily sales.
 * @param sku
 * @returns
 */
export async function getStaticItemInfo(name: string): Promise<StaticItemInfo> {
	const oitem = await OverviewItem.getOrMakeOverviewItemByName(name);
	if (!oitem) throw "Item not found";

	const sku = oitem.sku;
	const item = oitem.toObject();
	delete item._id;

	const [[counts_by_price, total_count], recently_sold_count, daily_sales, similar_items, loadout_items, generated_description, new_img_url] = await Promise.all([
		item.lowest_price ? MongoItem.getItemCountsByPriceSKU(sku) : [[], 0],
		Sale.getRecentSalesCount(sku),
		Sale.getDailySalesSKU(sku, 30),
		getSimilarItems(item, 14),
		getLoadoutItems(item),
		getOrMakeDescription(),
		makeMergedImageIfNeeded(item.item, item.img)
	]);

	// update lowest price if current record is wrong
	const promises: Promise<any>[] = [];
	const actual_lowest_price = counts_by_price[0]?.cents || 0;
	if (item.lowest_price != actual_lowest_price) promises.push(OverviewItem.updateOne({ sku }, { lowest_price: actual_lowest_price }));

	// update merged unu img if current img isnt merged
	if (new_img_url) {
		item.img = new_img_url;
		promises.push(OverviewItem.updateOne({ sku: item.sku }, { img: new_img_url }));
	}

	if (promises.length) await Promise.all(promises);

	const response: StaticItemInfo = {
		name: item.full_name,
		sku,
		item: item.item,
		description: item.description,
		generated_description,
		total_count,
		counts_by_price,
		recently_sold_count,
		classes: item.classes,
		img: item.img,
		daily_sales,
		similar_items,
		loadout_items: loadout_items && loadout_items.items.length > 1 ? loadout_items : undefined // cant buy less than 2 together
	};

	return response;

	async function getOrMakeDescription(): Promise<string | undefined> {
		if (item.generated_description) return item.generated_description;
		const desc = await getItemDescription(name, item.item, item.img, item.classes);

		if (desc && oitem) {
			oitem.generated_description = desc;
			await oitem.save();
		}

		return desc;
	}
}

/**
 * Get other items with the same class, slot and price range
 * @param count
 */
async function getSimilarItems(item: OverviewItemDocument, count: number) {
	if (!item.slot) await populateSlot(item);

	const query: QueryFilter<IOverviewItem> = {
		lowest_price: { $ne: 0 },
		sku: { $ne: item.sku },
		slot: item.slot,
		"item.type": item.item.type
	};
	if (item.lowest_price) query.lowest_price = { $gt: item.lowest_price * 0.02, $lt: item.lowest_price * 3 + 200 };
	if (item.classes?.length) query.classes = { $in: item.classes };
	else query.classes = { $size: 0 };
	const similar_items = (await OverviewItem.find(query).limit(60).lean()) as IOverviewItem[];

	if (similar_items.length > count) {
		// remove items outside of price span until count is reached
		for (let i = 0; i < similar_items.length; i++) {
			if (similar_items[i].lowest_price < item.lowest_price * 0.8 || similar_items[i].lowest_price > item.lowest_price * 1.5) {
				similar_items.splice(i, 1);
				i--;

				if (similar_items.length <= count) break;
			}

			if (i >= count) {
				// remove all remaining items if price span is not enough
				similar_items.splice(i);
				break;
			}
		}
	}

	// shuffle items
	const item_displays = similar_items.map(item => toItemDisplay(item));
	for (let i = item_displays.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[item_displays[i], item_displays[j]] = [item_displays[j], item_displays[i]];
	}

	return item_displays;
}
async function populateSlot(item: OverviewItemDocument) {
	await Item.startInitIfNotStarted();

	const slot = getSlot(item.item.def_index!);
	if (!slot || item.slot == slot) return;

	await OverviewItem.updateOne({ sku: item.sku }, { slot });
}

async function getLoadoutItems(item: OverviewItemDocument): Promise<LoadoutInfo | undefined> {
	await Item.startInitIfNotStarted();

	let set_name: string | undefined = undefined;
	let return_items: IOverviewItem[] = [];

	const set = getItemSetOf(item.item.def_index!);
	if (set) {
		// get all items in set
		// remove current one
		const set_item_names = item.lowest_price == 0 ? set.items : set.items.filter(name => name != item.item.name);

		const items = (await OverviewItem.find({
			lowest_price: { $ne: 0 },
			sku: { $ne: item.sku },
			"item.name": { $in: set_item_names },
			"item.quality": item.item.quality,
			"item.unusual": { $exists: false }
		}).lean()) as IOverviewItem[];

		// pick random item from each set items
		let set_items: IOverviewItem[] = [];
		for (let name of set_item_names) {
			const found = items.filter(item => item.item.name == name);
			if (found.length) set_items.push(found[Math.floor(Math.random() * found.length)]);
		}

		if (set_items.length != set_item_names.length - 1) return;

		set_name = set.name;
		return_items = set_items;
	} else {
		let common_items: LoadoutItemOptions | undefined = undefined;

		if (item.item.type == "weapon") {
			const random_class = item.classes ? item.classes[Math.floor(Math.random() * item.classes.length)] : undefined;
			if (!random_class) return;

			common_items = getCommonLoadoutWeapons(item.item.name!, random_class, item.slot!);
		} else if (item.item.type == "misc") {
			common_items = getCommonLoadoutMiscs(item.item.name!);
		}

		if (!common_items) return;

		// get random items from each array
		return_items = await Promise.all(
			common_items.map(async item_names => {
				const found = (await OverviewItem.find({
					lowest_price: { $ne: 0 },
					"item.name": { $in: item_names },
					"item.quality": item.item.quality,
					"item.unusual": { $exists: false }
				}).lean()) as IOverviewItem[];

				return found[Math.floor(Math.random() * found.length)];
			})
		);
	}

	// add the original item to the list
	switch (item.slot) {
		case "primary":
			return_items.unshift(item);
			break;
		case "secondary":
			return_items.splice(1, 0, item);
			break;
		default:
			return_items.push(item);
			break;
	}

	return {
		header: set_name,
		items: return_items.filter(item => item).map(item => toItemDisplay(item))
	};
}
