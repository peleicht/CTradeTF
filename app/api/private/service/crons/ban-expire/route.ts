import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import User from "@/mongo/User";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const expired_bans = await User.find({
			ban_expires: { $lt: Date.now() }
		});

		await Promise.all(
			expired_bans.map(async user => {
				try {
					user.mod_note = `${user.mod_note + "\n" || ""}Previous ban for ${user.bans.join(", ")} expired on ${new Date().toDateString()} (Reason: ${user.ban_reason}).`;

					user.bans = [];
					user.ban_reason = undefined;
					user.ban_expires = undefined;

					await user.save();
				} catch (err) {
					Logs.log("system", "ban_expire_error", err, ELogLevel.ERROR);
				}
			})
		);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
