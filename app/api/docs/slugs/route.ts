import Item from "@/item/server/Item";
import { customAuthPriceDB } from "@/lib/server/auth";
import { handleAPIError, makeAPIError } from "@/lib/server/util";
import { domain, makeItemLink } from "@/lib/shared/util";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		customAuthPriceDB(request);

		const params = request.nextUrl.searchParams;
		const item_skus = params.get("skus")?.split(",") || [];
		if (item_skus.length === 0) return makeAPIError("skus parameter is required and must be a comma-separated list of SKUs (e.g. 5021;6,725;6;uncraftable)", 400);

		const slugs: Record<string, string> = {};
		for (const sku of item_skus) {
			const item = Item.fromSKU(sku);
			if (item) slugs[sku] = domain() + makeItemLink(item.toString(false));
		}

		return NextResponse.json(slugs);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
