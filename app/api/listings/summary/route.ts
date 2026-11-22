import Item from "@/item/server/Item";
import { customAuthPriceDB } from "@/lib/server/auth";
import { handleAPIError, makeAPIError } from "@/lib/server/util";
import { domain, makeItemLink } from "@/lib/shared/util";
import MongoItem from "@/mongo/MongoItem";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		customAuthPriceDB(request);

		const params = request.nextUrl.searchParams;
		const sku = params.get("sku");
		if (!sku) return makeAPIError("sku parameter is required and must be a SKU (e.g. 5021;6)", 400);

		const item = Item.fromSKU(sku);
		if (!item) return makeAPIError("Invalid SKU", 400);

		// get full name, lowest price, amount listed
		const summary = await MongoItem.aggregate([
			{ $match: { sku, cents: { $ne: 0 }, pending: null } },
			{ $group: { _id: null, full_name: { $first: "$full_name" }, lowest_price: { $min: "$cents" }, count: { $sum: 1 } } },
			{ $project: { _id: 0, full_name: 1, lowest_price: 1, count: 1 } }
		]);

		const name = summary[0]?.full_name || item.toString(false);
		return NextResponse.json({
			name,
			link: domain() + makeItemLink(name),
			lowest_price: summary[0]?.lowest_price,
			count: summary[0]?.count
		});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
