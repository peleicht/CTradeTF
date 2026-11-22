import { handleAPIError } from "@/lib/server";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import { AllItemInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 10;

/**
 * Gets info about an item.
 * @returns AllItemInfo
 */
export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const sku = params.sku;
		const exclude_user = request.nextUrl.searchParams.get("exclude_user") || "";

		const [lowest_sell_price, recently_sold_count, daily_sales] = await Promise.all([
			MongoItem.getCheapestItemBySKU(sku, exclude_user),
			Sale.getRecentSalesCount(sku),
			Sale.getDailySalesSKU(sku, 30)
		]);

		const response: AllItemInfo = {
			lowest_sell_price: lowest_sell_price?.cents,
			recently_sold_count,
			daily_sales
		};
		return NextResponse.json(response);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
