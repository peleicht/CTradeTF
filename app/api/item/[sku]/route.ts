import { handleAPIError, makeAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import { ItemCountByPrice, ItemInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /listings/{sku}:
 *   get:
 *     summary: Get info about an item, including a summary of listings and buy orders.
 *     operationId: getItemInfo
 *     parameters:
 *       - in: path
 *         name: sku
 *         schema:
 *           type: string
 *         required: true
 *         description: The sku of the item
 *     tags:
 *       - Item
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ItemInfoResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await validateAPIKey(request);

		const item = await OverviewItem.getOrMakeOverviewItem(params.sku);
		if (!item) return makeAPIError("Item not found", 404);

		let counts_by_price: ItemCountByPrice[] = [];
		let total_count = 0;
		if (item.lowest_price) [counts_by_price, total_count] = await MongoItem.getItemCountsByPriceSKU(params.sku);

		const response: ItemInfo = {
			total_count,
			counts_by_price
		};
		return NextResponse.json(response);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
