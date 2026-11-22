import { makeUnauthorizedAPIError, handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import User from "@/mongo/User";
import { DBUserInfo } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT(request);
		if (!hasRole(user, ERoles.MODERATOR)) throw makeUnauthorizedAPIError();

		const amounts = await User.aggregate([
			{
				$facet: {
					user_amount: [
						{
							$match: {
								roles: ERoles.USER
							}
						},
						{
							$count: "count"
						}
					],
					seller_amount: [
						{
							$match: {
								roles: ERoles.SELLER
							}
						},
						{
							$count: "count"
						}
					]
				}
			},
			{
				$project: {
					user_amount: { $arrayElemAt: ["$user_amount.count", 0] },
					seller_amount: { $arrayElemAt: ["$seller_amount.count", 0] }
				}
			}
		]);

		return NextResponse.json(amounts[0] as DBUserInfo);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
