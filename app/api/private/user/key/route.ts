import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Gets the user's API key prefix.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT(request);

		const prefix = user.api_key?.prefix;

		return NextResponse.json({ prefix });
	} catch (err) {
		return handleAPIError(err, request);
	}
}
