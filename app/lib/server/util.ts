import Item from "@/item/server/Item";
import { API_KEY_PREFIX_LENGTH } from "@/mongo/config";
import Logs from "@/mongo/Logs";
import bots from "@/resources/bots";
import { PersonalUserInfo, UserInfo } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { isDynamicServerError } from "next/dist/client/components/hooks-server-context";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { GenericSchema, ValiError, parse } from "valibot";
import { hasBan, hasRole } from "../shared/user";
import { validateJWTUserlessSC } from "./auth";

export function makeAPIError(message: string, status: number = 500) {
	return NextResponse.json({ error: message }, { status });
}
export async function handleAPIError(e: any, request: NextRequest): Promise<NextResponse> {
	if (isDynamicServerError(e)) throw e;
	if (e instanceof Response) return e as NextResponse;
	if (e instanceof ValiError) return makeAPIError(validationErrorToMessage(e), 400);

	const path = request.nextUrl.pathname;
	const auth_header = (await headers()).get("Authorization");
	const api_key = auth_header?.replace("Bearer ", "").slice(0, API_KEY_PREFIX_LENGTH) || "undefined";

	Logs.log("system", "api_error", `${path} (key ${api_key}): ${e}`, ELogLevel.VERBOSE);

	return makeAPIError("Internal server error.");
}
function validationErrorToMessage(e: ValiError<any>) {
	const issue = e.issues[0];
	if (!issue) return "Validation error.";
	if (!issue.path) return "Validation error: " + issue.message;

	let path_error = "";
	if (issue.path.length != 0) {
		let path = "";
		for (const path_item of issue.path!) {
			const key = path_item.key;
			if (typeof key === "number") path += `[${key}]`;
			else path += `.${key}`;
		}

		path_error = `'${path}' to be `;
	}

	const expected = issue.expected;
	const got = issue.input;

	return `Validation error. Expected ${path_error}'${expected}', got '${got}'.`;
}

export function makeBannedAPIError() {
	return makeAPIError("Banned.", 403);
}
export function makeUnauthorizedAPIError() {
	return makeAPIError("Unauthorized.", 403);
}

export function checkAPIPermissions(user: PersonalUserInfo | UserInfo | undefined, roles: ERoles[] = [], bans: EBans[] = []) {
	if (!hasRole(user, ...roles)) throw makeUnauthorizedAPIError();
	if (hasBan(user, ...bans)) throw makeBannedAPIError();
}

export async function logServerActionError(type: string, message?: any, level = ELogLevel.ERROR) {
	const user = await validateJWTUserlessSC();
	const steam_id = user?.steam_id || "system";

	let message_string = message;
	if (typeof message_string != "string") {
		if (message_string instanceof Error) message_string = message_string.stack || message_string.message;
		else message_string = String(message);

		if (message_string == "[object Object]") {
			try {
				message_string = JSON.stringify(message);
			} catch {
				message_string = "Unknown error (JSON.stringify failed)";
			}
		}
	}

	await Logs.log(steam_id, type, message_string, level);
}

export function parseURLQuery(query?: string) {
	const params = new URLSearchParams(query);
	const result: Record<string, string> = {};
	for (const [key, value] of params.entries()) {
		result[key] = value;
	}
	return result;
}

export function validate<TSchema extends GenericSchema<any, any>>(schema: TSchema, input: unknown) {
	return parse(schema, input, { abortEarly: true, abortPipeEarly: true });
}

export function botDomain(bot_id: number) {
	const protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	const domain = bots.get(bot_id)?.domain;
	return `${protocol}://${domain}`;
}
export function getAllBotDomains() {
	const protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	const domains = new Set<string>();

	for (const bot of bots.values()) {
		domains.add(`${protocol}://${bot.domain}`);
	}

	return Array.from(domains);
}

export async function getIP() {
	const ip = (await headers()).get("x-forwarded-for");
	if (ip) return ip;
}
