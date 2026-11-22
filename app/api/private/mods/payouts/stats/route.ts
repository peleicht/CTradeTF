import { DAY } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import InternalTransfer from "@/mongo/InternalTransfers";
import Payout from "@/mongo/Payout";
import { DailyPayoutInfo } from "@/types/payout";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const days = Number(params.get("days"));
		const steam_id = params.get("user")?.trim();
		const method = params.get("method")?.split(",");
		const status = params
			.get("status")
			?.split(",")
			.map(s => Number(s));
		const min_amount = Number(params.get("min_amount"));
		const max_amount = Number(params.get("max_amount"));

		if (isNaN(days) || days < 1) throw "Invalid days parameter";

		const daily_payouts = await Payout.getDailyPayoutInfo(days + 1, steam_id, method, status, min_amount || undefined, max_amount || undefined);

		const incomplete_day = new Date(Date.now() - (days + 1) * DAY).toISOString().split("T")[0];
		if (daily_payouts[0]?.date == incomplete_day) {
			daily_payouts.shift();
		}

		if (includeBatchFees(method)) {
			const batch_fees = await InternalTransfer.getDailyBatchFees(days + 1);
			if (batch_fees[0]?.date == incomplete_day) {
				batch_fees.shift();
			}
			mergeBatchFees(daily_payouts, batch_fees);
		}

		return NextResponse.json(daily_payouts);
	} catch (err) {
		return handleAPIError(err, request);
	}
}

function includeBatchFees(methods?: string[]) {
	if (!methods?.length) return true;
	return methods.includes("crypto");
}
function mergeBatchFees(daily_payouts: DailyPayoutInfo[], batch_fees: { date: string; third_party_fees: number }[]) {
	for (const batch of batch_fees) {
		const day = daily_payouts.find(d => d.date === batch.date);
		if (day) {
			day.third_party_fees += batch.third_party_fees;
		} else {
			daily_payouts.push({
				date: batch.date,
				count: 0,
				amount: 0,
				fees: 0,
				third_party_fees: batch.third_party_fees
			});
		}
	}
	daily_payouts.sort((a, b) => a.date.localeCompare(b.date));
}
