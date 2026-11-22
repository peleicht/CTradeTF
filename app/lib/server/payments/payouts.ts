import { CRYPTO_KRAKEN_CONVERSION_FEE, CRYPTO_PAYOUT_FEE, PAYPAL_PAYOUT_FEE } from "@/api/config";
import { checkPermissions } from "@/lib/shared/user";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import Payout, { PayoutDocument } from "@/mongo/Payout";
import User from "@/mongo/User";
import { CryptoPayoutInfo, IPayout, PayoutMethod, PayoutStatus, payout_methods } from "@/types";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import coinbase, { makeCoinbasePayout } from "./coinbase";
import kraken from "./kraken";
import paypal from "./paypal";

export async function initiateAndSendPayout(
	steam_id: string,
	method: PayoutMethod,
	cents: number,
	info: IPayout["info"],
	log_auto_init = false,
	from_ip_address?: string
) {
	const payout = await initiatePayout(steam_id, method, cents, info, log_auto_init, from_ip_address);
	await sendPayout(payout);
	return payout;
}

export async function initiatePayout(
	steam_id: string,
	method: PayoutMethod,
	cents: number,
	info?: IPayout["info"],
	log_auto_init = false,
	from_ip_address?: string
) {
	const user = await User.getUserBySteamId(steam_id);
	if (!user) throw "User not found";
	if (!checkPermissions(user, [ERoles.SELLER], [EBans.PAYOUT])) throw "Unauthorized";
	if (cents <= 0) throw "Invalid amount";
	if (user.balance < cents) throw "Insufficient balance";

	if (!payout_methods.includes(method) || method == "bank_transfer") throw "Invalid payout method";

	await deductUserBalance(user.steam_id, cents);

	let payout: PayoutDocument;

	try {
		if (method == "paypal") {
			if (!info || !("paypal_email" in info)) throw "Missing PayPal email";
			payout = await initiatePaypalPayout(user.steam_id, info.paypal_email, cents, from_ip_address);
		} else if (method == "crypto") {
			if (!info || !("crypto_currency" in info)) throw "Missing crypto currency";
			payout = await initiateCryptoPayout(user.steam_id, info.crypto_currency, cents, info, false, from_ip_address);
		} else {
			throw "Invalid payout method";
		}
	} catch (err) {
		await User.updateOne({ steam_id: user.steam_id }, { $inc: { balance: cents } });
		throw err;
	}

	await logInitPayout(user.steam_id, method, cents, log_auto_init);

	return payout;
}
async function initiatePaypalPayout(steam_id: string, email: string, amount: number, from_ip_address?: string) {
	const fee = Math.floor(amount * PAYPAL_PAYOUT_FEE);

	const known_payout = await Payout.findOneAndUpdate(
		{ steam_id, email, status: PayoutStatus.PENDING, locked: false },
		{ $inc: { amount, fee }, ...(from_ip_address ? { $set: { from_ip_address } } : {}) },
		{ new: true }
	);
	if (known_payout) return known_payout;

	return Payout.create({
		steam_id,
		email,
		amount,
		fee,
		method: "paypal",
		timestamp: Date.now(),
		info: { paypal_email: email },
		...(from_ip_address ? { from_ip_address } : {})
	});
}
export async function initiateCryptoPayout(
	steam_id: string,
	currency: string,
	cents: number,
	info: CryptoPayoutInfo,
	under_construction = false,
	from_ip_address?: string
) {
	const converted_currency_estimate = await kraken.makeConversionEstimate(currency, cents);
	if (!converted_currency_estimate) throw "Failed to estimate total amount. Try again later.";

	const fee = Math.floor(cents * CRYPTO_PAYOUT_FEE);
	const crypto_fee = await kraken.makeConversionEstimate(currency, fee);

	const kraken_fee = Math.floor(cents * CRYPTO_KRAKEN_CONVERSION_FEE);

	return Payout.create({
		steam_id: steam_id,
		amount: cents,
		currency,
		fee,
		third_party_fee: kraken_fee,
		method: "crypto",
		status: under_construction ? PayoutStatus.UNDER_CONSTRUCTION : PayoutStatus.PENDING,
		timestamp: Date.now(),
		locked: false,
		info: {
			crypto_currency: currency,
			crypto_network: info.crypto_network,
			crypto_address: info.crypto_address,
			converted_currency_estimate,
			fee_estimate: crypto_fee
		},
		...(from_ip_address ? { from_ip_address } : {})
	});
}

