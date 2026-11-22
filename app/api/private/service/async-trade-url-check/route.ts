import { botDomain } from "@/lib/server";
import { selfAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import User from "@/mongo/User";
import bots from "@/resources/bots";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

interface CanTradeResponse {
	can_trade: boolean;
	error?: string;
}
export async function POST(request: NextRequest) {
	try {
		selfAuth(request);

		const params = request.nextUrl.searchParams;
		const steam_id = params.get("steam_id");
		if (!steam_id) throw "Missing parameters";

		const user = await User.getUserBySteamId(steam_id);
		if (!user) throw "Invalid user";

		const previous_warnings = user.warnings;
		user.warnings = [];

		if (!user.trade_url) {
			await user.save();
			throw "No trade URL";
		}

		// check if can trade with bots
		const bot_id = Math.ceil(Math.random() * bots.size);
		const query = new URLSearchParams({ bot_id: bot_id.toString(), trade_url: user.trade_url });

		const resp = await fetch(botDomain(bot_id) + "/can-trade?" + query.toString(), {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.BOT_SECRET}`
			}
		});
		if (!resp.ok) throw resp.status;

		const data: CanTradeResponse = await resp.json();

		if (data.error && !user.warnings.includes(data.error)) {
			user.warnings.push(data.error);
			await user.save();
		} else if (previous_warnings.length) {
			await user.save();
		}
	} catch (err) {
		Logs.log("system", "trade_url_check_fail", err, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}
