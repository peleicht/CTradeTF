import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import { DashboardInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT();

		const [seller_volume, items, recent_sales, daily_sales] = await Promise.all([
			Sale.getRecentSellerVolume(user.steam_id),
			MongoItem.getItemsBySteamID(user.steam_id, false),
			Sale.getMostRecentSales(user.steam_id, 5),
			Sale.getDailySalesVolumeSteamID(user.steam_id, 30)
		]);

		let total_listed_items_value = 0;
		let total_listed_items = 0;
		let total_unlisted_items = 0;
		for (let item of items) {
			if (item.cents > 0) {
				total_listed_items_value += item.cents;
				total_listed_items++;
			} else {
				total_unlisted_items++;
			}
		}

		const response: DashboardInfo = {
			has_api_key: user.api_key !== undefined,
			recent_sales_volume: seller_volume,
			total_listed_items,
			total_listed_items_value,
			total_unlisted_items,
			recent_sales,
			daily_sales_volume: daily_sales
		};

		return NextResponse.json(response);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
