"use server";

import { logServerActionError, sendSellerRegistrationEmail, validate } from "@/lib/server";
import { validateJWTSC } from "@/lib/server/auth";
import sendNotification from "@/lib/server/notifications";
import { hasBan, hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { email as emailCheck, string, pipe } from "valibot";

/**
 * Register a user as a seller
 * @param email
 * @param agree_to_terms
 * @param agree_to_privacy
 * @returns
 */
export async function registerSeller(email: string, agree_to_terms: boolean, agree_to_privacy: boolean) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (hasRole(user, ERoles.SELLER)) redirect("/dashboard");
		if (hasBan(user, EBans.SELLING)) redirect("/");

		if (!email || !agree_to_terms || !agree_to_privacy) return false;
		validate(pipe(string(), emailCheck()), email);

		if (user.emails.includes(email)) {
			sendNotification({
				steam_id: user.steam_id,
				type: "seller_registration",
				message: "You have been registered as a seller!"
			});

			if (!hasRole(user, ERoles.SELLER)) {
				user.roles.push(ERoles.SELLER);
				await user.save();
			}
			redirect("/dashboard");
		}

		let token = user.pending_email?.email == email ? user.pending_email.token : undefined;
		token = await sendSellerRegistrationEmail(email, user.username, token);
		if (!token) {
			Logs.log(user.steam_id, "seller_registration_email_fail", undefined, ELogLevel.WARN);
			return false;
		}

		user.pending_email = { email, token };
		await user.save();

		Logs.log(user.steam_id, "seller_registration_email", email, ELogLevel.VERBOSE);
	} catch (err) {
		if (isRedirectError(err)) throw err;

		await logServerActionError("seller_registration_fail", email + " " + err);
		return false;
	}

	redirect("/sell/confirm");
}
