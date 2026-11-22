import { handleAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /listings/{sku}:
 *   get:
 *     summary: Get listing summary for an item, grouped by price.
 *     operationId: getListingSummary
 *     parameters:
 *       - name: sku
 *         description: SKU of the item
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *     tags:
 *       - Listings
 *     responses:
 *       200:
 *         description: Success.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ListingSummaryResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await validateAPIKey(request);

		const [counts_by_price] = await MongoItem.getItemCountsByPriceSKU(params.sku);

		return NextResponse.json(counts_by_price);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
