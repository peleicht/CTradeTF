"use server";

import { DEFAULT_WITHDRAWAL_LIMIT } from "@/api/config";
import { validate } from "@/lib/server";
import { validateJWTSC } from "@/lib/server/auth";
import { deductUserBalance, initiateAndSendPayout, initiateCryptoPayout, logInitPayout, sendPayout } from "@/lib/server/payments/payouts";
import { getIP, logServerActionError } from "@/lib/server/util";
import { checkPermissions } from "@/lib/shared/user";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import Payout from "@/mongo/Payout";
import { UserDocument } from "@/mongo/User";
import { AutomaticPayoutInfo, AutomaticPayoutInfoSchema } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { crypto_payout_currencies, crypto_payout_networks, CryptoPayoutCurrencies, CryptoPayoutNetworks, PayoutStatus } from "@/types/payout";
import WAValidator from "multicoin-address-validator";

export async function initPayPalPayout(email: string, cents: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.SELLER], [EBans.PAYOUT])) throw "Unauthorized";

		if (!user.emails.includes(email)) throw "Wrong email";
		await checkPayoutAmount(cents, user);

		// create payout
		await initiateAndSendPayout(user.steam_id, "paypal", cents, { paypal_email: email }, false, await getIP());

		return true;
	} catch (err) {
		await logServerActionError("paypal_payout_fail", err);
		if (typeof err == "string") return err;
	}
}

/* crypto payout flow:
- enter amount, address, currency, network
- on crypto init -> lock payout and deposit to kraken -> on kraken received convert -> send to coinbase -> send to user
- buy crypto on spot almost free for higher amounts, $2 flat fee for withdrawal itself
*/

export async function initCryptoPayout(address: string, currency: string, network: string, usd_cents_amount: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.SELLER], [EBans.PAYOUT])) throw "Unauthorized";

		if (!crypto_payout_currencies.includes(currency as CryptoPayoutCurrencies)) throw "Invalid currency";
		if (!crypto_payout_networks.includes(network as CryptoPayoutNetworks)) throw "Invalid network";
		if (!WAValidator.validate(address, currency)) throw "Invalid address";
		await checkPayoutAmount(usd_cents_amount, user);
		if (usd_cents_amount < 100) throw "Amount too low";

		// construct payout
		const payout = await initiateCryptoPayout(
			user.steam_id,
			currency,
			usd_cents_amount,
			{ crypto_currency: currency, crypto_address: address, crypto_network: network },
			true,
			await getIP()
		);

		return payout.toDisplayJSON();
	} catch (err) {
		await logServerActionError("crypto_init_payout_fail", err);
		if (typeof err == "string") return err;
	}
}
export async function confirmCryptoPayout(payout_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.SELLER], [EBans.PAYOUT])) throw "Unauthorized";

		const existing = await Payout.findOne({ _id: payout_id, steam_id: user.steam_id, status: PayoutStatus.UNDER_CONSTRUCTION });
		if (!existing) throw "Payout not found";

		await checkPayoutAmount(existing.amount, user);

		const from_ip_address = (await getIP()) || existing.from_ip_address;
		const payout = await Payout.findOneAndUpdate(
			{ _id: payout_id, steam_id: user.steam_id, status: PayoutStatus.UNDER_CONSTRUCTION },
			{ $set: { status: PayoutStatus.PENDING, timestamp: Date.now(), locked: true, ...(from_ip_address ? { from_ip_address } : {}) } },
			{ new: true }
		);
		if (!payout) throw "Payout not found";

		try {
			await deductUserBalance(user.steam_id, payout.amount);
		} catch (err) {
			await Payout.updateOne({ _id: payout._id, status: PayoutStatus.PENDING }, { $set: { status: PayoutStatus.UNDER_CONSTRUCTION, locked: false } });
			throw err;
		}

		await logInitPayout(user.steam_id, "crypto", payout.amount);

		return await sendPayout(payout);
	} catch (err) {
		await logServerActionError("crypto_payout_fail", err);
		if (typeof err == "string") return err;
		return "Failed to confirm payout. Try again later.";
	}
}

export async function setupAutomaticPayout(info: AutomaticPayoutInfo) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.SELLER], [EBans.PAYOUT])) throw "Unauthorized";

		validate(AutomaticPayoutInfoSchema, info);

		if (info.min_amount && info.min_amount < 0) throw "Invalid min amount";
		if (info.min_balance && info.min_balance < 0) throw "Invalid min balance";

		switch (info.method) {
			case "paypal": {
				if (!user.emails.includes(info.paypal_email!)) throw "Wrong email";
				user.automatic_payout = info;
				break;
			}
			case "crypto": {
				if (!info.crypto_currency || !info.crypto_network || !info.crypto_address) throw "Invalid crypto info";
				if (!crypto_payout_currencies.includes(info.crypto_currency as CryptoPayoutCurrencies)) throw "Invalid currency";
				if (!crypto_payout_networks.includes(info.crypto_network as CryptoPayoutNetworks)) throw "Invalid network";
				if (!WAValidator.validate(info.crypto_address, info.crypto_currency)) throw "Invalid address";

				user.automatic_payout = info;
				break;
			}
			case "keys": {
				if (!info.max_key_price || info.max_key_price < 0) throw "Invalid key price";
				user.automatic_payout = info;
				break;
			}
			default:
				throw "Invalid type";
		}

		await user.save();

		const min_balance_text = info.min_balance ? ` | min balance ${formatCentsToDollar(info.min_balance)}` : "";
		const min_amount_text = info.min_amount ? ` | min amount ${formatCentsToDollar(info.min_amount)}` : "";
		const max_key_price_text = info.max_key_price ? ` | max key price ${formatCentsToDollar(info.max_key_price)}` : "";
		Logs.log(user.steam_id, "init_auto_payout", `${info.method.toUpperCase()}${min_balance_text}${min_amount_text}${max_key_price_text}`, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("paypal_payout_fail", err);
	}
}

export async function deleteAutomaticPayout() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		user.automatic_payout = undefined;
		await user.save();

		Logs.log(user.steam_id, "delete_auto_payout", "", ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("delete_auto_payout_fail", err);
	}
}

export async function checkPayoutAmount(amount: number, user: UserDocument, check_limit = true) {
	if (isNaN(amount) || typeof amount != "number") throw "Invalid amount";
	if (amount % 1 !== 0) throw "Cent amount must be a whole number";
	if (amount < 100) throw "Amount too low";
	if (amount > 1000000) throw "Amount too high";
	if (amount > user.balance) throw "Insufficient balance";
	if (user.bought_balance && amount > user.balance - user.bought_balance) {
		throw "Cannot use bought balance for payout (max " + formatCentsToDollar(user.balance - user.bought_balance, false) + ")";
	}

	if (check_limit) {
		// check daily limit
		const last_day_payouts = await Payout.find({
			steam_id: user.steam_id,
			status: { $in: [PayoutStatus.PENDING, PayoutStatus.SENT, PayoutStatus.SENDING] },
			timestamp: { $gt: Date.now() - 1000 * 60 * 60 * 24 }
		});
		const last_day_amount = last_day_payouts.reduce((acc, payout) => acc + payout.amount, 0);
		const withdrawal_limit = user.withdrawal_limit || DEFAULT_WITHDRAWAL_LIMIT;
		if (last_day_amount + amount > withdrawal_limit) throw "Daily withdrawal limit of " + formatCentsToDollar(withdrawal_limit) + " exceeded. Try again tomorrow.";
	}
}
