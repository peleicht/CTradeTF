import { RETURN_SALES_COUNT } from "@/api/config";
import { handleAPIError, validate } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import Sale from "@/mongo/Sale";
import { SalesSearch, SalesSearchResult, SalesSearchSchema } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const filters = (await request.json()) as SalesSearch;
		validate(SalesSearchSchema, filters);

		const purchases = await Sale.searchPurchases(filters, user.steam_id, RETURN_SALES_COUNT);

		const result: SalesSearchResult = {
			sales: purchases.slice(0, RETURN_SALES_COUNT),
			more: purchases.length > RETURN_SALES_COUNT
		};

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
