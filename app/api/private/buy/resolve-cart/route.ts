import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import { BuyGenericItem, CartGenericItem, ItemCountByPrice } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const body = (await request.json()) as { items?: { sku?: string; amount?: number }[]; skus?: string[] };
		const requested = parseRequestedItems(body);
		if (!requested.length) return NextResponse.json([]);

		const unique_skus = [...new Set(requested.map(item => item.sku))];
		const found = await OverviewItem.getOverviewItems(unique_skus);
		const found_by_sku = new Map(found.map(item => [item.sku, item]));

		const missing = unique_skus.filter(sku => !found_by_sku.has(sku));
		if (missing.length) {
			const created = await Promise.all(missing.map(sku => OverviewItem.getOrMakeOverviewItem(sku)));
			for (const item of created) {
				if (item) found_by_sku.set(item.sku, item);
			}
		}

		const items: CartGenericItem[] = (
			await Promise.all(
				requested.map(async ({ sku, amount }) => {
					const overview = found_by_sku.get(sku);
					if (!overview) return [];

					const [[counts_by_price], [own_counts]] = await Promise.all([
						MongoItem.getItemCountsByPriceSKU(sku),
						MongoItem.getUserItemCountsByPriceSKU(user.steam_id, sku)
					]);
					const priced = allocateByPrice(sku, amount, counts_by_price, own_counts);

					if (!priced.length) {
						return [
							{
								sku,
								amount,
								max_price: 0,
								full_name: overview.full_name,
								img: overview.img,
								item: overview.item
							} satisfies CartGenericItem
						];
					}

					return priced.map(
						item =>
							({
								sku,
								amount: item.amount,
								max_price: item.max_price,
								full_name: overview.full_name,
								img: overview.img,
								item: overview.item
							}) satisfies CartGenericItem
					);
				})
			)
		).flat();

		return NextResponse.json(items);
	} catch (err) {
		return handleAPIError(err, request);
	}
}

function parseRequestedItems(body: { items?: { sku?: string; amount?: number }[]; skus?: string[] }) {
	if (Array.isArray(body.items) && body.items.length) {
		const items: { sku: string; amount: number }[] = [];
		for (const item of body.items) {
			if (typeof item?.sku !== "string" || !item.sku.includes(";")) continue;
			const amount = Number(item.amount);
			if (!Number.isInteger(amount) || amount < 1) continue;
			items.push({ sku: item.sku, amount });
			if (items.length >= 50) break;
		}
		return items;
	}

	if (!Array.isArray(body.skus) || body.skus.length === 0) return [];
	return [...new Set(body.skus.filter(sku => typeof sku === "string" && sku.includes(";")))].slice(0, 50).map(sku => ({ sku, amount: 1 }));
}

function allocateByPrice(sku: string, amount: number, counts_by_price: ItemCountByPrice[], own_items_counts: ItemCountByPrice[]): BuyGenericItem[] {
	const items: BuyGenericItem[] = [];
	let used = 0;

	for (const count of counts_by_price) {
		let available = count.count;
		const own_items = own_items_counts.find(c => c.cents === count.cents);
		if (own_items) available -= own_items.count;

		const use = Math.min(amount - used, available);
		if (use === 0) {
			if (!own_items?.count) break;
			else continue;
		}

		items.push({
			sku,
			amount: use,
			max_price: count.cents
		});
		used += use;
		if (used === amount) break;
	}

	return items;
}
