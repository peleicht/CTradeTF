import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import Sale from "@/mongo/Sale";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Get KYC-required orders for the current user
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT();

		const kycRequiredOrders = await Sale.find(
			{
				buyer: user.steam_id,
				status: "review",
				"kyc.status": "required"
			},
			{
				_id: true,
				cents: true,
				items: true,
				kyc: true,
				timestamp: true
			},
			{ lean: true }
		).sort({ timestamp: -1 });

		return NextResponse.json(kycRequiredOrders);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
