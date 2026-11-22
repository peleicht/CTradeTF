import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import { sendAllPayouts } from "@/lib/server/payments/payouts";
import Payout from "@/mongo/Payout";
import { PayoutStatus } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		await sendAllPayouts();

		// delete unfinished payouts
		await Payout.deleteMany({ status: PayoutStatus.UNDER_CONSTRUCTION, timestamp: { $lt: new Date(Date.now() - 1000 * 60 * 60).getTime() } });

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
