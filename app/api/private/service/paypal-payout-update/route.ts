import { NextRequest, NextResponse } from "next/server";
import sendNotification from "@/lib/server/notifications";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import Payout from "@/mongo/Payout";
import User from "@/mongo/User";
import { PayoutStatus } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import crc32 from "crc/crc32";
import crypto from "crypto";
import mongoose from "mongoose";

const cert_cache = new Map<string, string>();

/**
 * Paypal webhook for payout updates
 * @param request
 */
export async function POST(request: NextRequest) {
	let payload: string | undefined = undefined;
	try {
		payload = await request.text();

		// Verify the signature
		const verified = await verifySignature(payload, request.headers);
		if (!verified) throw "Invalid signature";

		const event: IPaypalPayoutEvent = JSON.parse(payload);
		Logs.log("system", "paypal_payout_event", JSON.stringify(event), ELogLevel.VERBOSE);

		// handle event
		const event_type = event.event_type;
		if (event_type.includes("PAYOUTSBATCH")) return NextResponse.json({});

		const data = event.resource as IPayoutItem;
		const payout_id = data.payout_item?.sender_item_id || data.sender_batch_id;
		const status = data.transaction_status;
		if (!payout_id || !mongoose.Types.ObjectId.isValid(payout_id)) {
			Logs.log("system", "paypal_event_error", `Invalid payout id ${payout_id} (${status})`, ELogLevel.VERBOSE);
			return NextResponse.json({});
		}
		Logs.log("system", "paypal_payout_state", `Payout ${payout_id} changed to ${status}`, ELogLevel.VERBOSE);

		switch (event_type) {
			case "PAYMENT.PAYOUTS-ITEM.HELD":
			case "PAYMENT.PAYOUTS-ITEM.UNCLAIMED": {
				// payout pending
				const payout = await Payout.findOneAndUpdate(
					{
						_id: new mongoose.Types.ObjectId(payout_id),
						status: { $in: [PayoutStatus.PENDING, PayoutStatus.SENDING] }
					},
					{ status: PayoutStatus.SENDING, data }
				);
				if (!payout) Logs.log("system", "paypal_event_error", `Payout not found for ${payout_id} (${status})`, ELogLevel.VERBOSE);

				break;
			}
			case "PAYMENT.PAYOUTS-ITEM.SUCCEEDED": {
				// payout succeeded
				const payout = await Payout.findOneAndUpdate(
					{
						_id: new mongoose.Types.ObjectId(payout_id),
						status: { $in: [PayoutStatus.PENDING, PayoutStatus.SENDING] }
					},
					{ status: PayoutStatus.SENT, third_party_fee: Math.round(Number(data.payout_item_fee.value) * 100), data }
				);
				if (!payout) {
					Logs.log("system", "paypal_event_error", `Payout not found for ${payout_id} (${status})`, ELogLevel.VERBOSE);
					break;
				}

				sendNotification({
					steam_id: payout.steam_id,
					type: "payout",
					message: `Your Paypal payout of ${formatCentsToDollar(payout.amount)} has been sent!`
				});
				break;
			}
			case "PAYMENT.PAYOUTS-ITEM.BLOCKED":
			case "PAYMENT.PAYOUTS-ITEM.CANCELED":
			case "PAYMENT.PAYOUTS-ITEM.DENIED":
			case "PAYMENT.PAYOUTS-ITEM.FAILED":
			case "PAYMENT.PAYOUTS-ITEM.REFUNDED":
			case "PAYMENT.PAYOUTS-ITEM.RETURNED": {
				// payout failed
				const payout = await Payout.findOneAndUpdate(
					{
						_id: new mongoose.Types.ObjectId(payout_id),
						status: { $in: [PayoutStatus.PENDING, PayoutStatus.SENDING, PayoutStatus.SENT] }
					},
					{ status: PayoutStatus.FAILED, data }
				);
				if (!payout) {
					Logs.log("system", "paypal_event_error", `Payout not found for ${payout_id} (${status})`, ELogLevel.VERBOSE);
					break;
				}

				await User.updateOne({ steam_id: payout.steam_id }, { $inc: { balance: payout.amount } });

				sendNotification({
					steam_id: payout.steam_id,
					type: "payout",
					message: `Your Payout of ${formatCentsToDollar(payout.amount)} has been canceled. Amount has been refundend to your balance.`
				});
				break;
			}
			default: {
				Logs.log("system", "paypal_event_error", `Unknown event type: ${event_type}`, ELogLevel.VERBOSE);
				break;
			}
		}
	} catch (err) {
		await Logs.log("system", "paypal_payout_event_error", err + " - " + payload, ELogLevel.ERROR);
	}

	return NextResponse.json({});
}

async function verifySignature(body: string, headers: Headers) {
	const transmission_id = headers.get("paypal-transmission-id");
	const timestamp = headers.get("paypal-transmission-time");
	const crc = parseInt("0x" + crc32(body).toString(16)); // hex crc32 of raw event data, parsed to decimal form

	const message = `${transmission_id}|${timestamp}|${process.env.PAYPAL_WEBHOOK_ID}|${crc}`;

	const certPem = await downloadAndCache(headers.get("paypal-cert-url")!);

	// Create buffer from base64-encoded signature
	const signatureBuffer = Buffer.from(headers.get("paypal-transmission-sig")!, "base64");

	// Create a verification object
	const verifier = crypto.createVerify("SHA256");

	// Add the original message to the verifier
	verifier.update(message);

	return verifier.verify(certPem, signatureBuffer);
}

async function downloadAndCache(url: string) {
	if (cert_cache.has(url)) return cert_cache.get(url)!;

	const result = await fetch(url);
	if (!result.ok) throw `Failed to download certificate from ${url}`;

	const cert = await result.text();

	cert_cache.set(url, cert);

	return cert;
}

interface IPaypalPayoutEvent {
	id: string;
	create_time: string;
	resource_type: string;
	event_type: string;
	summary: string;
	resource: IPayoutItem | IBatchResource;
	links: ILinks[];
	event_version: string;
}
interface ILinks {
	href: string;
	rel: string;
	method: string;
	encType?: string;
}
interface IBatchResource {
	batch_header: {
		payout_batch_id: string;
		batch_status: string;
		time_created: string;
		time_completed: string;
		sender_batch_header: {
			sender_batch_id: string;
		};
		amount: {
			currency: string;
			value: string;
		};
		fees: {
			currency: string;
			value: string;
		};
		payments: number;
	};
	links: ILinks[];
}
interface IPayoutItem {
	transaction_id: string;
	payout_item_fee: {
		currency: string;
		value: string;
	};
	transaction_status: string;
	sender_batch_id: string;
	time_processed: string;
	activity_id: string;
	payout_item: {
		recipient_type: string;
		amount: {
			currency: string;
			value: string;
		};
		note: string;
		receiver: string;
		sender_item_id: string;
		recipient_wallet: string;
	};
}
