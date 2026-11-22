import { JWT_EXPIRE_TIME } from "@/api/config";
import { getProfileInfo } from "@/lib/server/account_checks";
import { getClaimedSteamID, getSteamUserIdentifier } from "@/lib/server/auth/steam_auth";
import { hasBan } from "@/lib/shared/user";
import { domain } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import User, { UserDocument } from "@/mongo/User";
import Whitelist from "@/mongo/Whitelist";
import { SteamPlayerData } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import { sign } from "jsonwebtoken";
import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Handles the callback from steam.
 */
export async function GET(request: NextRequest) {
	const redirectTo = request.nextUrl.searchParams.get("redirectTo");
	const redirect_segment = redirectTo ? `?redirectTo=${redirectTo}` : "";
	const response = NextResponse.redirect(domain() + "/auth/return" + redirect_segment, { status: 302 });

	let steam_id: string | undefined = undefined;
	try {
		steam_id = getClaimedSteamID(request.url); // get steam id for logging in case validation fails
		steam_id = await getSteamUserIdentifier(request.url);

		const [user, steam_data] = await Promise.all([User.getUserBySteamId(steam_id), getProfileInfo(steam_id)]);

		let synced_user: UserDocument;
		if (user && steam_data) synced_user = await user.syncUserInfo(steam_data);
		else if (user) synced_user = user;
		else {
			// do registration
			let referred_by = request.cookies.get("referred_by")?.value;
			if (referred_by) {
				response.cookies.delete("referred_by");
				const referred_by_user = await User.findOne({ steam_id: { $ne: steam_id }, referral_code: referred_by.trim().toUpperCase() });
				if (!referred_by_user) referred_by = undefined;
				else referred_by = referred_by_user.steam_id;
			}

			synced_user = await User.createUser(steam_data || makeDefaultPlayerData(steam_id), referred_by, !steam_data);
		}

		synced_user.doAsyncSusCheckIfNecessary();

		if (process.env.NEXT_PUBLIC_LOGINS_DISABLED == "1") throw "Logins are disabled.";
		if (process.env.WHITELIST_ENABLED == "1" && steam_id != process.env.ADMIN_STEAM_ID) {
			const whitelisted = synced_user.is_whitelisted || (await Whitelist.getWhitelisted(steam_id));
			if (!whitelisted) throw "Blocked by whitelist.";
			else if (synced_user.is_whitelisted === undefined) {
				synced_user.is_whitelisted = true;
				await synced_user.save();
			}
		}

		if (hasBan(user, EBans.LOGIN)) throw "User is banned from logging in.";

		const user_info = synced_user.toPersonalUserInfo();

		Logs.log(steam_id, "login", undefined, ELogLevel.VERBOSE);

		const token = sign(user_info, process.env.JWT_SECRET, {
			expiresIn: JWT_EXPIRE_TIME
		});

		response.cookies.set("jwt", token, {
			path: "/",
			httpOnly: true,
			maxAge: JWT_EXPIRE_TIME,
			domain: process.env.NODE_ENV == "production" ? "." + process.env.NEXT_PUBLIC_DOMAIN : undefined
		});

		// set one time use jwt for setting user data
		response.cookies.set("otu-jwt", token, {
			path: "/",
			maxAge: 60
		});

		return response;
	} catch (err) {
		Logs.log(steam_id || "system", "login_fail", err, ELogLevel.WARN);
		redirect(domain() + "?authFailed=1");
	}
}

const default_avatar = "https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb.jpg";
function makeDefaultPlayerData(steam_id: string) {
	return {
		steamid: steam_id,
		personaname: steam_id,
		profileurl: "https://steamcommunity.com/profiles/" + steam_id,
		avatar: default_avatar,
		avatarmedium: default_avatar,
		avatarfull: default_avatar
	} as SteamPlayerData;
}
