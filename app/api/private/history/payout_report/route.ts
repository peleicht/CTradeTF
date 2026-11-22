import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import { makePayoutReport } from "@/lib/server/receipts/makePayoutReport";
import { hasRole } from "@/lib/shared/user";
import Payout from "@/mongo/Payout";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const params = request.nextUrl.searchParams;
		const timestamp = parseInt(params.get("timestamp")!);
		if (!timestamp) throw "Invalid timestamp";

		const payout = await Payout.findOne({ timestamp });
		if (!payout || (payout.steam_id != user.steam_id && !hasRole(user, ERoles.MODERATOR))) throw "Payout not found";

		const payout_report = Buffer.from(await makePayoutReport(payout));

		return new NextResponse(payout_report);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
