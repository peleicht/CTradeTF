import { DAY } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import paypal from "@/lib/server/payments/paypal";
import { formatCentsToDollar } from "@/lib/shared/util";
import InternalTransfer, { EInternalTransferType } from "@/mongo/InternalTransfers";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const cutoff = getOneWorkingDayAgoTimestamp();

		const [paypal_payouts, existing_transfers] = await Promise.all([
			paypal.getRecentBankPayouts(),
			InternalTransfer.find({ type: EInternalTransferType.PAYPAL_BANK })
		]);

		// save paypal withdrawals that are still in transit and not already stored
		for (const paypal_payout of paypal_payouts) {
			if (paypal_payout.cents <= 0 || !paypal_payout.sent_at || paypal_payout.sent_at < cutoff) continue;

			const existing_transfer = existing_transfers.find(
				t =>
					(paypal_payout.reference && t.details?.reference == paypal_payout.reference) ||
					(t.cents === paypal_payout.cents && t.sent_at === paypal_payout.sent_at)
			);
			if (existing_transfer) continue;

			await InternalTransfer.create({
				type: EInternalTransferType.PAYPAL_BANK,
				cents: paypal_payout.cents,
				sent_at: paypal_payout.sent_at,
				details: { reference: paypal_payout.reference }
			});

			Logs.log("system", "created_paypal_bank_transfer", formatCentsToDollar(paypal_payout.cents), ELogLevel.VERBOSE);
		}

		// delete transfers older than 1 working day (assumed completion time)
		await InternalTransfer.deleteMany({
			type: EInternalTransferType.PAYPAL_BANK,
			sent_at: { $lt: cutoff }
		});

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

/**
 * Tracks paypal bank withdrawals. Deletes saved paypal payouts older than 1 working day.
 */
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
