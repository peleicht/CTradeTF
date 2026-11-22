import { RETURN_BASE_SEARCH_ITEMS_COUNT } from "@/api/config";
import { handleAPIError, validate } from "@/lib/server";
import OverviewItem from "@/mongo/OverviewItem";
import { ItemTextSearchResponse } from "@/types";
import { NextRequest, NextResponse } from "next/server";
import { string } from "valibot";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const query = request.nextUrl.searchParams.get("query");
		validate(string(), query);

		const items = await OverviewItem.search(query!, RETURN_BASE_SEARCH_ITEMS_COUNT);

		const return_items = items.map(item => {
			return {
				full_name: item.full_name,
				sku: item.sku,
				lowest_price: item.lowest_price,
				img: item.img,
				effect: item.item.unusual
			} as ItemTextSearchResponse;
		});

		return NextResponse.json(return_items);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
