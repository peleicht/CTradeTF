import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import { initiateAndSendPayout } from "@/lib/server/payments/payouts";
import User from "@/mongo/User";
import { IUser } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const users = await User.find({
			"automatic_payout.method": { $in: ["paypal", "crypto"] },
			balance: { $gt: 0 },
			$expr: {
				$gt: ["$balance", { $add: ["$automatic_payout.min_balance", "$automatic_payout.min_amount"] }]
			}
		});

		for (let user of users) {
			const amount = calculatePayoutAmount(user);
			if (amount <= 0) continue;

			if (user.automatic_payout!.method == "paypal") {
				await initiateAndSendPayout(user.steam_id, "paypal", amount, { paypal_email: user.automatic_payout!.paypal_email! }, true);
			} else if (user.automatic_payout!.method == "crypto") {
				await initiateAndSendPayout(
					user.steam_id,
					"crypto",
					amount,
					{
						crypto_currency: user.automatic_payout!.crypto_currency!,
						crypto_network: user.automatic_payout!.crypto_network!,
						crypto_address: user.automatic_payout!.crypto_address!
					},
					true
				);
			} else {
				throw "Invalid payout method";
			}
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

function calculatePayoutAmount(user: IUser) {
	let out_balance = user.balance;
	if (user.automatic_payout?.min_balance) out_balance = user.balance - user.automatic_payout!.min_balance;

	if (user.automatic_payout?.min_amount && out_balance < user.automatic_payout.min_amount) return 0;

	return out_balance;
}
