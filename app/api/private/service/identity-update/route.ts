import { getIP, handleAPIError } from "@/lib/server";
import Sale, { SaleDocument } from "@/mongo/Sale";
import { finishTransfer } from "@/api/controllers/sale";
import sendNotification from "@/lib/server/notifications";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";
import stripe from "@/lib/server/payments/stripe";
import stripe_ip_addresses from "../order-update/stripe_ips";
import Stripe from "stripe";
import User from "@/mongo/User";
import { namesMatch } from "@/lib/server/account_checks";

export const dynamic = "force-dynamic";

/**
 * Handle Stripe Identity webhook events
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		// verify stripe
		const request_ip = await getIP();
		if (process.env.NODE_ENV == "production" && (!request_ip || !stripe_ip_addresses.includes(request_ip))) {
			Logs.log("system", "stripe_invalid_ip", request_ip, ELogLevel.ERROR);
			throw "Invalid IP " + request_ip;
		}

		const sig = request.headers.get("stripe-signature");
		if (!sig) throw "No signature";

		const payload = await request.text();

		Logs.log("system", "stripe_identity_webhook_received", payload, ELogLevel.VERBOSE);

		const event = stripe.getStripe().webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_IDENTITY_SECRET);

		const session = event.data.object as Stripe.Identity.VerificationSession;

		// Handle the event
		switch (event.type) {
			case "identity.verification_session.requires_input":
				await handleVerificationRequiresInput(session);
				break;
			case "identity.verification_session.processing":
				await handleVerificationProcessing(session);
				break;
			case "identity.verification_session.verified":
				await handleVerificationVerified(session);
				break;
			case "identity.verification_session.canceled":
				await handleVerificationCanceled(session);
				break;
			default:
				Logs.log("system", "stripe_identity_webhook_unhandled_event", event.type, ELogLevel.INFO);
		}

		return NextResponse.json({});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

async function handleVerificationRequiresInput(session: Stripe.Identity.VerificationSession) {
	try {
		const steam_id = session.client_reference_id;
		if (!steam_id) {
			Logs.log("system", "stripe_identity_webhook_no_steam_id", session.id, ELogLevel.ERROR);
			return;
		}

		const user = await User.findOne({ steam_id });
		if (!user) {
			Logs.log("system", "stripe_identity_webhook_user_not_found", steam_id, ELogLevel.ERROR);
			return;
		}

		user.risk_rating!.kyc = {
			...user.risk_rating!.kyc,
			status: "required",
			data: session
		};
		await user.save();

		// Notify customer more info required
		sendNotification({
			steam_id,
			type: "kyc_required",
			message: "Your verification requires more information to be completed."
		});

		Logs.log("system", "stripe_identity_verification_requires_input", steam_id, ELogLevel.INFO);
	} catch (err) {
		Logs.log("system", "stripe_identity_verification_requires_input_fail", err, ELogLevel.ERROR);
	}
}

async function handleVerificationVerified(session: Stripe.Identity.VerificationSession) {
	try {
		const steam_id = session.client_reference_id;
		if (!steam_id) {
			Logs.log("system", "stripe_identity_webhook_no_steam_id", session.id, ELogLevel.ERROR);
			return;
		}

		const user = await User.findOne({ steam_id });
		if (!user) {
			Logs.log("system", "stripe_identity_webhook_user_not_found", steam_id, ELogLevel.ERROR);
			return;
		}

		const full_session = await stripe.getVerificationSession(session.id, ["verified_outputs"]);
		if (!full_session) Logs.log("system", "stripe_identity_webhook_session_not_found", session.id, ELogLevel.WARN);

		user.risk_rating!.kyc = {
			...user.risk_rating!.kyc,
			status: "verified",
			data: full_session || session
		};
		user.risk_rating!.value -= 3;
		user.risk_rating!.good = { ...user.risk_rating!.good, kyc_successful: true };
		user.markModified("risk_rating.good");
		await user.save();

		const orders = await Sale.find({
			buyer: steam_id,
			status: "review",
			kyc_required: true
		});

		for (let order of orders) {
			order.kyc_required = false;
			await order.save();

			const sale_name = getNameFromSale(order);
			const kyc_name = (full_session?.verified_outputs?.first_name ?? "") + " " + (full_session?.verified_outputs?.last_name ?? "");
			if (sale_name && kyc_name.trim() && namesMatch(sale_name, kyc_name)) {
				if (!order.risk_rating?.good) order.risk_rating!.good = {};
				order.risk_rating!.good!.kyc_matches_name = true;
				order.risk_rating!.value -= 10;
				order.markModified("risk_rating.good");
				await order.save();

				await finishTransfer(order._id!);
				Logs.log("system", "stripe_identity_auto_approve", order._id!, ELogLevel.INFO);
			} else {
				if (!order.risk_rating?.bad) order.risk_rating!.bad = {};
				order.risk_rating!.bad!.kyc_name_mismatch = true;
				order.risk_rating!.value += 10;
				order.markModified("risk_rating.bad");
				await order.save();
			}
		}

		// Notify customer about verification completion
		sendNotification({
			steam_id,
			type: "kyc_verified",
			message: "Your verification has been completed and your order has been approved."
		});

		Logs.log("system", "stripe_identity_verification_verified", steam_id, ELogLevel.INFO);
	} catch (error) {
		Logs.log("system", "stripe_identity_verification_verified_fail", error, ELogLevel.ERROR);
	}
}

async function handleVerificationCanceled(session: Stripe.Identity.VerificationSession) {
	try {
		const steam_id = session.client_reference_id;
		if (!steam_id) {
			Logs.log("system", "stripe_identity_webhook_no_steam_id", session.id, ELogLevel.ERROR);
			return;
		}

		const user = await User.findOne({ steam_id });
		if (!user) {
			Logs.log("system", "stripe_identity_webhook_user_not_found", steam_id, ELogLevel.ERROR);
			return;
		}

		user.risk_rating!.kyc = {
			...user.risk_rating!.kyc,
			status: "failed",
			data: session
		};
		await user.save();

		Logs.log("system", "stripe_identity_verification_canceled", steam_id, ELogLevel.INFO);
	} catch (error) {
		Logs.log("system", "stripe_identity_verification_canceled_fail", error, ELogLevel.ERROR);
	}
}

async function handleVerificationProcessing(session: Stripe.Identity.VerificationSession) {
	try {
		const steam_id = session.client_reference_id;
		if (!steam_id) {
			Logs.log("system", "stripe_identity_webhook_no_steam_id", session.id, ELogLevel.ERROR);
			return;
		}

		const user = await User.findOne({ steam_id });
		if (!user) {
			Logs.log("system", "stripe_identity_webhook_user_not_found", steam_id, ELogLevel.ERROR);
			return;
		}

		// TODO tell user more info required
		user.risk_rating!.kyc = {
			...user.risk_rating!.kyc,
			status: "pending",
			data: session
		};
		await user.save();

		sendNotification({
			steam_id,
			type: "kyc_pending",
			message: "Your verification is being processed. Please wait for it to complete."
		});

		Logs.log("system", "stripe_identity_verification_processing", steam_id, ELogLevel.INFO);
	} catch (error) {
		Logs.log("system", "stripe_identity_verification_processing_fail", error, ELogLevel.ERROR);
	}
}

function getNameFromSale(sale: SaleDocument) {
	switch (sale.payment.method) {
		case "card": {
			return sale.payment.payment_data?.checkout?.customer_details?.name;
		}
		case "paypal": {
			const paypal_name = sale.payment.payment_data?.payer?.name;
			if (paypal_name) return paypal_name.given_name + " " + paypal_name.surname;
		}
	}
}
