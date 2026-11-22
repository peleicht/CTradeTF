import { transferItems } from "@/api/controllers/sale";
import { postSale } from "@/lib/server";
import uniwire from "@/lib/server/payments/uniwire";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import PendingSale from "@/mongo/PendingSale";
import { SaleDocument } from "@/mongo/Sale";
import { UniwirePaymentWebhook, UniwirePayoutWebhook } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
	let body: UniwirePayoutWebhook | UniwirePaymentWebhook | undefined = undefined;
	try {
		// verify uniwire
		body = (await request.json()) as UniwirePayoutWebhook | UniwirePaymentWebhook;

		Logs.log("system", "uniwire_webhook", JSON.stringify(body), ELogLevel.VERBOSE);

		const valid = uniwire.verifyUniwireWebhook(body);
		if (!valid) throw "Invalid signature";

		// handle event
		if (body.callback_status.startsWith("invoice_")) await handlePayment(body as unknown as UniwirePaymentWebhook);
		else if (!body.callback_status.startsWith("transaction_")) {
			await Logs.log("system", "uniwire_webhook_error", `Unhandled callback status ${body.callback_status}`, ELogLevel.VERBOSE);
		}
	} catch (e) {
		await Logs.log("system", "crypto_webhook_error", e + " - " + JSON.stringify(body), ELogLevel.VERBOSE);
	}

	return NextResponse.json({});

	async function handlePayment(body: UniwirePaymentWebhook) {
		const sale_id = body.invoice.passthrough;
		const status = body.invoice.status;

		switch (status) {
			case "failed":
			case "expired": {
				const pending_sale = await PendingSale.findById(sale_id);
				if (!pending_sale) break;

				pending_sale.payment.payment_data.checkout = body;

				await Promise.all([MongoItem.unsetPending(pending_sale), pending_sale.fail(status)]);
				break;
			}
			case "incomplete": {
				// partially completed, mark as do not cancel
				const result = await PendingSale.updateOne(
					{ _id: sale_id },
					{
						$set: {
							do_not_cancel: true
						}
					}
				);
				if (result.modifiedCount === 0) {
					Logs.log("system", "bitwire_confirming_error", `No sale found for id ${sale_id}`, ELogLevel.VERBOSE);
					break;
				}

				Logs.log("system", "bitwire_confirming", `Sale ${sale_id} is confirming`, ELogLevel.VERBOSE);
				break;
			}
			case "paid":
			case "confirmed":
			case "complete": {
				if (Number(body.invoice.amount.invoiced.amount) - Number(body.invoice.amount.paid.amount) > 0.0001) {
					await Logs.log("system", "bitwire_amount_mismatch", `Amount mismatch for sale ${sale_id}`, ELogLevel.VERBOSE);
					break;
				}

				const pending_sale = await PendingSale.findById(sale_id);
				if (!pending_sale) throw "No sale found for id " + sale_id;

				pending_sale.payment.payment_data.checkout = body;
				const payment_amount = pending_sale.cents - pending_sale.payment.from_balance;
				pending_sale.payment.third_party_fee = Math.ceil(payment_amount * 0.01); // TODO check this

				let sale: SaleDocument | undefined = undefined;
				try {
					const session = await mongoose.startSession();
					await session.withTransaction(async () => {
						sale = await transferItems(pending_sale!.toObject(), session);
						await PendingSale.deleteOne({ _id: pending_sale!._id }, { session });
					});
					await session.endSession();
				} catch (err) {
					// transfer failed, refund save to use?
					await Logs.log("system", "crypto_transfer_error", err, ELogLevel.ERROR);
					//await Promise.all([refundPayment(pending_sale, false), MongoItem.unsetPending(pending_sale)]);
					break;
				}

				await postSale(sale!.toObject());
				break;
			}
			default: {
				await Logs.log("system", "bitwire_unhandled_status", `Unhandled status ${status} for sale ${sale_id}`, ELogLevel.VERBOSE);
			}
		}
	}
}
