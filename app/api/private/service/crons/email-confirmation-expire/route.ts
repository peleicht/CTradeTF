import { DAY } from "@/api/config";
import { abortSale } from "@/api/controllers/sale";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import Sale from "@/mongo/Sale";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const old_confirmation_sales = await Sale.find({
			status: "review",
			confirmation: { $exists: true, $ne: null },
			timestamp: { $lt: Date.now() - DAY }
		});

		for (let sale of old_confirmation_sales) {
			await abortSale(sale);

			Logs.log("system", "sale_aborted_automatic", sale._id);
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
