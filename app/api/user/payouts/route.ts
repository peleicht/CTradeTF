import { checkPayoutAmount } from "@/(root)/dashboard/Payouts/payout_actions";
import { RETURN_SALES_COUNT } from "@/api/config";
import { handleAPIError, validate } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import { initiateAndSendPayout } from "@/lib/server/payments/payouts";
import { checkAPIPermissions, getIP } from "@/lib/server/util";
import Payout from "@/mongo/Payout";
import { InitPayoutBody, InitPayoutBodySchema, payout_methods } from "@/types";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /user/payouts:
 *   get:
 *     summary: Get your payouts
 *     operationId: getPayouts
 *     description: Returns your payouts as a paginated list, optionally filtered by methods and status values.
 *     parameters:
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: number
 *         description: Page index (default 0).
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: number
 *         description: Page size (default 50, max 100).
 *       - in: query
 *         name: methods
 *         required: false
 *         schema:
 *           type: string
 *         description: Comma-separated payout methods (paypal,crypto).
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *         description: Comma-separated payout status numbers (0=PENDING, 2=CANCELLED, 3=FAILED, 4=UNDER_CONSTRUCTION, 5=SENT, 6=SENDING).
 *     tags:
 *       - Payouts
 *     responses:
 *       200:
 *         description: Payout data returned.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PayoutListResponse'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		const params = request.nextUrl.searchParams;

		const page = Math.max(Number(params.get("page")) || 0, 0);
		const limit = Math.min(Math.max(Number(params.get("limit")) || RETURN_SALES_COUNT, 1), 100);
		const methods_param = params.get("methods");
		const status_param = params.get("status");

		let methods: string[] | undefined;
		if (methods_param) {
			methods = methods_param.split(",").map(method => method.trim());

			const invalid_method = methods.find(method => !payout_methods.includes(method));
			if (invalid_method) return NextResponse.json({ error: `Invalid method '${invalid_method}'` }, { status: 400 });
		}

		let statuses: number[] | undefined;
		if (status_param) {
			statuses = status_param.split(",").map(status => Number(status.trim()));

			if (statuses.length === 0) {
				return NextResponse.json({ error: "Invalid status filter. Make sure to only include numbers from the PayoutStatus enum." }, { status: 400 });
			}
		}

		const query: Record<string, any> = { steam_id: user.steam_id };
		if (methods && methods.length > 0) query.method = { $in: methods };
		if (statuses && statuses.length > 0) query.status = { $in: statuses };

		const payouts = await Payout.find(query)
			.sort({ timestamp: -1 })
			.skip(page * limit)
			.limit(limit + 1);

		const more = payouts.length > limit;
		const slice = more ? payouts.slice(0, limit) : payouts;

		return NextResponse.json({
			payouts: slice.map(payout => payout.toDisplayJSON()),
			more
		});
	} catch (err) {
		return handleAPIError(err, request);
	}
}

/**
 * @openapi
 * /user/payouts:
 *   post:
 *     summary: Initiate a payout
 *     operationId: initiatePayout
 *     description: >
 *       Creates a payout from your account balance and attempts to send it immediately. Standard fees apply.
 *       PayPal: 2% fee. You have to use an email address added to your account in the settings.
 *       Crypto: 1% fee. Currently only USDC on BASE is supported.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/InitPayoutBody'
 *     tags:
 *       - Payouts
 *     responses:
 *       200:
 *         description: Payout initiated.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PayoutDisplay'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	try {
		const user = await validateAPIKey(request);
		checkAPIPermissions(user, [ERoles.SELLER], [EBans.PAYOUT]);

		const body: InitPayoutBody = await request.json();
		const payout = validate(InitPayoutBodySchema, body);

		try {
			await checkPayoutAmount(payout.amount, user);
		} catch (err) {
			if (typeof err == "string") return NextResponse.json({ error: err }, { status: 400 });
			throw err;
		}

		const from_ip_address = await getIP();

		if (payout.method === "paypal") {
			const payout_document = await initiateAndSendPayout(user.steam_id, "paypal", payout.amount, { paypal_email: payout.email }, false, from_ip_address);

			return NextResponse.json(payout_document.toDisplayJSON());
		} else if (payout.method === "crypto") {
			const payout_document = await initiateAndSendPayout(
				user.steam_id,
				"crypto",
				payout.amount,
				{
					crypto_currency: payout.currency,
					crypto_network: payout.network,
					crypto_address: payout.address
				},
				false,
				from_ip_address
			);

			return NextResponse.json(payout_document.toDisplayJSON());
		}

		return NextResponse.json({ error: "Invalid method" }, { status: 400 });
	} catch (err) {
		return handleAPIError(err, request);
	}
}
