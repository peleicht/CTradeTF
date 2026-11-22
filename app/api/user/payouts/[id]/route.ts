import { handleAPIError } from "@/lib/server";
import { validateAPIKey } from "@/lib/server/auth";
import { formatCentsToDollar } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import Payout from "@/mongo/Payout";
import { PayoutStatus } from "@/types/payout";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * /user/payouts/{id}:
 *   get:
 *     summary: Get one payout
 *     operationId: getPayout
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payout id.
 *     tags:
 *       - Payouts
 *     responses:
 *       200:
 *         description: Payout found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PayoutDisplay'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const user = await validateAPIKey(request);
		const id = params.id?.trim();

		if (!id || !mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid payout id" }, { status: 400 });

		const payout = await Payout.findOne({ _id: id, steam_id: user.steam_id });
		if (!payout) return NextResponse.json({ error: "Payout not found" }, { status: 404 });

		return NextResponse.json(payout.toDisplayJSON());
	} catch (err) {
		return handleAPIError(err, request);
	}
}

/**
 * @openapi
 * /user/payouts:
 *   delete:
 *     summary: Cancel one pending payout
 *     operationId: cancelPayout
 *     description: A payout that is not pending or locked cannot be cancelled.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payout id.
 *     tags:
 *       - Payouts
 *     responses:
 *       200:
 *         description: Payout canceled.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PayoutDisplay'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		const user = await validateAPIKey(request);
		const id = params.id?.trim();
		if (!id || !mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid payout id" }, { status: 400 });

		const canceled_payout = await Payout.findOneAndUpdate(
			{
				_id: id,
				steam_id: user.steam_id,
				status: PayoutStatus.PENDING,
				locked: { $ne: true }
			},
			{
				status: PayoutStatus.CANCELLED
			},
			{ new: true }
		);
		if (!canceled_payout) return NextResponse.json({ error: "Payout not found or not cancellable" }, { status: 404 });

		user.balance += canceled_payout.amount;
		await user.save();

		Logs.log(user.steam_id, "cancel_payout", `${canceled_payout.method.toUpperCase()} ${formatCentsToDollar(canceled_payout.amount)}`);

		return NextResponse.json(canceled_payout.toDisplayJSON());
	} catch (err) {
		return handleAPIError(err, request);
	}
}
