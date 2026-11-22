import { getIP } from "..";
import { makeBannedAPIError } from "@/lib/server/util";
import { hasBan } from "@/lib/shared/user";
import User, { UserDocument } from "@/mongo/User";
import EBans from "@/types/enums/EBans";
import { NextRequest, NextResponse } from "next/server";

export async function validateAPIKey(request: NextRequest): Promise<UserDocument> {
	if (process.env.MAINTENANCE == "1") throw NextResponse.json({ error: "Maintenance" }, { status: 503 });

	const authHeader = request.headers.get("Authorization");
	const api_key = authHeader?.replace("Bearer ", "");

	if (!api_key) throw NextResponse.json({ error: "Missing API key." }, { status: 401 });
	const user = await User.getUserByAPIKey(api_key);
	if (!user) throw NextResponse.json({ error: "Invalid API key." }, { status: 401 });
	if (hasBan(user, EBans.API, EBans.LOGIN)) throw makeBannedAPIError();

	return user;
}

export async function botAuth(request: NextRequest) {
	if (process.env.MAINTENANCE == "1") throw NextResponse.json({ error: "Maintenance" }, { status: 503 });

	if (process.env.NODE_ENV == "production") {
		const ip = await getIP();
		if (!ip || !process.env.BOT_IPS.split(",").includes(ip)) throw new Error("Invalid origin " + ip); // dont return special codes to prevent leaking info
	}

	const authHeader = request.headers.get("Authorization");
	const api_key = authHeader?.replace("Bearer ", "");
	if (api_key != process.env.BOT_SECRET) throw new Error("Invalid API key " + api_key);
}

export function cronAuth(request: NextRequest) {
	if (process.env.MAINTENANCE == "1") throw NextResponse.json({ error: "Maintenance" }, { status: 503 });

	if (process.env.NODE_ENV == "production") {
		const authHeader = request.headers.get("Authorization");
		if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) throw new Error("Unauthorized");
	}
}

/**
 * Checks that the request is from the same origin and uses the correct api key.
 */
export function selfAuth(request: NextRequest) {
	if (process.env.MAINTENANCE == "1") throw NextResponse.json({ error: "Maintenance" }, { status: 503 });

	const authHeader = request.headers.get("Authorization");
	const api_key = authHeader?.replace("Bearer", "").trim();
	if (api_key != process.env.CRON_SECRET) throw new Error("Invalid API key " + api_key);
}

export function customAuthPriceDB(request: NextRequest) {
	if (process.env.MAINTENANCE == "1") throw NextResponse.json({ error: "Maintenance" }, { status: 503 });

	const authHeader = request.headers.get("Authorization");
	const api_key = authHeader?.replace("Bearer", "").trim();

	if (api_key != process.env.PRICE_DB_SECRET) throw NextResponse.json({ error: "Invalid API key" }, { status: 401 });
}