/**
 * Send multiple payouts. Batches PayPal payouts together into a single batch payout.
 */
export async function sendAllPayouts() {
	const paypal_candidates = await Payout.find({ method: "paypal", status: PayoutStatus.PENDING, locked: { $ne: true } }, undefined, { sort: { timestamp: 1 } });
	const paypal_claimed: PayoutDocument[] = [];
	for (const payout of paypal_candidates) {
		const claimed = await claimPayoutForSend(payout._id);
		if (claimed) paypal_claimed.push(claimed);
	}
	if (paypal_claimed.length > 0) {
		const result = await paypal.makePayouts(paypal_claimed);
		if (result.retry) {
			await Payout.updateMany(
				{ _id: { $in: paypal_claimed.map(p => p._id) }, status: PayoutStatus.SENDING },
				{ $set: { status: PayoutStatus.PENDING, locked: false } }
			);
		}
	}

	await Payout.updateMany({ method: "crypto", status: PayoutStatus.PENDING, locked: false }, { locked: true });
	const crypto_payouts = await Payout.find({ method: "crypto", status: PayoutStatus.PENDING, locked: true }, undefined, { sort: { timestamp: 1 } });
	if (crypto_payouts.length === 0) return;

	let coinbase_balance = await coinbase.getBalance();
	for (let crypto_payout of crypto_payouts) {
		const converted_currency_estimate = (crypto_payout.info! as CryptoPayoutInfo).converted_currency_estimate!;
		if (coinbase_balance < converted_currency_estimate) continue;

		await sendPayout(crypto_payout);
		coinbase_balance -= converted_currency_estimate; // track balance since balance might not update immediately (crypto transactions might take a bit)
	}
}

export async function sendPayout(payout: PayoutDocument) {
	const claimed = await claimPayoutForSend(payout._id);
	if (!claimed) {
		const current = await Payout.findById(payout._id);
		return Boolean(current && [PayoutStatus.SENDING, PayoutStatus.SENT].includes(current.status));
	}

	if (claimed.method === "paypal") {
		const result = await paypal.makePayouts([claimed]);
		if (result.retry) {
			await Payout.updateOne({ _id: claimed._id, status: PayoutStatus.SENDING }, { $set: { status: PayoutStatus.PENDING, locked: false } });
		}
		return Boolean(result.data);
	}

	if (claimed.method === "crypto") return Boolean(await makeCoinbasePayout(claimed));

	throw "Invalid payout method";
}

function claimPayoutForSend(payout_id: PayoutDocument["_id"]) {
	return Payout.findOneAndUpdate(
		{ _id: payout_id, status: PayoutStatus.PENDING },
		{ $set: { status: PayoutStatus.SENDING, locked: true } },
		{ new: true }
	);
}

export async function deductUserBalance(steam_id: string, cents: number) {
	const result = await User.updateOne({ steam_id, balance: { $gte: cents } }, { $inc: { balance: -cents } });
	if (result.matchedCount === 0) throw "Insufficient balance";
}

export async function logInitPayout(steam_id: string, method: PayoutMethod, cents: number, log_auto_init = false) {
	await Logs.log(steam_id, "init_payout", `${method.toUpperCase()} ${formatCentsToDollar(cents)}`);
	if (log_auto_init) await Logs.log("system", "auto_init_payout", `${method.toUpperCase()} ${formatCentsToDollar(cents)} ${steam_id}`);
}
