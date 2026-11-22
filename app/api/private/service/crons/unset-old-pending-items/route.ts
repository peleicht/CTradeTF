import { FORCE_UNSET_PENDING_SALE_TIME, FORCE_UNSET_PENDING_WITHDRAWAL_TIME } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		const old_pending = await MongoItem.find({
			$or: [
				{
					"pending.type": "sale",
					updatedAt: { $lt: new Date(Date.now() - FORCE_UNSET_PENDING_SALE_TIME) }
				},
				{
					"pending.type": "withdrawal",
					updatedAt: { $lt: new Date(Date.now() - FORCE_UNSET_PENDING_WITHDRAWAL_TIME) }
				}
			]
		});

		const pending_item_ids = old_pending.map(item => item.item.id!);
		const skus = [...new Set(old_pending.map(item => item.sku))]; // all unique skus

		if (pending_item_ids.length > 0) {
			await MongoItem.unsetPending(pending_item_ids, skus);

			Logs.log("system", "unset_old_pending_items", "Unset pending on " + old_pending.length + " items: " + pending_item_ids.join(", "));
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
