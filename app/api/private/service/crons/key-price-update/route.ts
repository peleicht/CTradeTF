import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import Config from "@/mongo/MongoConfig";
import Sale from "@/mongo/Sale";
import { finished_sale_states } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const data = await Sale.aggregate([
			{ $match: { "items.sku": "5021;6", status: { $in: finished_sale_states }, timestamp: { $gte: Date.now() - 1000 * 60 * 60 * 72 } } },
			{ $unwind: "$items" },
			{ $match: { "items.sku": "5021;6" } },
			{
				$project: {
					items: {
						price_per_item: 1,
						ids: 1
					}
				}
			},
			{ $unwind: "$items.ids" },
			{
				$group: {
					_id: null,
					amount: { $sum: 1 },
					median: {
						// @ts-ignore
						$median: {
							input: "$items.price_per_item",
							method: "approximate"
						}
					}
				}
			}
		]);

		const total_sold = data[0].amount;
		const median = Math.round(data[0].median);

		if (!total_sold || isNaN(total_sold) || !median || isNaN(median) || total_sold < 1000 || median < 140 || median > 210) return NextResponse.json({});

		const new_sale_key_price = median;
		const new_offer_key_price = Math.floor(new_sale_key_price * 0.96);

		await Promise.all([Config.setConfig("offer_key_price", new_offer_key_price), Config.setConfig("sale_key_price", new_sale_key_price)]);

		Logs.log("system", "key_price_update", `Updated sale key price to ${new_sale_key_price} and offer key price to ${new_offer_key_price}`);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
