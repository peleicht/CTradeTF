import { getUserInfo } from "@/api/controllers/users";
import { validateAPIKey } from "@/lib/server/auth";
import { handleAPIError, makeAPIError } from "@/lib/server/index";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /user/{steam_id}:
 *   get:
 *     summary: Retrieve user info about a specific user
 *     operationId: getUserInfo
 *     parameters:
 *       - in: path
 *         name: steam_id
 *         schema:
 *           type: string
 *         required: true
 *         description: The steam_id of the user
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserInfo'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ steam_id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await validateAPIKey(request);

		const info = await getUserInfo(params.steam_id);
		if (!info) return makeAPIError("User not found", 404);

		return NextResponse.json(info);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
