import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { kv } from "@vercel/kv";
import { MAX_REQUESTS_PER_MINUTE } from "@/api/config";

const unlimited_keys = process.env.UNLIMITED_KEY_ENDS.split(",");
unlimited_keys.push(process.env.CRON_SECRET, process.env.BOT_SECRET);

const { limit } = new Ratelimit({
	redis: kv,
	limiter: Ratelimit.slidingWindow(MAX_REQUESTS_PER_MINUTE, "60 s")
});

export async function proxy(request: NextRequest) {
	if (process.env.MAINTENANCE == "1") return NextResponse.json({ error: "Maintenance" }, { status: 503 });

	const api_key = getAPIKey(request);
	if (isUnlimitedKey(api_key)) return NextResponse.next();

	try {
		await Promise.all([limitIP(request), limitAPIKey(request)]);
	} catch (err) {
		if (err instanceof Response) return err as NextResponse;
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/(api/(?!private/).*)"]
};

function limitIP(request: NextRequest) {
	const ip_address = getIP(request);
	if (ip_address) return checkLimit(ip_address);
}
function limitAPIKey(request: NextRequest) {
	const api_key = getAPIKey(request);
	if (api_key) return checkLimit(api_key);
}
async function checkLimit(id: string) {
	const limited = await limit(id);
	if (!limited.success) throw NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
}

function isUnlimitedKey(key?: string) {
	if (!key) return false;
	if (unlimited_keys.find(end => key.endsWith(end))) return true;
}

function getIP(request: NextRequest) {
	const forwarded = request.headers.get("x-forwarded-for");
	if (forwarded) return forwarded.split(",")[0];
	return (
		request.headers.get("x-real-ip") ||
		request.headers.get("x-client-ip") ||
		request.headers.get("x-remote-ip") ||
		request.headers.get("x-remote-addr") ||
		request.headers.get("x-originating-ip") ||
		request.headers.get("x-host") ||
		request.headers.get("x-forwared") ||
		request.headers.get("x-cluster-client-ip") ||
		request.headers.get("forwarded-for") ||
		request.headers.get("forwarded") ||
		request.headers.get("client-ip") ||
		request.headers.get("cf-connecting-ip") ||
		request.headers.get("fastly-client-ip") ||
		request.headers.get("akamai-origin-hop") ||
		request.headers.get("true-client-ip")
	);
}
function getAPIKey(request: NextRequest) {
	const authHeader = request.headers.get("authorization");
	return authHeader?.replace("Bearer ", "");
}
