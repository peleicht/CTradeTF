import { handleAPIError, validate } from "@/lib/server";
import { makeMergedImageIfNeeded } from "@/lib/server/images";
import OverviewItem from "@/mongo/OverviewItem";
import { ItemDisplay } from "@/types";
import { AllFiltersQuery, AllFiltersQueryResponse, AllFiltersQuerySchema } from "@/types/listings";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const filters = (await request.json()) as AllFiltersQuery;
		validate(AllFiltersQuerySchema, filters);

		if (!filters.limit) filters.limit = 75;
		if (filters.limit > 500) filters.limit = 500;

		const [items, total] = await OverviewItem.searchAllItems(filters);

		const return_items = await Promise.all(
			items.map(async item => {
				const new_img = await makeMergedImageIfNeeded(item.item, item.img);
				if (new_img) {
					item.img = new_img;
					await OverviewItem.updateOne({ sku: item.sku }, { img: new_img });
				}

				return {
					name: item.full_name,
					cents: item.lowest_price,
					img: item.img,
					item: item.item,
					discount: item.discount
				} as ItemDisplay;
			})
		);

		return NextResponse.json({
			items: return_items,
			total: total
		} as AllFiltersQueryResponse);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
