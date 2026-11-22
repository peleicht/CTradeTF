import { DAY } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import PendingSale from "@/mongo/PendingSale";
import Sale from "@/mongo/Sale";
import { finished_sale_states, TransactionInfo } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const days = Number(params.get("days"));
		const buyer = params.get("buyer")?.trim();
		const seller = params.get("seller")?.trim();
		const method = params.get("method")?.split(",");
		const status = params.get("status")?.split(",") || finished_sale_states;
		const min_amount = Number(params.get("min_amount"));
		const max_amount = Number(params.get("max_amount"));
		const referred_by = params.get("referred_by")?.trim();

		const [daily_transaction_info, pending_info, total_referral_cents] = await Promise.all([
			Sale.getDailySalesInfo(days + 1, buyer, seller, method, status, min_amount, max_amount, referred_by),
			!status || status.includes("open") ? PendingSale.getDailySalesInfo(buyer, seller, method, min_amount, max_amount, referred_by) : undefined,
			Sale.getReferralCents(days, buyer, seller, method, status, min_amount, max_amount, referred_by)
		]);

		if (pending_info) {
			for (let pinfo of pending_info) {
				const index = daily_transaction_info.findIndex(info => info.date == pinfo.date);
				if (index == -1) {
					daily_transaction_info.unshift(pinfo);
				} else {
					daily_transaction_info[index].count += pinfo.count;
					daily_transaction_info[index].amount += pinfo.amount;
					daily_transaction_info[index].fees += pinfo.fees;
					daily_transaction_info[index].third_party_fees += pinfo.third_party_fees;
				}
			}
		}

		// remove the first day if it's not complete
		if (daily_transaction_info[0]?.date == new Date(Date.now() - (days + 1) * DAY).toISOString().split("T")[0]) {
			daily_transaction_info.shift();
		}

		const result: TransactionInfo = {
			daily_sales: daily_transaction_info,
			total_referral_cents
		};

		return NextResponse.json(result);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
