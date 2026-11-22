import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { finished_sale_states, ReferralInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWT();

		const promises: Promise<any>[] = [];

		promises.push(
			Sale.aggregate([
				{ $match: { "referral.steam_id": user.steam_id, status: { $in: finished_sale_states } } },
				{
					$group: {
						_id: "$referral.steam_id",
						cents_earned: { $sum: "$referral.cents" },
						user_count: { $sum: 1 }
					}
				},
				{
					$project: {
						_id: 0,
						cents_earned: 1,
						user_count: 1
					}
				}
			])
		);
		if (user.referred_by) {
			promises.push(
				User.findOne(
					{
						steam_id: user.referred_by
					},
					{
						_id: 0,
						username: 1,
						display_name: 1
					}
				).lean()
			);
		}

		const result = await Promise.all(promises);

		if (!user.referral_code) await user.generateNewReferralCode();

		const referral_info: ReferralInfo = {
			cents_earned: result[0][0]?.cents_earned || 0,
			user_count: result[0][0]?.user_count || 0,
			referred_by: result[1]?.display_name || result[1]?.username,
			referral_code: user.referral_code!
		};

		return NextResponse.json(referral_info);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
