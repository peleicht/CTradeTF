import { RETURN_SALES_COUNT } from "@/api/config";
import { handleAPIError, validate } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import Payout from "@/mongo/Payout";
import { PayoutSearch, PayoutSearchResult, PayoutSearchSchema, PayoutStatus } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const filters = (await request.json()) as PayoutSearch;
		validate(PayoutSearchSchema, filters);

		const payouts = await Payout.search(
			user.steam_id,
			undefined,
			[PayoutStatus.PENDING, PayoutStatus.FAILED, PayoutStatus.PENDING, PayoutStatus.SENT, PayoutStatus.SENDING],
			undefined,
			undefined,
			filters.timestamp,
			filters.page,
			RETURN_SALES_COUNT
		);

		const result: PayoutSearchResult = {
			payouts,
			more: payouts.length >= RETURN_SALES_COUNT
		};

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
