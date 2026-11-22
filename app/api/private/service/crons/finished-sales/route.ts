import { SAFE_TRANSACTION_AGE } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Sale, { SaleDocument } from "@/mongo/Sale";
import User from "@/mongo/User";
import { finished_sale_states } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 180;

/**
 * Check for sales older than SAFE_TRANSACTION_AGE and trust users with completed transactions more
 */
export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const start_day = Date.now() - SAFE_TRANSACTION_AGE - 1000 * 60 * 60 * 24;
		const end_day = Date.now() - SAFE_TRANSACTION_AGE;

		const sales = await Sale.aggregate([
			{
				$match: {
					status: { $in: finished_sale_states },
					timestamp: {
						$gte: start_day,
						$lt: end_day
					}
				}
			},
			{
				$group: {
					_id: "$buyer",
					fees: { $sum: "$fee" }
				}
			}
		]);

		// update user fees
		for (const sale of sales) {
			await User.updateOne({ steam_id: sale._id }, { $inc: { fees_paid: sale.fees } });
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
