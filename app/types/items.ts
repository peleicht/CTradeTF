import { ItemTraits } from "@/item/server/Item";
import { InferOutput, array, number, object, optional, string } from "valibot";
import { DailySalesSKU } from ".";
import { PendingTypes } from "@/mongo/MongoItem";

export interface BaseItem {
	full_name: string;
	sku: string;
	item: ItemTraits;
	cents: number;
}

export interface INewItem {
	full_name: string;
	steam_id: string;
	bot_id: number;
	sku: string;
	item: ItemTraits;
	pricing_group?: number;
}

export interface ItemDisplay {
	name: string;
	cents: number;
	img: string;
	item: ItemTraits;
	count?: number;
	classes?: string[];
	description?: string;
	all_traits?: ItemTraits[];
	pricing_group?: number;
	pending?: PendingTypes;
	last_price_update?: number;
	discount?: number;
}
export interface BotItemCount {
	bot_id: number;
	count: number;
}

export interface ItemCountByPrice {
	cents: number;
	count: number;
}
export interface StaticItemInfo {
	name: string;
	sku: string;
	item: ItemTraits;
	description?: string;
	generated_description?: string;
	total_count: number;
	counts_by_price: ItemCountByPrice[];
	recently_sold_count: number;
	classes?: string[];
	img: string;
	daily_sales: DailySalesSKU[];
	similar_items: ItemDisplay[];
	loadout_items?: LoadoutInfo;
}
export interface LoadoutInfo {
	header?: string;
	items: ItemDisplay[];
}
export interface AllItemInfo {
	lowest_sell_price?: number;
	recently_sold_count: number;
	daily_sales: DailySalesSKU[];
}
export interface ItemInfo {
	total_count: number;
	counts_by_price: ItemCountByPrice[];
}

export const ItemSearchSchema = object({
	sku: string(),
	page: optional(number()),
	killstreak_sheen: optional(array(number())),
	killstreaker: optional(array(number())),
	paint: optional(array(number())),
	spells: optional(array(number())),
	strange_parts: optional(array(number())),
	min_remaining_uses: optional(number()),
	level: optional(number())
});
export type ItemSearch = InferOutput<typeof ItemSearchSchema>;

export interface ItemSearchResponseItem {
	steam_id?: string;
	item: ItemTraits;
	cents: number;
	bot_steam_id?: string;
	username?: string;
}
export interface ItemSearchResponse {
	items: ItemSearchResponseItem[];
	more: boolean;
}

export interface ItemTextSearchResponse {
	full_name: string;
	sku: string;
	lowest_price: number;
	img: string;
	effect?: number;
}

export interface ItemWithdrawal {
	bot_id: number;
	steam_id: string;
	trade_url: string;
	item_ids: string[];
	sale_ids?: string[];
}

export interface CurrencyOfferInit {
	bot_id: number;
	steam_id: string;
	trade_url: string;
	item_ids: string[];
	sale_id: string;
	keys: number;
}

/**
 * Initial response from sending an offer
 */
export interface OutgoingOfferResponse {
	trade_id?: string;
	failure_reason?: string;
}

/**
 * Response when an offer is accepted
 */
export interface OutgoingOfferComplete {
	bot_id: number;
	steam_id: string;
	items_sent: string[];
	items_received?: string[];
	sale_ids?: string[];
}
/**
 * Response when an offer is not accepted (declined, cancelled, etc)
 */
export interface OutgoingOfferFailure extends OutgoingOfferComplete {
	failure_code: number;
}

export interface ExistingItems {
	bot_id: number;
	items: {
		item: ItemTraits;
		full_name: string;
		sku: string;
	}[];
}

export const WithdrawBodySchema = object({
	item_ids: array(string())
});
export type WithdrawBody = InferOutput<typeof WithdrawBodySchema>;
