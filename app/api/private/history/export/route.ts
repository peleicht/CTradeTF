import { handleAPIError, makeAPIError, validate } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import { MAX_EXPORT_ROWS, payoutsToCsv, salesToCsv, validateExportFields } from "@/lib/server/historyExport";
import { hasRole } from "@/lib/shared/user";
import Payout from "@/mongo/Payout";
import Sale from "@/mongo/Sale";
import { finished_sale_states, HistoryExportRequest, HistoryExportSchema, ISale, PayoutStatus } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { QueryFilter } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

const purchase_export_projection = {
	_id: 0,
	cents: 1,
	timestamp: 1,
	"items.sku": 1,
	"items.price_per_item": 1,
	"items.ids": 1,
	"items.item.name": 1,
	"items.from_promo": 1,
	"payment.method": 1,
	"payment.from_balance": 1,
	"payment.keys": 1,
	promo_codes: 1
} as const;

const sale_export_projection = {
	_id: 0,
	cents: 1,
	fee: 1,
	timestamp: 1,
	"items.sku": 1,
	"items.price_per_item": 1,
	"items.fee_per_item": 1,
	"items.seller": 1,
	"items.ids": 1,
	"items.item.name": 1
} as const;

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const body = (await request.json()) as HistoryExportRequest;
		validate(HistoryExportSchema, body);

		if (body.from > body.to) return makeAPIError("Invalid date range.", 400);

		const fields = validateExportFields(body.type, body.fields);
		let csv: string;
		let filename: string;

		if (body.type === "purchases") {
			const query: QueryFilter<ISale> = {
				buyer: user.steam_id,
				status: { $in: finished_sale_states },
				timestamp: { $gte: body.from, $lte: body.to }
			};
			const purchases = await Sale.find(query, purchase_export_projection).sort({ timestamp: -1 }).limit(MAX_EXPORT_ROWS).lean();
			csv = salesToCsv("purchases", purchases as ISale[], fields);
			filename = "ctrade_purchases_export.csv";
		} else if (body.type === "sales") {
			if (!hasRole(user, ERoles.SELLER)) return makeAPIError("Unauthorized.", 403);

			const query: QueryFilter<ISale> = {
				"items.seller": user.steam_id,
				status: { $in: finished_sale_states },
				timestamp: { $gte: body.from, $lte: body.to }
			};
			const sales = (await Sale.find(query, sale_export_projection).sort({ timestamp: -1 }).limit(MAX_EXPORT_ROWS).lean()) as ISale[];

			const filtered = sales.map(sale => {
				for (let i = 0; i < sale.items.length; i++) {
					const item = sale.items[i];
					if (item.seller != user.steam_id) {
						sale.fee -= item.fee_per_item * item.ids.length;
						sale.cents -= item.price_per_item * item.ids.length;
						sale.items.splice(i, 1);
						i--;
					}
				}
				return sale;
			});

			csv = salesToCsv("sales", filtered, fields);
			filename = "ctrade_sales_export.csv";
		} else {
			if (!hasRole(user, ERoles.SELLER)) return makeAPIError("Unauthorized.", 403);

			const payouts = await Payout.aggregate([
				{
					$match: {
						steam_id: user.steam_id,
						status: PayoutStatus.SENT,
						timestamp: { $gte: body.from, $lte: body.to }
					}
				},
				{ $sort: { timestamp: -1 } },
				{ $limit: MAX_EXPORT_ROWS },
				{
					$project: {
						_id: 0,
						amount: 1,
						currency: 1,
						fee: 1,
						method: 1,
						timestamp: 1
					}
				}
			]);

			csv = payoutsToCsv(payouts, fields);
			filename = "ctrade_payouts_export.csv";
		}

		return new NextResponse(csv, {
			status: 200,
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="${filename}"`
			}
		});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
