import { buyItemsWithBalance } from "@/api/controllers/buy";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import User from "@/mongo/User";
import { BuyBody, IUser } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const key_price = await MongoItem.getCheapestItemBySKU("5021;6");
		if (key_price) {
			const current_utc_hour = new Date().getUTCHours();

			const users = await User.find({
				"automatic_payout.method": "keys",
				balance: { $gt: key_price.cents || 0 },
				"automatic_payout.key_purchase_time": current_utc_hour,
				$or: [{ "automatic_payout.max_key_price": { $exists: false } }, { "automatic_payout.max_key_price": { $gte: key_price.cents } }],
				$expr: {
					$gt: ["$balance", { $add: ["$automatic_payout.min_balance", "$automatic_payout.min_amount"] }]
				}
			});

			for (let user of users) {
				const amount = calculatePayoutAmount(user);
				if (amount <= 0) continue;

				const key_amount = Math.floor(amount / key_price.cents);
				if (key_amount <= 0) continue;

				const buy_body: BuyBody = {
					generic_items: [{ sku: "5021;6", amount: key_amount, max_price: user.automatic_payout!.max_key_price ?? 200 }],
					payment_method: "balance",
					auto_withdraw: true
				};

				try {
					const result = await buyItemsWithBalance(buy_body, user, false);
					const bought_key_amount = result?.bought_items.length;

					await Logs.log(user.steam_id, "auto_payout_keys", `KEYS ${formatCentsToDollar(amount)} -> ${bought_key_amount} keys`);
				} catch (err) {
					await Logs.log(user.steam_id, "auto_payout_keys_fail", err, ELogLevel.WARN);
				}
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
