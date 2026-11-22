import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT();

		return NextResponse.json(user.automatic_payout || {});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
