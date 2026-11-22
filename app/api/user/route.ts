import { handleAPIError } from "@/lib/server/index";
import { validateAPIKey } from "@/lib/server/auth";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * /user:
 *   get:
 *     summary: Retrieve user info about yourself
 *     operationId: getMyUserInfo
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: A successful response
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PersonalUserInfo'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);

		return NextResponse.json(user.toPersonalUserInfo());
	} catch (err) {
		return handleAPIError(err, request);
	}
}
