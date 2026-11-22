"use server";

import { validateJWTSC, validateJWTUserlessSC } from "@/lib/server/auth";
import sendNotification from "@/lib/server/notifications";
import { logServerActionError } from "@/lib/server/util";
import { isSupportQueryCategory } from "@/lib/shared/supportQuery";
import { hasBan, hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import SupportQuery, { serializeSupportQuery } from "@/mongo/SupportQuery";
import SupportTicket from "@/mongo/SupportTicket";
import User from "@/mongo/User";
import { ISupportQuery } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import ESupportQueryCategory from "@/types/enums/ESupportQueryCategory";
import ETicketState from "@/types/enums/ETicketState";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * Update the state of a support ticket
 * @param ticket_id
 * @param new_state
 * @returns
 */
export async function updateTicketState(ticket_id: string, new_state: ETicketState) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (hasBan(user, EBans.SUPPORT)) throw "Banned";

		const ticket = await SupportTicket.getSupportTicket(ticket_id);
		if (!ticket) throw "Ticket not found";

		if (!hasRole(user, ERoles.MODERATOR) && user.steam_id != ticket.steam_id) throw "Unauthorized";

		ticket.state = new_state;
		await ticket.save();

		Logs.log(user.steam_id, "update_ticket_state", ticket_id + " " + ETicketState[new_state], ELogLevel.INFO);
	} catch (err) {
		await logServerActionError("update_ticket_state_fail", err);
		return false;
	}

	revalidatePath(`/support/view/${ticket_id}`);
	redirect(`/support/view/${ticket_id}`);
}

/**
 * Add a message to a support ticket
 * @param ticket_id
 * @param formdata
 * @returns
 */
export async function addTicketMessage(ticket_id: string, message: string) {
	try {
		if (!message || !ticket_id) throw "Invalid message or ticket ID";

		const user = await validateJWTUserlessSC();
		if (!user) throw "Invalid user";

		const ticket = await SupportTicket.getSupportTicket(ticket_id);
		if (!ticket || ticket.messages[ticket.messages.length - 1].message == message || (ticket.steam_id != user.steam_id && !hasRole(user, ERoles.MODERATOR))) {
			throw "Invalid message or ticket ID";
		}

		ticket.messages.push({ steam_id: user.steam_id, message, timestamp: Date.now() });

		if (user.steam_id == ticket.steam_id) {
			ticket.state = ETicketState.OPEN;
		} else {
			ticket.state = ETicketState.ANSWERED;
			await Promise.all([
				User.updateOne({ steam_id: ticket.steam_id }, { $set: { unread_support_tickets: ticket_id } }),
				sendNotification({
					steam_id: ticket.steam_id,
					message: "You have received a new message from support.",
					type: "support"
				})
			]);
		}

		await ticket.save();

		Logs.log(user.steam_id, "add_ticket_message", ticket_id, ELogLevel.INFO);
	} catch (err) {
		await logServerActionError("add_ticket_message_fail", `${err} (${ticket_id} | ${message})`);
		return false;
	}

	revalidatePath(`/support/view/${ticket_id}`);
	redirect(`/support/view/${ticket_id}`);
}

export async function createSupportQuery(category: string, question: string, response: string): Promise<ISupportQuery | false> {
	try {
		const trimmed_question = question.trim();
		const trimmed_response = response.trim();
		if (!trimmed_question || !trimmed_response || !isSupportQueryCategory(category)) throw "Invalid question or response";

		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!hasRole(user, ERoles.MODERATOR)) throw "Unauthorized";

		const query = await SupportQuery.addQuery(category as ESupportQueryCategory, trimmed_question, trimmed_response, user.steam_id);
		Logs.log(user.steam_id, "create_support_query", String(query._id), ELogLevel.INFO);
		revalidateTicketViews();
		return serializeSupportQuery(query);
	} catch (err) {
		await logServerActionError("create_support_query_fail", `${err} (${category} | ${question} | ${response})`);
		return false;
	}
}

export async function updateSupportQuery(_id: string, category: string, question: string, response: string): Promise<ISupportQuery | false> {
	try {
		const trimmed_question = question.trim();
		const trimmed_response = response.trim();
		if (!_id || !trimmed_question || !trimmed_response || !isSupportQueryCategory(category)) throw "Invalid question or response";

		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!hasRole(user, ERoles.MODERATOR)) throw "Unauthorized";

		const query = await SupportQuery.updateQuery(_id, category as ESupportQueryCategory, trimmed_question, trimmed_response, user.steam_id);
		if (!query) throw "Query not found";

		Logs.log(user.steam_id, "update_support_query", _id, ELogLevel.INFO);
		revalidateTicketViews();
		return serializeSupportQuery(query);
	} catch (err) {
		await logServerActionError("update_support_query_fail", err);
		return false;
	}
}

export async function deleteSupportQuery(_id: string): Promise<boolean> {
	try {
		if (!_id) throw "Invalid query ID";

		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!hasRole(user, ERoles.MODERATOR)) throw "Unauthorized";

		const deleted = await SupportQuery.deleteQuery(_id);
		if (!deleted) throw "Query not found";

		Logs.log(user.steam_id, "delete_support_query", _id, ELogLevel.INFO);
		revalidateTicketViews();
		return true;
	} catch (err) {
		await logServerActionError("delete_support_query_fail", err);
		return false;
	}
}

function revalidateTicketViews() {
	revalidatePath("/support/view", "layout");
}
