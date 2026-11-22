"use server";

import { REFERRAL_TIME } from "@/api/config";
import { validateJWT } from "@/lib/server/auth";
import { initThirdPartyPayment } from "@/lib/server/payments";
import { getIP, logServerActionError } from "@/lib/server/util";
import { checkPermissions } from "@/lib/shared/user";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import PendingSale from "@/mongo/PendingSale";
import { crypto_types, CryptoType, IPendingSale, PaymentMethod } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import mongoose from "mongoose";
import { redirect } from "next/navigation";

/**
 * Initiate the process of adding balance to the user's account. Redirects to the payment gateway.
 * @param amount
 * @param payment_method
 * @returns
 */
export async function addBalance(amount: number, payment_method: PaymentMethod, crypto_type?: CryptoType) {
	let redirect_url: string = "";

	try {
		if (payment_method == "balance" || payment_method == "keys") throw new Error("Cannot add balance like that?? cmon");
		if (payment_method == "crypto" && (!crypto_type || !crypto_types.includes(crypto_type))) throw new Error("Invalid crypto type");
		const invalid = customAmountInvalid(amount / 100);
		if (invalid) throw invalid;

		const user = await validateJWT();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, undefined, [EBans.BUYING])) {
			Logs.log(user.steam_id, "checkout_fail", "banned", ELogLevel.WARN);
			throw "You are banned from buying items";
		}

		const pending_sale: IPendingSale = {
			_id: new mongoose.Types.ObjectId(),
			buyer: user.steam_id,
			cents: amount,
			auto_withdraw: false,
			status: "open",
			timestamp: Date.now(),
			items: [
				{
					ids: [crypto.randomUUID()],
					sku: "ctrade_balance_" + amount,
					price_per_item: amount,
					seller: "system",
					item: {
						name: formatCentsToDollar(amount) + " Site Balance"
					}
				}
			],
			payment: {
				method: payment_method,
				from_balance: 0,
				crypto_type
			},
			from_ip_address: await getIP()
		};

		// referral bonus
		if (user.referred_by && amount >= 50 && user.createdAt.getTime() > Date.now() - REFERRAL_TIME) {
			pending_sale.referral = {
				steam_id: user.referred_by,
				cents: Math.round(amount * 0.01) // 1% of the sale value
			};
		}

		// construct payment
		const { payment_id, redirect_url: external_redirect_url, payment_data } = await initThirdPartyPayment(pending_sale, user);

		// finish up pending sale
		pending_sale.payment.payment_id = payment_id;
		pending_sale.payment.payment_data = payment_data;

		Logs.log(user.steam_id, "checkout", `${formatCentsToDollar(pending_sale.cents)} ${pending_sale.payment.method} ${pending_sale._id?.toString()}`, ELogLevel.INFO);

		if (["cashapp", "afterpay"].includes(pending_sale.payment.method)) pending_sale.payment.method = "card";

		await PendingSale.create([pending_sale]);

		// redirect to payment gateway
		redirect_url = external_redirect_url;
	} catch (err) {
		await logServerActionError("fund_checkout_fail", err);
		return "Failed to complete checkout";
	}

	if (!redirect_url) return "Failed to complete checkout";

	redirect(redirect_url);
}

function customAmountInvalid(amount: number) {
	if (!amount || isNaN(amount)) return "Invalid amount.";

	if (amount < 5) return "Minimum amount is $5.";
	if (amount > 100000) return "Maximum amount is $100.000.";

	if (amount % 1 !== 0) return "Must be a whole number.";
}
