import { hasBan } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import User, { UserDocument } from "@/mongo/User";
import { PersonalUserInfo } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import { JwtPayload, verify } from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

/* 
for api route (throws NextResponse) -> validateJWT
for server component or server action (returns undefined on error) -> validateJWTSC
for api route no lookup -> validateJWTUserless
for server component or server action no lookup -> validateJWTSCUserless

use userless variant if you only need steam_id (no up-to-date info needed)
*/

export type DecodedPersonalUserInfo = PersonalUserInfo & JwtPayload;

export async function validateJWT(request: Request): Promise<UserDocument>;
export async function validateJWT(jwt?: string): Promise<UserDocument>;
/**
 * Validates a JWT and returns the user document. Throws a NextResponse if the JWT is invalid.
 */
export async function validateJWT(input?: string | Request): Promise<UserDocument> {
	const jwt = await getJWT(input);

	const user_info = await validateJWTUserless(jwt);

	const user = await User.getUserBySteamId(user_info.steam_id);
	if (!user) throw NextResponse.json({ error: "Invalid JWT." }, { status: 401 });
	if (user.kick_session_before) {
		const sign_timestamp = user_info.iat || 0;
		if (sign_timestamp * 1000 < user.kick_session_before) {
			throw NextResponse.json({ error: "Session kicked." }, { status: 401 });
		}
	}
	if (hasBan(user, EBans.LOGIN)) throw NextResponse.json({ error: "Banned." }, { status: 403 });

	return user;
}

export async function validateJWTSC(request: Request): Promise<UserDocument | undefined>;
export async function validateJWTSC(jwt?: string): Promise<UserDocument | undefined>;
/**
 * Validates a JWT and returns the user document. Returns undefined if the JWT is invalid.
 * @param input
 * @returns
 */
export async function validateJWTSC(input?: string | Request): Promise<UserDocument | undefined> {
	try {
		const jwt = await getJWT(input);

		const user_info = await validateJWTUserless(jwt);

		const user = await User.getUserBySteamId(user_info.steam_id);
		if (!user) throw "Invalid JWT.";
		if (user.kick_session_before) {
			const sign_timestamp = user_info.iat || 0;
			if (sign_timestamp * 1000 < user.kick_session_before) throw "Session kicked.";
		}
		if (hasBan(user, EBans.LOGIN)) throw "Banned.";

		return user;
	} catch {}
}

export async function validateJWTUserless(request: Request): Promise<DecodedPersonalUserInfo>;
export async function validateJWTUserless(jwt?: string): Promise<DecodedPersonalUserInfo>;
export async function validateJWTUserless(input?: string | Request): Promise<DecodedPersonalUserInfo>;
/**
 * Validates a JWT and returns the user info included with the JWT. Throws a NextResponse if the JWT is invalid.
 */
export async function validateJWTUserless(input?: string | Request): Promise<DecodedPersonalUserInfo> {
	const jwt = await getJWT(input);
	if (!jwt) throw NextResponse.json({ error: "Missing JWT." }, { status: 401 });

	const user_info = validateJWTUserInfoOnly(jwt);
	if (user_info) return user_info;
	else throw NextResponse.json({ error: "Invalid JWT." }, { status: 401 });
}

export async function validateJWTUserlessSC(request: Request): Promise<DecodedPersonalUserInfo | undefined>;
export async function validateJWTUserlessSC(jwt?: string): Promise<DecodedPersonalUserInfo | undefined>;
export async function validateJWTUserlessSC(input?: string | Request): Promise<DecodedPersonalUserInfo | undefined>;
/**
 * Validates a JWT and returns the user info included with the JWT. Returns undefined if the JWT is invalid.
 */
export async function validateJWTUserlessSC(input?: string | Request): Promise<DecodedPersonalUserInfo | undefined> {
	const jwt = await getJWT(input);
	if (!jwt) return;

	const user_info = validateJWTUserInfoOnly(jwt);
	if (user_info) return user_info;
}

/**
 * Validates a JWT and returns the user info included with the JWT. Returns undefined if the JWT is invalid.
 */
function validateJWTUserInfoOnly(jwt?: string) {
	if (!jwt || process.env.MAINTENANCE == "1") return undefined;

	try {
		return verify(jwt, process.env.JWT_SECRET) as DecodedPersonalUserInfo;
	} catch (err) {
		Logs.log("system", "jwt_error", err, ELogLevel.VERBOSE);
		return undefined;
	}
}

async function getJWT(input?: string | Request) {
	if (!input) {
		const c = await cookies();
		input = c.get("jwt")?.value;
	}

	if (!input) return undefined;
	if (typeof input === "string") return input;

	const cs = input.headers.get("cookie")?.split(";") || [];
	return cs.find(c => c.trim().startsWith("jwt="))?.split("=")[1];
}
