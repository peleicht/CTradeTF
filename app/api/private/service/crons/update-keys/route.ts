import { KEYS_STEAM_ID } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Config from "@/mongo/MongoConfig";
import MongoItem from "@/mongo/MongoItem";
import { NextRequest, NextResponse } from "next/server";

/**
 * Update key prices for auto selling (keys bought through currency offer)
 */
export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const key_price = await Config.getConfig<number>("sale_key_price");

		await MongoItem.updateMany(
			{
				steam_id: KEYS_STEAM_ID,
				sku: "5021;6",
				pending: null
			},
			{
				$set: { cents: key_price }
			}
		);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
