import { handleAPIError } from "@/lib/server";
import { getProfileInfo } from "@/lib/server/account_checks";
import { cronAuth } from "@/lib/server/auth";
import User from "@/mongo/User";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		// get all users that we have failed to get data for, then get player data for them
		const users = await User.find({ is_temp_data: true });
		for (const user of users) {
			const steam_data = await getProfileInfo(user.steam_id);
			if (!steam_data) break; // probably rate limited

			await user.syncUserInfo(steam_data);
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
