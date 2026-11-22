import { postSale, validate } from "@/lib/server";
import { BuyBody, BuyBodySchema, BuyGenericItem, BuyResponse, BuySpecificItem } from "@/types";
import mongoose from "mongoose";
import { constructSales, transferItems } from "./sale";
import { IItem } from "@/mongo/MongoItem";
import { SaleDocument } from "@/mongo/Sale";
import { UserDocument } from "@/mongo/User";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";

/**
 * Buy specified items. Can buy specific items by id or generic items by sku.
 * Expects array of specific or generic item types in request body.
 */
export async function buyItemsWithBalance(
	body: BuyBody,
	user: UserDocument,
	stop_on_missing = false,
	min_time_since_last_update?: number
): Promise<BuyResponse | undefined> {
	validate(BuyBodySchema, body);

	if (body.payment_method && body.payment_method != "balance") throw "Invalid payment method";

	let sale: SaleDocument | undefined = undefined;
	let found_items: IItem[] = [];
	let missing_items: (BuyGenericItem | BuySpecificItem)[] = [];

	const session = await mongoose.startSession();
	await session.withTransaction(async () => {
		let pending_sales;
		[pending_sales, found_items, missing_items] = await constructSales(body, user.toObject(), stop_on_missing, min_time_since_last_update);
		if (!pending_sales) return;

		try {
			sale = await transferItems(pending_sales[0], session);
		} catch (err) {
			Logs.log("system", "checkout_fail", err, ELogLevel.ERROR);
			return;
		}
	});

	await session.endSession();

	if (sale) await postSale(sale);

	return {
		bought_items: found_items,
		missing_items: missing_items,
		order_id: sale!?._id.toString()
	};
}
