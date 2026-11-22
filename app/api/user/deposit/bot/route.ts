import { checkAPIPermissions, handleAPIError, makeAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import BotItemCounter from "@/lib/server/classes/BotItemCounter";
import bots from "@/resources/bots";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 60;

/**
 * @openapi
 * /user/deposit/bot:
 *   get:
 *     summary: Gets a bot to deposit items to.
 *     operationId: getDepositBot
 *     description: Gets a bot to deposit items to, choosing a bot with a lot of free space.
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: Success.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BotResponse'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		checkAPIPermissions(user, [ERoles.SELLER], [EBans.SELLING]);

		const bot_id = await BotItemCounter.getRandomLeastFullBot();
		const data = bots.get(bot_id);
		if (!data) return makeAPIError("Bot not found.");

		return NextResponse.json({
			bot_id: data.bot_id,
			steam_id: data.steam_id,
			trade_url: data.trade_url
		});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
