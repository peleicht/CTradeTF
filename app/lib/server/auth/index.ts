import { PersonalUserInfo } from "@/types";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { NextResponse } from "next/server";

export * from "./steam_auth";
export * from "./jwt_auth";
export * from "./api_auth";

export function checkPermissionsRoute(user?: PersonalUserInfo, roles: ERoles[] = [], bans: EBans[] = []) {
	if (!user) throw NextResponse.json({ error: "Missing user." }, { status: 401 });
	if (bans.some(ban => user.bans.includes(ban))) throw NextResponse.json({ error: "Banned." }, { status: 401 });
	if (roles.length === 0 || user.roles.includes(ERoles.ADMIN)) return;
	if (!roles.some(role => user.roles.includes(role))) throw NextResponse.json({ error: "Unauthorized." }, { status: 403 });
}
