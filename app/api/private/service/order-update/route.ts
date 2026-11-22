import { holdSaleForReview, refundPayment, transferItems } from "@/api/controllers/sale";
import { getIP, postSale } from "@/lib/server";
import Logs from "@/mongo/Logs";
import PendingSale, { PendingSaleDocument } from "@/mongo/PendingSale";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { Stripe } from "stripe";
import stripe_ip_addresses from "./stripe_ips";
import MongoItem from "@/mongo/MongoItem";
import Sale, { SaleDocument } from "@/mongo/Sale";
import ELogLevel from "@/types/enums/ELogLevel";
import stripe from "@/lib/server/payments/stripe";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
	let payload: string | undefined = undefined;
	try {
		// verify stripe
		const request_ip = await getIP();
		if (process.env.NODE_ENV == "production" && (!request_ip || !stripe_ip_addresses.includes(request_ip))) {
			Logs.log("system", "stripe_invalid_ip", request_ip, ELogLevel.ERROR);
			throw "Invalid IP " + request_ip;
		}

		const sig = request.headers.get("stripe-signature");
		if (!sig) throw "No signature";

		payload = await request.text();

		const event = stripe.getStripe().webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_ORDER_SECRET);

		// handle event
		const checkout = event.data.object as Stripe.Checkout.Session;
		const id = checkout.id;
		if (!id) throw "No id for event type " + event.type;

		let pending_sale: PendingSaleDocument | null = null;
		switch (event.type) {
			case "checkout.session.async_payment_failed":
				pending_sale = await getPendingSale(id);
				if (!pending_sale) break; // done already
				pending_sale.payment.payment_data.checkout = checkout;

				await Promise.all([MongoItem.unsetPending(pending_sale), pending_sale.fail("failed")]);
				break;
			case "checkout.session.expired":
				pending_sale = await getPendingSale(id);
				if (!pending_sale) break; // done already
				if (pending_sale.status == "expired" || pending_sale.status == "canceled") break;

				pending_sale.payment.payment_data.checkout = checkout;

				await Promise.all([MongoItem.unsetPending(pending_sale), pending_sale.fail("expired")]);
				break;
			case "checkout.session.completed":
			case "checkout.session.async_payment_succeeded":
				const payment_intent = typeof checkout.payment_intent == "string" ? checkout.payment_intent : checkout.payment_intent?.id;

				let charges;
				[pending_sale, charges] = await Promise.all([getPendingSale(id), stripe.getStripe().charges.list({ payment_intent })]);
				if (!pending_sale) break; // done already

				const charge = charges.data[0]; // get the first charge

				pending_sale.payment.payment_data.checkout = checkout;
				if (charge) pending_sale.payment.payment_data.charge = charge;

				if (await pending_sale.shouldHoldForReview()) {
					try {
						const session = await mongoose.startSession();
						await session.withTransaction(async () => {
							await holdSaleForReview(pending_sale!.toObject(), session);
							await PendingSale.deleteOne({ _id: pending_sale!._id }, { session });
						});
						await session.endSession();
						Logs.log("system", "sale_held_for_review", pending_sale._id.toString(), ELogLevel.INFO);
					} catch (err) {
						Logs.log("system", "stripe_review_init_fail", err, ELogLevel.ERROR);
						await Promise.all([refundPayment(pending_sale, false), MongoItem.unsetPending(pending_sale)]);
					}

					break;
				}

				let sale: SaleDocument | undefined = undefined;
				try {
					const session = await mongoose.startSession();
					await session.withTransaction(async () => {
						sale = await transferItems(pending_sale!.toObject(), session);
						await PendingSale.deleteOne({ _id: pending_sale!._id }, { session });
					});
					await session.endSession();
				} catch (err) {
					// transfer failed, refund
					Logs.log("system", "stripe_transfer_error", err, ELogLevel.ERROR);
					await Promise.all([refundPayment(pending_sale, false), MongoItem.unsetPending(pending_sale)]);
					break;
				}

				// finish up after session is done
				await postSale(sale!.toObject());
				break;
			default:
				Logs.log("system", "stripe_event_unhandled", event.type, ELogLevel.WARN);
		}
	} catch (e) {
		Logs.log("system", "stripe_event_error", e + " - " + payload, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}

async function getPendingSale(id: string) {
	const pending_sale = await PendingSale.findByPaymentID(id);
	if (!pending_sale) {
		const sale = await Sale.findByPaymentID(id);
		if (!sale) throw "Could not find pending sale " + id; // otherwise done already
	} else if (pending_sale.status == "expired" || pending_sale.status == "canceled") return null;

	return pending_sale;
}
