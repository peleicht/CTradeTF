import { MAX_PRICE_VALUE } from "@/api/config";
import { ItemTraits, ItemType } from "@/item/shared/types";
import { InferOutput, array, maxLength, maxValue, minValue, number, object, optional, string, union, pipe } from "valibot";

export const PriceUpdateByIdSchema = object({
	item_id: string(),
	cents: pipe(number(), minValue(0), maxValue(MAX_PRICE_VALUE))
});
export const PriceUpdateBySKUSchema = object({
	sku: string(),
	cents: pipe(number(), minValue(0), maxValue(MAX_PRICE_VALUE)),
	pricing_group: optional(number())
});
export const PriceUpdateSchema = union([PriceUpdateByIdSchema, PriceUpdateBySKUSchema]);
export const PriceUpdatesSchema = pipe(array(union([PriceUpdateByIdSchema, PriceUpdateBySKUSchema])), maxLength(200));

export type PriceUpdate = InferOutput<typeof PriceUpdateSchema>;
export type PriceUpdates = InferOutput<typeof PriceUpdatesSchema>;
export type PriceUpdateById = InferOutput<typeof PriceUpdateByIdSchema>;
export type PriceUpdateBySKU = InferOutput<typeof PriceUpdateBySKUSchema>;

export type FailedPriceUpdate = PriceUpdate & { error: string };

export interface PriceUpdateResponse {
	updated: string[]; // id of updated items
	failed: FailedPriceUpdate[]; // items that failed to update
}
export interface WebsocketPriceUpdate {
	sku: string;
	cents: number;
	items?: ItemTraits[];
}
export const do_not_send_price_update_items_types: ItemType[] = ["tool"];
export const do_not_send_price_update_items_skus = ["725;6", "725;6;uncraftable"];

export interface KeyPricePaymentInfo {
	keys: number;
	from_balance: number;
}
