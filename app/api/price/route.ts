import { checkAPIPermissions, handleAPIError, validate } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import { PriceUpdates, PriceUpdatesSchema } from "@/types";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";
import { MAX_PRICE_UPDATE_FREQUENCY } from "../config";
import { updatePrices } from "../controllers/prices";

export const maxDuration = 120;

/**
 * @openapi
 * /price:
 *   post:
 *     summary: Update the prices of items
 *     operationId: updatePrices
 *     description: >
 *       Update prices by item id or sku. Max updates with one request is 200. Set price to 0 to remove listing.
 *       Can only update each item once every 6 hours (delist is always possible). Keys (sku 5021;6) can always be re-priced.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PriceUpdates'
 *     tags:
 *       - Prices
 *     responses:
 *       200:
 *         description: Successfully updated prices
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PriceUpdateResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		checkAPIPermissions(user, [ERoles.SELLER], [EBans.SELLING]);

		const updates: PriceUpdates = await request.json();
		validate(PriceUpdatesSchema, updates);

		const result = await updatePrices(updates, user.steam_id, MAX_PRICE_UPDATE_FREQUENCY);

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
