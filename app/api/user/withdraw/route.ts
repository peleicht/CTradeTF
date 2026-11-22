import { withdrawItems } from "@/api/controllers/service";
import { validateAPIKey } from "@/lib/server/auth";
import { handleAPIError, makeBannedAPIError, validate } from "@/lib/server/index";
import { hasBan } from "@/lib/shared/user";
import { WithdrawBody, WithdrawBodySchema } from "@/types";
import EBans from "@/types/enums/EBans";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 45;

/**
 * @openapi
 * /user/withdraw:
 *   post:
 *     summary: Withdraw items from your site inventory
 *     operationId: withdrawItems
 *     requestBody:
 *       description: Array of item ids to withdraw.
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WithdrawBody'
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WithdrawResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		if (hasBan(user, EBans.WITHDRAW)) throw makeBannedAPIError();

		const body: WithdrawBody = await request.json();
		validate(WithdrawBodySchema, body);

		const result = await withdrawItems(body.item_ids, user);

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
