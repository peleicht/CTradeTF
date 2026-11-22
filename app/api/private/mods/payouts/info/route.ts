import { KEYS_STEAM_ID } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import coinbase from "@/lib/server/payments/coinbase";
import kraken from "@/lib/server/payments/kraken";
import paypal from "@/lib/server/payments/paypal";
import stripe from "@/lib/server/payments/stripe";
import uniwire from "@/lib/server/payments/uniwire";
import { hasRole } from "@/lib/shared/user";
import InternalTransfer, { EInternalTransferType } from "@/mongo/InternalTransfers";
import Payout from "@/mongo/Payout";
import User from "@/mongo/User";
import { PayoutInfo, PayoutStatus } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.ADMIN)) throw makeUnauthorizedAPIError();

		const [
			outstanding_balance,
			pending_payouts,
			coinbase_balance_usdc,
			coinbase_balance_eth,
			stripe_balance,
			paypal_balance,
			uniwire_balance,
			kraken_balances,
			transfer_amounts
		] = await Promise.all([
			User.aggregate([{ $match: { balance: { $ne: 0 }, steam_id: { $ne: KEYS_STEAM_ID } } }, { $group: { _id: null, total: { $sum: "$balance" } } }]),
			Payout.aggregate([{ $match: { status: PayoutStatus.PENDING } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
			coinbase.getBalance("usdc"),
			coinbase.getBalance("eth"),
			stripe.getBalance(),
			paypal.getBalance(),
			uniwire.getUSDCentsBalance(),
			kraken.getBalances(),
			InternalTransfer.aggregate([{ $match: { status: "sent" } }, { $group: { _id: "$type", total: { $sum: "$cents" } } }])
		]);

		return NextResponse.json({
			outstanding_balance: (outstanding_balance[0]?.total || 0) + (pending_payouts[0]?.total || 0),
			coinbase_balance_usdc,
			coinbase_balance_eth,
			stripe_balance,
			paypal_balance,
			uniwire_balance,
			kraken_balance_usd: kraken_balances.ZUSD * 100,
			kraken_balance_usdc: kraken_balances.USDC,
			paypal_bank_transfer: transfer_amounts.find(t => t._id === EInternalTransferType.PAYPAL_BANK)?.total || 0,
			stripe_bank_transfer: transfer_amounts.find(t => t._id === EInternalTransferType.STRIPE_BANK)?.total || 0,
			bank_kraken_transfer: transfer_amounts.find(t => t._id === EInternalTransferType.BANK_KRAKEN)?.total || 0
		} as PayoutInfo);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
