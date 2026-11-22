import { withdrawItems } from "@/api/controllers/service";
import { selfAuth } from "@/lib/server/auth";
import { isInternalSale } from "@/lib/server/sale";
import { hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
	try {
		selfAuth(request);

		const params = request.nextUrl.searchParams;
		const sale_id = params.get("sale_id");
		const steam_id = params.get("steam_id");
		if (!sale_id || !steam_id) throw "Missing parameters";

		const [sale, user] = await Promise.all([Sale.findById(sale_id), User.getUserBySteamId(steam_id)]);

		if (!sale) throw "Sale not found";
		if (!user) throw "User not found";
		if (sale.buyer != user.steam_id) throw "Invalid buyer";

		if (!isInternalSale(sale) && (sale.auto_withdraw || !hasRole(user, ERoles.SELLER))) {
			try {
				let ids: string[] = [];
				let skus: string[] = [];
				for (let item of sale.items) {
					ids = ids.concat(item.ids);
					skus.push(item.sku);
				}

				if (ids.length === 0) throw "No items to withdraw";

				await MongoItem.unsetPending(ids, skus, true);

				const results = await withdrawItems(ids, user, [sale]);
				if (!results.find(r => r.trade_id)) throw ""; // all trades failed

				sale.status = "ready";
				await sale.save().catch();
			} catch {
				sale.status = "trade_failed";
				await sale.save().catch();
			}
		}
	} catch (err) {
		Logs.log("system", "async_withdraw_fail", err, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}
