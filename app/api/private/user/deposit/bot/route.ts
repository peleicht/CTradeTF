import { handleAPIError, makeAPIError } from "@/lib/server";
import BotItemCounter from "@/lib/server/classes/BotItemCounter";
import bots from "@/resources/bots";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 60;

/**
 * Get a bot to deposit items to
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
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
