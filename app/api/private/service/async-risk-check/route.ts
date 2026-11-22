import { selfAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import User from "@/mongo/User";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
	try {
		selfAuth(request);

		const params = request.nextUrl.searchParams;
		const steam_id = params.get("steam_id");
		if (!steam_id) throw new Error("Missing parameters");

		const user = await User.getUserBySteamId(steam_id);
		if (!user) throw new Error("User not found");

		await user.doRiskCheckIfNecessary();
	} catch (err) {
		Logs.log("system", "async_risk_check_fail", err, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}
