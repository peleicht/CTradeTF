import { RETURN_LISTINGS_COUNT } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /listings/details/{sku}:
 *   get:
 *     summary: Get individual listings for an item, sorted ascending by price.
 *     operationId: getListingDetails
 *     parameters:
 *       - name: sku
 *         description: SKU of the item
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *       - name: page
 *         in: query
 *         required: false
 *         schema:
 *           type: number
 *       - name: limit
 *         in: query
 *         required: false
 *         schema:
 *           type: number
 *         description: Maximum number of listings to return per page. Defaults to 100. Maximum is 200.
 *     tags:
 *       - Listings
 *     responses:
 *       200:
 *         description: Success.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ListingDetailsResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ sku: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await validateAPIKey(request);

		const page = Math.max(Number(request.nextUrl.searchParams.get("page")) || 0, 0);
		const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit")) || RETURN_LISTINGS_COUNT, 1), 200);
		const items = await MongoItem.pageItemsBySKU(params.sku, limit, page);

		const mapped_items = items.map(item => ({
			cents: item.cents,
			item: item.item
		}));

		return NextResponse.json(mapped_items);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
