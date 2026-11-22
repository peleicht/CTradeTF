import { handleAPIError } from "@/lib/server";
import { botAuth } from "@/lib/server/auth";
import sendNotification from "@/lib/server/notifications";
import { hasRole } from "@/lib/shared/user";
import MongoItem from "@/mongo/MongoItem";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { OutgoingOfferFailure } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	try {
		await botAuth(request);

		const body = (await request.json()) as OutgoingOfferFailure;

		const promises: Promise<any>[] = [
			MongoItem.unsetPending(body.items_sent, undefined, true),
			sendNotification({
				type: "withdrawal_declined",
				message: "Withdrawal was not accepted",
				steam_id: body.steam_id
			}),
			(async () => {
				// check if user has any items that are not delivered (to display the client side banner)
				const user = await User.findOne({ steam_id: body.steam_id });
				if (user && !hasRole(user, ERoles.SELLER) && !user.has_not_withdrawn_items) {
					user.has_not_withdrawn_items = true;
					await user.save();
				}
			})()
		];

		if (body.sale_ids && body.sale_ids.length > 0) {
			promises.push(
				Sale.updateMany(
					{ _id: { $in: body.sale_ids } },
					{
						$set: {
							status: "trade_declined"
						}
					}
				),
				...body.sale_ids!.map(sale_id =>
					sendNotification({
						steam_id: body.steam_id,
						type: "event",
						message: sale_id,
						event_type: "trade_declined"
					})
				)
			);
		}

		await Promise.all(promises);

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}
