import { ItemTraits } from "@/item/server/Item";
import { InferOutput, array, boolean, looseObject, maxLength, number, object, optional, pipe, string } from "valibot";
import { BaseItem, CryptoType, PaymentMethod } from ".";

const BuySpecificItemSchema = object({
	id: string(),
	expected_price: number()
});
const BuyGenericItemSchema = object({
	sku: string(),
	amount: number(),
	max_price: number()
});
export const BuyBodySchema = object({
	specific_items: optional(array(BuySpecificItemSchema)),
	generic_items: optional(array(BuyGenericItemSchema)),
	payment_method: optional(string()),
	balance_first: optional(boolean()),
	auto_withdraw: optional(boolean()),
	discount_codes: optional(pipe(array(string()), maxLength(1))),
	indempotency_key: optional(string())
});
export type BuyBody = InferOutput<typeof BuyBodySchema> & {
	payment_method?: PaymentMethod;
	crypto_type?: CryptoType;
};
export type BuySpecificItem = InferOutput<typeof BuySpecificItemSchema>;
export type BuyGenericItem = InferOutput<typeof BuyGenericItemSchema>;

export interface BuyResponse {
	bought_items: BaseItem[];
	missing_items: (BuyGenericItem | BuySpecificItem)[];
	order_id: string;
}

export const DepositSchema = object({
	steam_id: string(),
	bot_id: number(),
	items: array(
		object({
			item: looseObject({}),
			full_name: string(),
			sku: string()
		})
	)
});
export interface Deposit {
	steam_id: string;
	bot_id: number;
	items: {
		item: ItemTraits;
		full_name: string;
		sku: string;
	}[];
}
export interface DepositFailed {
	steam_id: string;
	amount: number;
	reason: string;
}

interface ExtraCartInfo {
	full_name: string;
	img: string;
	item: ItemTraits;
	sku: string;
}
export type CartGenericItem = BuyGenericItem & ExtraCartInfo;
export type CartSpecificItem = BuySpecificItem & ExtraCartInfo;
export interface Cart {
	generic_items: CartGenericItem[];
	specific_items: CartSpecificItem[];
}
