"use server";

import { validate } from "@/lib/server";
import { makeImageURL } from "@/lib/server/images";
import MongoItem from "@/mongo/MongoItem";
import OverviewItem, { IOverviewItem, OverviewItemDocument, toItemDisplay } from "@/mongo/OverviewItem";
import { ItemDisplay, ItemSearch, ItemSearchSchema } from "@/types";
import { UserListings } from "@/types/listings";
import { NextResponse } from "next/server";
import { number, string } from "valibot";
import { FEATURED_ITEMS_COUNT, MIN_DEALS_PERCENTAGE, RETURN_LISTINGS_USER_COUNT, RETURN_SEARCH_ITEMS_COUNT } from "../config";

const COMMON_ITEM_SKUS: string[] = [
	"5021;6", // Mann Co. Supply Crate Key
	"725;6;uncraftable", // Non-Craftable Tour of Duty Ticket
	"725;6", // Tour of Duty Ticket
	"5050;6;uncraftable", // Non-Craftable Backpack Expander
	"5050;6", // Backpack Expander
	"5002;6", // Refined Metal
	"162;6" // Max Head
];

/**
 * Get Display Item from Key, ToD Ticket, Backpack Expander, Refined Metal and Max Head
 * Returns the common trading items with duplicates resolved (keeps cheaper version)
 */
export async function getCommonItems(): Promise<ItemDisplay[]> {
	const items = (await getOverviewItems(COMMON_ITEM_SKUS)).filter(item => item.cents > 0);

	removeExpensiveDuplicate(items, "Backpack Expander", "Non-Craftable Backpack Expander");
	removeExpensiveDuplicate(items, "Tour of Duty Ticket", "Non-Craftable Tour of Duty Ticket");

	return items;
}
async function getOverviewItems(skus: string[]) {
	const items: OverviewItemDocument[] = await OverviewItem.find({
		sku: { $in: skus }
	});

	if (items.length < skus.length) {
		for (let sku of skus) {
			if (!items.find(item => item.sku === sku)) {
				const item = await OverviewItem.makeOverviewItemFromSKU(sku);
				items.push(item || items[0]);
			}
		}
	}

	return items.sort((a, b) => skus.indexOf(a.sku) - skus.indexOf(b.sku)).map(item => item.toItemDisplay());
}
/**
 * Removes the more expensive duplicate item from a pair of craftable/uncraftable items
 */
function removeExpensiveDuplicate(items: ItemDisplay[], craftableName: string, uncraftableName: string): void {
	const craftableIndex = items.findIndex(item => item.name === craftableName);
	const uncraftableIndex = items.findIndex(item => item.name === uncraftableName);

	if (craftableIndex === -1 || uncraftableIndex === -1) {
		return;
	}

	const craftableItem = items[craftableIndex];
	const uncraftableItem = items[uncraftableIndex];

	if (uncraftableItem.cents < craftableItem.cents) {
		items.splice(craftableIndex, 1);
	} else {
		items.splice(uncraftableIndex, 1);
	}
}

export async function getFeaturedItems() {
	let items: IOverviewItem[] = await OverviewItem.getDeals(MIN_DEALS_PERCENTAGE, FEATURED_ITEMS_COUNT);

	if (items.length < FEATURED_ITEMS_COUNT) {
		// fill the rest with random items if needed
		const taken_skus = items.map(item => item.sku);
		const more_items = (await OverviewItem.find({
			lowest_price: { $ne: 0 },
			sku: { $nin: taken_skus }
		})
			.limit(FEATURED_ITEMS_COUNT - items.length)
			.lean()) as IOverviewItem[];
		items = items.concat(more_items);
	}

	const ret_items = items.map(item => toItemDisplay(item));

	// scramble the items
	const scrambled_items = [];
	while (ret_items.length > 0) {
		const index = Math.floor(Math.random() * ret_items.length);
		scrambled_items.push(ret_items.splice(index, 1)[0]);
	}

	return scrambled_items;
}

/**
 * Gets the listings for a user. Also provide a page number and whether to skip unpriced items.
 * @returns A UserListings object containing the listings and whether there are more listings.
 */
export async function getUserListings(steam_id: string, page: number, return_personal_info: boolean, get_all_traits: boolean, limit = RETURN_LISTINGS_USER_COUNT) {
	validate(string(), steam_id);
	validate(number(), page);

	const items = await MongoItem.pageUserUniqueItems(steam_id, page, limit, !return_personal_info, get_all_traits);
	const formatted_items = items.map(item => {
		return {
			name: item.full_name,
			cents: item.cents,
			img: makeImageURL(item.item),
			item: item.item,
			count: item.count,
			all_traits: item.all_traits,
			pricing_group: return_personal_info ? item.pricing_group : undefined,
			pending: return_personal_info ? item.pending?.type : undefined,
			last_price_update: return_personal_info ? item.last_price_update : undefined
		} as ItemDisplay;
	});

	const more = items.length >= limit;
	const response: UserListings = {
		listings: formatted_items,
		more
	};
	return NextResponse.json(response);
}
export async function getUserListingsOpt(
	steam_id: string,
	last_group: string | undefined,
	return_personal_info: boolean,
	get_all_traits: boolean,
	limit = RETURN_LISTINGS_USER_COUNT
) {
	validate(string(), steam_id);

	const items = await MongoItem.pageUserUniqueItemsOpt(steam_id, last_group, limit, !return_personal_info, get_all_traits);

	const formatted_items: ItemDisplay[] = items.map(item => ({
		name: item.full_name,
		cents: item.cents,
		img: makeImageURL(item.item),
		item: item.item,
		count: item.count,
		all_traits: get_all_traits ? item.all_traits : undefined,
		pricing_group: return_personal_info ? item.pricing_group : undefined,
		pending: return_personal_info ? item.pending?.type : undefined,
		last_price_update: return_personal_info ? item.last_price_update : undefined
	}));

	const more = items.length >= limit;
	const response: UserListings = {
		listings: formatted_items,
		more,
		last_group: more ? items[items.length - 1]._id : undefined
	};
	return NextResponse.json(response);
}

/**
 * Gets items as specified by the search query.
 * Expects body of type ItemSearch. May require paging.
 * @returns An array of ItemSearchResponseItem objects and whether there are more items.
 */
export async function searchItems(search: ItemSearch) {
	validate(ItemSearchSchema, search);

	const items = await MongoItem.searchItems(search, RETURN_SEARCH_ITEMS_COUNT);

	const more = items.length >= RETURN_SEARCH_ITEMS_COUNT;
	return {
		items,
		more
	};
}
