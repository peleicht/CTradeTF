import { CLOSE_TICKET_AFTER, LOST_ITEM_EXPIRE_TIME } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import LostItem from "@/mongo/LostItem";
import SupportTicket from "@/mongo/SupportTicket";
import ETicketState from "@/types/enums/ETicketState";
import { NextRequest, NextResponse } from "next/server";

/**
 * Check for pending sales older than EXPIRE_SALES_TIME TODO 500 return?
 */
export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		await Promise.all([closeOldSupportTickets(), deleteOldLostItems()]);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

async function deleteOldLostItems() {
	await LostItem.deleteMany({ timestamp: { $lt: Date.now() - LOST_ITEM_EXPIRE_TIME } });
}

async function closeOldSupportTickets() {
	await SupportTicket.updateMany(
		{
			state: ETicketState.ANSWERED,
			updatedAt: { $lt: Date.now() - CLOSE_TICKET_AFTER }
		},
		{
			state: ETicketState.CLOSED
		}
	);
}
