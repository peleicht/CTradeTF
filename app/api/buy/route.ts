import { handleAPIError, makeBannedAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import { hasBan } from "@/lib/shared/user";
import { BuyBody } from "@/types";
import EBans from "@/types/enums/EBans";
import { NextRequest, NextResponse } from "next/server";
import { BUY_WAIT_TIME_AFTER_PRICE_UPDATE } from "../config";
import { buyItemsWithBalance } from "../controllers/buy";

/**
 * @openapi
 * /buy:
 *   post:
 *     summary: Buy items
 *     operationId: buy
 *     description: >
 *       Buys the specified items using your balance. Can only buy items that have been listed for at least one hour.
 *       Keys (sku 5021;6) can always be bought regardless of when they were last re-priced.
 *     requestBody:
 *       description: >
 *         Array of specific (by item id) or generic (by sku) items to buy.
 *         Requires you to provide the expected price to buy at, in case the price has changed since you last checked.
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BuyBody'
 *     tags:
 *       - Buy
 *     responses:
 *       200:
 *         description: Success.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BuyResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const buyer = await validateAPIKey(request);
		if (hasBan(buyer, EBans.BUYING)) throw makeBannedAPIError();

		const body: BuyBody = await request.json();
		const response_items = await buyItemsWithBalance(body, buyer, false, BUY_WAIT_TIME_AFTER_PRICE_UPDATE);

		return NextResponse.json(response_items);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
