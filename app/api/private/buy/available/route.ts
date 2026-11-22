import { handleAPIError, validate } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import MongoItem, { ItemDocument } from "@/mongo/MongoItem";
import { BuyBodySchema, BuyGenericItem, BuySpecificItem, Cart, CartGenericItem, CartSpecificItem } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const items = (await request.json()) as Cart;

		validate(BuyBodySchema, items);

		let { specific_items, generic_items } = items;
		generic_items = generic_items.filter(item => !item.sku.startsWith("ctrade_"));
		const specific_item_ids = specific_items.map(item => item.id);

		const generic_item_amounts: {
			[key: string]: number;
		} = {}; // sku|max_price -> amount

		// @ts-ignore
		const [[found_specific_items, missing_specific_items], [found_generic_items, missing_generic_items]]: [
			[ItemDocument[], BuySpecificItem[]],
			[ItemDocument[], BuyGenericItem[]]
		] = await Promise.all(
			[MongoItem.getSpecificItems(specific_items, user.steam_id), MongoItem.getGenericItems(generic_items, user.steam_id, specific_item_ids)].concat(
				// @ts-ignore
				generic_items.map(async item => {
					const total_found = await MongoItem.countDocuments({ sku: item.sku, cents: { $lte: item.max_price, $ne: 0 }, steam_id: { $ne: user.steam_id } });
					const key = item.sku + "|" + item.max_price;
					generic_item_amounts[key] = total_found;
				})
			)
		);

		const missing_cart_specific_items = missing_specific_items
			.map(item => {
				return specific_items?.find(found_item => found_item.id === item.id);
			})
			.filter(Boolean) as CartSpecificItem[];
		const missing_cart_generic_items = missing_generic_items
			.map(item => {
				const generic_item = generic_items?.find(found_item => found_item.sku === item.sku && found_item.max_price === item.max_price);
				if (generic_item) generic_item.amount = item.amount;
				return generic_item;
			})
			.filter(Boolean) as CartGenericItem[];

		return NextResponse.json([missing_cart_generic_items, missing_cart_specific_items, generic_item_amounts]);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
