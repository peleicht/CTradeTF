import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import SupportTicket from "@/mongo/SupportTicket";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const tickets = await SupportTicket.getSupportTickets(user.steam_id);

		return NextResponse.json(tickets);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
