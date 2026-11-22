import { getUserListings } from "@/api/controllers/listings";
import { handleAPIError } from "@/lib/server";
import { validateJWTSC } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 10;

/**
 * Gets all listings for a user.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ steam_id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const user = await validateJWTSC();

		const page = parseInt(request.nextUrl.searchParams.get("page") || "0");

		return await getUserListings(params.steam_id, page, hasRole(user, ERoles.MODERATOR), true);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
