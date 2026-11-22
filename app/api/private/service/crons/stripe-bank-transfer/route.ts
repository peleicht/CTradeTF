import { DAY, MIN_STRIPE_BALANCE, MIN_STRIPE_PAYOUT_AMOUNT } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import stripe from "@/lib/server/payments/stripe";
import { formatCentsToDollar } from "@/lib/shared/util";
import InternalTransfer, { EInternalTransferType } from "@/mongo/InternalTransfers";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const balance = await stripe.getBalance(false);
		if (!balance) return NextResponse.json({});

		const payout_balance = balance - MIN_STRIPE_BALANCE;
		if (payout_balance < MIN_STRIPE_PAYOUT_AMOUNT) return NextResponse.json({});

		const payout = await stripe.makePayout(payout_balance);

		await InternalTransfer.create({
			type: EInternalTransferType.STRIPE_BANK,
			cents: payout_balance,
			details: {
				payout
			}
		});

		Logs.log("system", "stripe_bank_transfer", formatCentsToDollar(payout_balance), ELogLevel.VERBOSE);

		// delete transfers older than 1 working day (assumed completion time)
		await InternalTransfer.deleteMany({
			type: EInternalTransferType.STRIPE_BANK,
			sent_at: { $lt: getOneWorkingDayAgoTimestamp() }
		});

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

function getOneWorkingDayAgoTimestamp() {
	let cutoff = new Date();
	let workingDaysRemaining = 1;

	while (workingDaysRemaining > 0) {
		cutoff = new Date(cutoff.getTime() - DAY);

		const day = cutoff.getDay();
		if (day !== 0 && day !== 6) workingDaysRemaining--;
	}

	return cutoff.getTime();
}
