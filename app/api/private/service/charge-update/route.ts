import { getIP } from "@/lib/server";
import Logs from "@/mongo/Logs";
import User from "@/mongo/User";
import { NextRequest, NextResponse } from "next/server";
import { Stripe } from "stripe";
import stripe_ip_addresses from "../order-update/stripe_ips";
import Sale from "@/mongo/Sale";
import { waitFor } from "@/lib/shared/util";
import ELogLevel from "@/types/enums/ELogLevel";
import stripe from "@/lib/server/payments/stripe";
import { namesMatch } from "@/lib/server/account_checks";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
	let payload: string | undefined = undefined;
	try {
		// verify stripe
		const request_ip = await getIP();
		if (process.env.NODE_ENV == "production" && (!request_ip || !stripe_ip_addresses.includes(request_ip))) {
			Logs.log("system", "stripe_invalid_ip", request_ip, ELogLevel.ERROR);
			throw "Invalid IP " + request_ip;
		}

		const sig = request.headers.get("stripe-signature");
		if (!sig) throw "No signature";

		payload = await request.text();

		const event = stripe.getStripe().webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_CHARGE_SECRET);

		// handle event
		const charge = event.data.object as Stripe.Charge;

		const steam_id = charge.metadata.steam_id;
		const sale_id = charge.metadata.id;
		const customer_name = charge.billing_details.name;
		const transaction_id = charge.balance_transaction as string | undefined;
		if (!steam_id || !sale_id) throw "Missing data";

		const promises: Promise<any>[] = [];
		if (customer_name) promises.push(updateKnownNames(steam_id, customer_name));
		if (transaction_id && event.type == "charge.updated") promises.push(fillThirdPartyFee(sale_id, transaction_id));

		await Promise.all(promises);
	} catch (e) {
		Logs.log("system", "stripe_charge_event_error", e + " - " + payload, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}

async function updateKnownNames(steam_id: string, customer_name: string) {
	const user = await User.getUserBySteamId(steam_id);
	if (user) {
		if (customer_name && !user.risk_rating?.customer_names?.find(name => namesMatch(name, customer_name))) {
			if (!user.risk_rating) user.risk_rating = { value: 0, last_check: 0 };
			if (!user.risk_rating.customer_names) user.risk_rating.customer_names = [];
			user.risk_rating.customer_names.push(customer_name);
			if (user.risk_rating.customer_names.length > 1) {
				if (!user.risk_rating) user.risk_rating = { value: 0, last_check: 0 };
				user.risk_rating.value += user.risk_rating!.customer_names!.length ?? 0;
				user.risk_rating.bad = { ...user.risk_rating.bad, customer_names: user.risk_rating.customer_names };
				user.markModified("risk_rating.bad");
			}
			await user.save();
		}
	}

	return user;
}

async function fillThirdPartyFee(sale_id: string, transaction_id: string, attempt = 0) {
	const sale = await Sale.findById(sale_id);
	if (!sale) {
		if (attempt == 0) {
			await waitFor(20);
			return fillThirdPartyFee(sale_id, transaction_id, 1);
		}
		throw "Sale not found " + sale_id;
	}
	if (sale.payment.third_party_fee) return;

	const transaction = await stripe.getStripe().balanceTransactions.retrieve(transaction_id);
	if (!transaction) throw "Transaction not found " + transaction_id;
	if (!transaction.fee) throw "No fee for transaction " + transaction_id;

	sale.payment.third_party_fee = transaction.fee;

	return await sale.save();
}
