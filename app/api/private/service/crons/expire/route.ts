import { CLOSE_TICKET_AFTER, EXPIRE_SALES_TIME, FORCE_EXPIRE_SALES_TIME, LOST_ITEM_EXPIRE_TIME } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { cronAuth } from "@/lib/server/auth";
import Logs from "@/mongo/Logs";
import LostItem from "@/mongo/LostItem";
import MongoItem from "@/mongo/MongoItem";
import PendingSale from "@/mongo/PendingSale";
import Sale from "@/mongo/Sale";
import SupportTicket from "@/mongo/SupportTicket";
import ELogLevel from "@/types/enums/ELogLevel";
import ETicketState from "@/types/enums/ETicketState";
import { NextRequest, NextResponse } from "next/server";

/**
 * Check for pending sales older than EXPIRE_SALES_TIME TODO 500 return?
 */
export async function GET(request: NextRequest) {
	try {
		cronAuth(request);

		await Promise.all([expirePendingSales(), expireActiveSales()]);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

async function expirePendingSales() {
	const expired_sales = await PendingSale.find({
		status: "open",
		// either older than EXPIRE_SALES_TIME, or do_not_cancel and older than FORCE_EXPIRE_SALES_TIME
		$or: [
			{ do_not_cancel: { $ne: true }, timestamp: { $lt: Date.now() - EXPIRE_SALES_TIME } },
			{ do_not_cancel: true, timestamp: { $lt: Date.now() - FORCE_EXPIRE_SALES_TIME } }
		]
	});

	await Promise.all(
		expired_sales.map(async sale => {
			// dont expire if crypto payment is pending (this might take some time)
			if (sale.payment.method == "crypto" && sale.payment.payment_data?.timeline?.find((t: any) => t.status == "PENDING")) return;

			try {
				await sale.expire();
			} catch (err) {
				Logs.log("system", "expire_sales_error", err, ELogLevel.ERROR);
			}
		})
	);
}
async function expireActiveSales() {
	const expired_sales = await Sale.find({
		status: "trade_sent",
		"payment.method": "keys",
		timestamp: { $lt: Date.now() - EXPIRE_SALES_TIME }
	});

	await Promise.all(
		expired_sales.map(async sale => {
			// dont expire if crypto payment is pending (this might take some time)
			if (sale.payment.method == "crypto" && sale.payment.payment_data?.timeline?.find((t: any) => t.status == "PENDING")) return;

			try {
				await Promise.all([sale.fail("expired"), MongoItem.unsetPending(sale)]);
			} catch (err) {
				Logs.log("system", "expire_sales_error", err, ELogLevel.ERROR);
			}
		})
	);
}
