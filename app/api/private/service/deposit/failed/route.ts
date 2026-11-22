import { handleAPIError } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import sendNotification from "@/lib/server/notifications";
import { DepositFailed } from "@/types";
import { NextRequest, NextResponse } from "next/server";

/**
 * Sends a messages notifying the user of a failed deposit.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		await botAuth(request);

		const failed_deposit = (await request.json()) as DepositFailed;

		await sendNotification({
			steam_id: failed_deposit.steam_id,
			type: "error",
			message: `Failed to deposit ${failed_deposit.amount} items: ${failed_deposit.reason}`
		});

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
