import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import { abortSale } from "@/api/controllers/sale";
import Sale from "@/mongo/Sale";
import { NextRequest, NextResponse } from "next/server";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";

export const dynamic = "force-dynamic";

/**
 * Cancel an order that requires KYC
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT();

		user.risk_rating!.kyc!.status = "cancelled";
		await user.save();

		const sales = await Sale.find({
			buyer: user.steam_id,
			status: "review",
			kyc_required: true
		});

		for (let sale of sales) {
			await abortSale(sale);
		}

		Logs.log(user.steam_id, "kyc_cancelled", sales.map(s => s._id).join(", "), ELogLevel.INFO);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
