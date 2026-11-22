import { depositItems } from "@/api/controllers/service";
import { handleAPIError, validate } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import User from "@/mongo/User";
import { Deposit, DepositSchema } from "@/types/orders";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 120;

/**
 * Deposits items into the account of a user. Bot with new items can notify system of new deposits with this endpoint.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		await botAuth(request);

		const deposit: Deposit = await request.json();
		validate(DepositSchema, deposit);

		const user = await User.getUserBySteamId(deposit.steam_id);
		if (!user) throw "Unknown user";
		if (user.steam_id != deposit.steam_id) deposit.steam_id = user.steam_id; // possible alias

		await depositItems(deposit);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
