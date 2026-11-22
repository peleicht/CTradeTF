import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { RETURN_TRANSACTIONS_COUNT } from "@/lib/shared/config";
import { hasRole } from "@/lib/shared/user";
import Payout from "@/mongo/Payout";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const steam_id = params.get("user")?.trim();
		const method = params.get("method")?.split(",");
		const status = params
			.get("status")
			?.split(",")
			.map(s => Number(s));
		const min_amount = Number(params.get("min_amount"));
		const max_amount = Number(params.get("max_amount"));
		const timestamp = Number(params.get("timestamp"));
		const page = Number(params.get("page")) || 0;

		const payouts = await Payout.search(steam_id, method, status, min_amount, max_amount, timestamp, page, RETURN_TRANSACTIONS_COUNT);

		return NextResponse.json(payouts);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
