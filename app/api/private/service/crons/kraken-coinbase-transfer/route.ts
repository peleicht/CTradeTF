import { DAY, KRAKEN_COINBASE_TRANSFER_FEE_CENTS, MIN_KRAKEN_SEND_AMOUNT } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import kraken from "@/lib/server/payments/kraken";
import { samePriceAmount } from "@/lib/server/trades";
import { formatCentsToDollar, waitFor } from "@/lib/shared/util";
import InternalTransfer, { EInternalTransferType } from "@/mongo/InternalTransfers";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		let balances = await kraken.getBalances();
		let usd_cent_balance = balances.ZUSD * 100;

		// mark bank-kraken transfers as successful
		if (usd_cent_balance > 1000) {
			const transfers = await InternalTransfer.find({ type: EInternalTransferType.BANK_KRAKEN, status: "sent" }, undefined, { sort: { createdAt: 1 } });

			const arrived_transfer = transfers.find(transfer => samePriceAmount(usd_cent_balance, transfer.cents));
			if (arrived_transfer) {
				await arrived_transfer.updateOne({ status: "success" });
			} else {
				let leftover_usd_cent_balance = usd_cent_balance;
				for (const transfer of transfers) {
					if (leftover_usd_cent_balance >= transfer.cents) {
						await transfer.updateOne({ status: "success" });
						leftover_usd_cent_balance -= transfer.cents;
					}
				}
			}

			// assume old transfers were successful
			await InternalTransfer.updateMany({ type: EInternalTransferType.BANK_KRAKEN, status: "sent", sent_at: { $lt: Date.now() - DAY * 3 } }, { status: "success" });
		}

		// convert usd to usdc
		if (usd_cent_balance > MIN_KRAKEN_SEND_AMOUNT * 0.6) {
			const result = await kraken.makeUSDConversionOrder("USDC", usd_cent_balance);
			if (result.error.length > 0) throw new Error(result.error[0]);

			Logs.log("system", "kraken_convert_to_usdc", `Converted ${formatCentsToDollar(usd_cent_balance)} to USDC`, ELogLevel.VERBOSE);
			await waitFor(10); // wait for conversion to complete
		}

		// send to coinbase
		balances = await kraken.getBalances();
		const usdc_balance_cents = balances.USDC * 100;
		if (usdc_balance_cents >= MIN_KRAKEN_SEND_AMOUNT) {
			// transfer to coinbase if we have more than minimum amount (minus some tolerance for fees/rounding)
			const send_amount = usdc_balance_cents - 100;
			const r = await kraken.transferToCoinbase(send_amount);
			if (r.error.length > 0) throw new Error(r.error[0]);

			await Logs.log("system", "kraken_transfer_to_coinbase", `Sent ${formatCentsToDollar(send_amount)} to Coinbase`, ELogLevel.VERBOSE);

			await InternalTransfer.create({
				type: EInternalTransferType.KRAKEN_COINBASE,
				cents: send_amount,
				fee_cents: KRAKEN_COINBASE_TRANSFER_FEE_CENTS,
				sent_at: Date.now(),
				status: "success",
				details: r
			});
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
