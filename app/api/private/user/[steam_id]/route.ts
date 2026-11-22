import { handleAPIError, makeAPIError } from "@/lib/server/index";
import { getUserInfo } from "@/api/controllers/users";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Get info about the user specified by the steam_id.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ steam_id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const info = await getUserInfo(params.steam_id);
		if (!info) return makeAPIError("User not found", 404);

		return NextResponse.json(info);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
