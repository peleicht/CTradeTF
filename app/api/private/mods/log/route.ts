import { RETURN_LOGS_COUNT } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import MongoConfig from "@/mongo/MongoConfig";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const page = Number(params.get("page")) || 0;
		const steam_id = params.get("steam_id")?.trim();
		const type = params.get("type")?.trim();
		const levels = params
			.get("level")
			?.split(",")
			.map(l => Number(l)) as ELogLevel[];
		const show_system_logs = params.get("show_system_logs") === "true";
		const start_time = Number(params.get("start_time")) || 0;

		const [logs, last_viewed] = await Promise.all([
			Logs.getRecentLogs(page, RETURN_LOGS_COUNT, steam_id, type, levels, show_system_logs, start_time),
			MongoConfig.getConfig<number>("logs_last_viewed")
		]);

		if (page === 0) await MongoConfig.setConfig("logs_last_viewed", Date.now());

		return NextResponse.json({ logs, last_viewed });
	} catch (err) {
		return handleAPIError(err, request);
	}
}
