import { getUserListings } from "@/api/controllers/listings";
import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Gets all listings for the currently logged in user.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWTUserless();

		const page = parseInt(request.nextUrl.searchParams.get("page") || "0");

		return await getUserListings(user.steam_id, page, true, true);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
