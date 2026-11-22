"use server";

import { logServerActionError, sendEmailUpdateEmail } from "@/lib/server";
import { validateJWTSC } from "@/lib/server/auth";
import { hasBan } from "@/lib/shared/user";
import { domain } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import { validateEmail, validateTradeURL } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";

export async function generateApiKey() {
	const user = await validateJWTSC();
	if (!user) throw "Invalid user";
	if (hasBan(user, EBans.API)) throw "Banned from API";

	const key = await user.registerAPIKey();

	Logs.log(user.steam_id, "api_key");

	return key;
}

export async function deleteApiKey() {
	const user = await validateJWTSC();
	if (!user) throw "Invalid user";

	await user.deleteAPIKey();

	Logs.log(user.steam_id, "api_key_delete");
}

export async function updateTradeURL(trade_url?: string) {
	const user = await validateJWTSC();
	if (!user) throw "Invalid user";

	if (!validateTradeURL(trade_url, user.steam_id)) throw "Invalid trade URL";

	user.trade_url = trade_url;
	user.warnings = [];
	await user.save();

	Logs.log(user.steam_id, "trade_url", trade_url, ELogLevel.INFO);

	if (trade_url) {
		fetch(domain() + "/api/private/service/async-trade-url-check?steam_id=" + user.steam_id, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.CRON_SECRET}`,
				"Content-Type": "application/json"
			}
		}).catch();
	}
}
export async function sellerNameHidden() {
	try {
		const user = await validateJWTSC();
		if (!user) return false;

		return user.hide_display_name;
	} catch (err) {
		await logServerActionError("seller_name_shown_fail", err, ELogLevel.WARN);
		return false;
	}
}
export async function changeSellerNameVisibility(hidden: boolean) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		user.hide_display_name = hidden;
		await user.save();

		Logs.log(user.steam_id, "seller_name", hidden ? "hidden" : "visible", ELogLevel.VERBOSE);
		return true;
	} catch (err) {
		await logServerActionError("seller_name_change_fail", err, ELogLevel.WARN);
		return false;
	}
}

export async function kickSessions() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		user.kick_session_before = Date.now();
		await user.save();

		Logs.log(user.steam_id, "kick_sessions");
		return true;
	} catch (err) {
		await logServerActionError("kick_sessions_fail", err, ELogLevel.WARN);
		return false;
	}
}

/**
 * Initiate an email update, sending a confirmation email to the new email
 * @param email
 * @returns
 */
export async function addEmail(email: string) {
	try {
		const user = await validateJWTSC();
		if (!user) return "Invalid user";

		if (!email || !validateEmail(email)) return "Invalid email";
		if (user.emails.includes(email)) return "Email already added";

		const token = await sendEmailUpdateEmail(email, user.username);
		if (!token) {
			Logs.log(user.steam_id, "email_update_fail", undefined, ELogLevel.WARN);
			return "Failed to send email";
		}

		user.pending_email = { email, token };
		await user.save();

		Logs.log(user.steam_id, "email_update_init", email, ELogLevel.INFO);
	} catch (err) {
		await logServerActionError("email_update_fail", email + " " + err);
		return "Failed to send email";
	}
}
export async function removeEmail(email: string) {
	try {
		const user = await validateJWTSC();
		if (!user) return "Invalid user";

		if (!email || !user.emails.includes(email)) return "Invalid email";
		if (email == user.emails[0]) return "Cannot remove primary email";

		user.emails = user.emails.filter(e => e != email);
		await user.save();

		Logs.log(user.steam_id, "email_remove", email, ELogLevel.INFO);
	} catch (err) {
		await logServerActionError("email_update_fail", email + " " + err);
		return "Failed to remove email";
	}
}
export async function makeEmailPrimary(email: string) {
	try {
		const user = await validateJWTSC();
		if (!user) return "Invalid user";

		if (!email || !user.emails.includes(email)) return "Invalid email";
		if (email == user.emails[0]) return "Email already primary";

		user.emails = user.emails.filter(e => e != email);
		user.emails.unshift(email);
		await user.save();

		Logs.log(user.steam_id, "email_primary", email, ELogLevel.INFO);
	} catch (err) {
		await logServerActionError("email_primary_fail", email + " " + err);
		return "Failed to make email primary";
	}
}

/**
 * Finish the email update process, updating the users email
 * @param token
 * @returns
 */
export async function confirmUpdateEmail(token: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		const email = user.pending_email?.email;
		if (!email) {
			if (user.emails) return user.emails[0];
			throw "No pending email";
		}

		if (token != user.pending_email?.token) throw "Invalid token";

		user.emails.push(email);
		user.pending_email = undefined;
		await user.save();

		Logs.log(user.steam_id, "email_update", email, ELogLevel.INFO);

		return email;
	} catch (err) {
		await logServerActionError("email_update_fail", token + " " + err, ELogLevel.WARN);
		return false;
	}
}

export async function generateNewReferralCode() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";

		return await user.generateNewReferralCode();
	} catch (err) {
		await logServerActionError("referral_code_fail", err, ELogLevel.WARN);
		return false;
	}
}
