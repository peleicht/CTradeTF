import { RETURN_SALES_COUNT } from "@/api/config";
import { handleAPIError, validate } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import Sale from "@/mongo/Sale";
import { SalesSearch, SalesSearchResult, SalesSearchSchema } from "@/types";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /history/sales:
 *   get:
 *     summary: Get your sales history
 *     operationId: getSales
 *     description: Get your sales history
 *     parameters:
 *       - in: query
 *         name: sku
 *         schema:
 *           type: string
 *         description: The sku of the item
 *       - in: query
 *         name: timestamp
 *         schema:
 *           type: number
 *         description: Only get sales after this timestamp
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *         description: The page number
 *     tags:
 *       - History
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SalesSearchResult'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest) {
	try {
		const user = await validateAPIKey(request);

		const params = request.nextUrl.searchParams;

		const sku = params.get("sku");
		const timestamp = params.get("timestamp");
		const page = params.get("page");

		const filters: SalesSearch = {
			sku: sku ? sku : undefined,
			timestamp: timestamp ? parseInt(timestamp) : undefined,
			page: page ? parseInt(page) : undefined
		};
		validate(SalesSearchSchema, filters);

		const sales = await Sale.searchSales(filters, user.steam_id, RETURN_SALES_COUNT);

		const result: SalesSearchResult = {
			sales: sales.slice(0, RETURN_SALES_COUNT),
			more: sales.length > RETURN_SALES_COUNT
		};

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
