import { handleAPIError } from "@/lib/server";
import { validateJWT } from "@/lib/server/auth";
import stripe from "@/lib/server/payments/stripe";
import { domain } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Start KYC verification for an order
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateJWT();
		if (!["required", "pending"].includes(user?.risk_rating?.kyc?.status || "")) {
			return NextResponse.json({ error: "KYC not required" }, { status: 400 });
		}

		// Create Stripe verification session
		const session = await stripe.createVerificationSession(user);

		switch (session.status) {
			case "requires_input":
				user.risk_rating!.kyc = {
					...user.risk_rating!.kyc,
					status: "required",
					data: session
				};
				await user.save();

				return NextResponse.json({
					redirect_url: session.url
				});
			case "processing":
			case "verified":
				user.risk_rating!.kyc = {
					...user.risk_rating!.kyc,
					status: session.status === "verified" ? "verified" : "pending",
					data: session
				};
				await user.save();

				if (session.status === "verified") {
					Logs.log(user.steam_id, "stripe_identity_verification_already_verified", "Check if order has been delivered", ELogLevel.INFO);
				}

				return NextResponse.json({
					redirect_url: domain() + "/kyc/return"
				});
			default:
				return NextResponse.json({
					redirect_url: domain() + "/kyc/return"
				});
		}
	} catch (err) {
		return handleAPIError(err, request);
	}
}
