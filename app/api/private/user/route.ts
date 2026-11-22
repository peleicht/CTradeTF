import { handleAPIError } from "@/lib/server/index";
import { validateJWT } from "@/lib/server/auth";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Get info aber the current user.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT();

		return NextResponse.json(await user.toPersonalUserInfo());
	} catch (err) {
		return handleAPIError(err, request);
	}
}
