import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { RETURN_TRANSACTIONS_COUNT } from "@/lib/shared/config";
import { hasRole } from "@/lib/shared/user";
import PendingSale from "@/mongo/PendingSale";
import Sale from "@/mongo/Sale";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const buyer = params.get("buyer")?.trim();
		const seller = params.get("seller")?.trim();
		const method = params.get("method")?.split(",");
		const status = params.get("status")?.split(",");
		const min_amount = Number(params.get("min_amount"));
		const max_amount = Number(params.get("max_amount"));
		const referred_by = params.get("referred_by")?.trim();
		const page = Number(params.get("page")) || 0;

		const [transactions, pending_transactions] = await Promise.all([
			Sale.search(buyer, seller, method, status, min_amount, max_amount, referred_by, page, RETURN_TRANSACTIONS_COUNT),
			page == 0 && (!status || status.includes("open")) ? PendingSale.search(buyer, seller, method, min_amount, max_amount, referred_by) : undefined // might have to page at some point
		]);

		const all_transactions = pending_transactions ? pending_transactions.concat(transactions) : transactions;

		return NextResponse.json({
			sales: all_transactions,
			more: transactions.length >= RETURN_TRANSACTIONS_COUNT
		});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
