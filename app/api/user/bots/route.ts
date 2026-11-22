import { validateAPIKey } from "@/lib/server/auth";
import { handleAPIError } from "@/lib/server/util";
import bots from "@/resources/bots";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /user/bots:
 *   get:
 *     summary: Retrieve info of all CTrade bots
 *     operationId: getBots
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/BotResponse'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		await validateAPIKey(request);

		const data = Array.from(bots.values()).map(bot => ({
			bot_id: bot.bot_id,
			steam_id: bot.steam_id,
			trade_url: bot.trade_url
		}));

		return NextResponse.json(data);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
