import { RETURN_LISTINGS_USER_COUNT_API } from "@/api/config";
import { getUserListingsOpt } from "@/api/controllers/listings";
import { handleAPIError, makeAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import User from "@/mongo/User";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

/**
 * @openapi
 * /listings/user/{steam_id}:
 *   get:
 *     summary: Retrieve listings for a specific user
 *     operationId: getUserListings
 *     description: >
 *       Returns listings for the given user.
 *     parameters:
 *       - in: path
 *         name: steam_id
 *         schema:
 *           type: string
 *         required: true
 *         description: The steam_id of the user
 *       - in: query
 *         name: last_group
 *         schema:
 *           type: string
 *         required: false
 *         description: The last_group value of the previous request, for paging.
 *     tags:
 *       - Listings
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserListings'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       404:
 *         description: User not found, or their listings are hidden.
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ steam_id: string; page?: number }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await validateAPIKey(request);

		const searchParams = request.nextUrl.searchParams;
		const steam_id = params.steam_id;
		const last_group = decodeURIComponent(searchParams.get("last_group") || "");

		const user = await User.getUserBySteamId(steam_id);
		if (!user || user.hide_display_name) return makeAPIError("User not found", 404);

		return await getUserListingsOpt(steam_id, last_group, false, true, RETURN_LISTINGS_USER_COUNT_API);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
