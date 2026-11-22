import { RETURN_LISTINGS_USER_COUNT_API } from "@/api/config";
import { getUserListingsOpt } from "@/api/controllers/listings";
import { checkAPIPermissions, handleAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * @openapi
 * /listings/user:
 *   get:
 *     summary: Retrieve listings for yourself, including unpriced listings
 *     operationId: getMyListings
 *     parameters:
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
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		checkAPIPermissions(user, [ERoles.SELLER], [EBans.SELLING]);

		const searchParams = request.nextUrl.searchParams;
		const last_group = decodeURIComponent(searchParams.get("last_group") || "");

		return await getUserListingsOpt(user.steam_id, last_group, true, true, RETURN_LISTINGS_USER_COUNT_API);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
