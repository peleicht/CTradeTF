"use server";

import { validateJWTSC } from "@/lib/server/auth";
import { logServerActionError } from "@/lib/server/util";
import { hasBan, hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import SupportTicket from "@/mongo/SupportTicket";
import User from "@/mongo/User";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import ETicketState from "@/types/enums/ETicketState";

/**
 * Create a new support ticket
 */
export async function createNewTicket(title: string, message: string, user_steam_id?: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Not logged in";
		if (hasBan(user, EBans.SUPPORT)) throw "Banned from support";

		if (!title || !message) throw "Missing title or message";
		if (user_steam_id && !hasRole(user, ERoles.MODERATOR)) throw "Cannot create ticket for another user";
		if (message.length > 3000) throw "Message too long";

		const new_ticket = new SupportTicket({
			steam_id: user_steam_id || user.steam_id,
			messages: [{ steam_id: user.steam_id, message, timestamp: Date.now() }],
			title
		});

		if (user_steam_id) {
			// If a moderator is creating a ticket for another user, set the unread ticket for that user
			const message_user = await User.findOne({ steam_id: user_steam_id });
			if (!message_user) throw "User not found";
			message_user.unread_support_tickets = new_ticket._id.toString();
			new_ticket.state = ETicketState.ANSWERED;
			await message_user.save();
		} else {
			const existing_open_tickets = await SupportTicket.find({ steam_id: user.steam_id, status: ETicketState.OPEN });
			if (existing_open_tickets.length > 1) throw "Already have open tickets";
		}

		await new_ticket.save();

		Logs.log(user.steam_id, "support_ticket", new_ticket._id.toString(), ELogLevel.INFO);

		return new_ticket._id.toString();
	} catch (err) {
		await logServerActionError("support_ticket_fail", err);
		if (typeof err === "string") throw err;
	}
}
