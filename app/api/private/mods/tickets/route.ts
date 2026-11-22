import { MAX_TICKETS_RETURN } from "@/api/config";
import { handleAPIError, makeUnauthorizedAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import SupportTicket from "@/mongo/SupportTicket";
import ERoles from "@/types/enums/ERoles";
import ETicketState from "@/types/enums/ETicketState";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 60;

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const params = request.nextUrl.searchParams;
		const page = Number(params.get("page")) || 0;
		let state: ETicketState = Number(params.get("state"));
		if (isNaN(state)) state = ETicketState.OPEN;

		const tickets = await SupportTicket.getStateSupportTickets(state, page, MAX_TICKETS_RETURN);

		return NextResponse.json(tickets);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
