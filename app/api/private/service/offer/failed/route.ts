import { handleAPIError } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import sendNotification from "@/lib/server/notifications";
import MongoItem from "@/mongo/MongoItem";
import Sale, { SaleDocument } from "@/mongo/Sale";
import User from "@/mongo/User";
import { OutgoingOfferFailure } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		await botAuth(request);

		const body = (await request.json()) as OutgoingOfferFailure;

		const sale_id = body.sale_ids![0];

		const sale: SaleDocument | null = await Sale.findOne({ _id: sale_id });
		if (!sale) return;

		await Promise.all([
			sale.fail("failed"),
			refundBalance(sale),
			MongoItem.unsetPending(body.items_sent),
			sendNotification({
				type: "offer_declined",
				message: "Trade offer was not accepted",
				steam_id: body.steam_id
			})
		]);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

async function refundBalance(sale: SaleDocument) {
	const from_balance = sale.payment.from_balance;
	if (from_balance > 0) {
		await User.updateOne({ steam_id: sale.buyer }, { $inc: { balance: from_balance } });
	}
}
