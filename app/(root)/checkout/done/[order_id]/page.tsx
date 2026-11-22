import { doPaypalAuthorization, doPaypalCapture, holdSaleForReview, refundPayment, transferItems } from "@/api/controllers/sale";
import { postSale } from "@/lib/server";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import paypal from "@/lib/server/payments/paypal";
import Logs from "@/mongo/Logs";
import MongoItem from "@/mongo/MongoItem";
import PendingSale, { PendingSaleDocument } from "@/mongo/PendingSale";
import Sale, { SaleDocument, sale_all_projection } from "@/mongo/Sale";
import { IPendingSale, ISale } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCentsToDollar } from "@/lib/shared/util";
import { CheckCircle2Icon, PackageIcon, ReceiptIcon } from "lucide-react";
import mongoose from "mongoose";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import Progress from "./Progress";

export const metadata: Metadata = {
	title: "Checkout Completed"
};

export const dynamic = "force-dynamic";

const projection = { ...sale_all_projection, "payment.payment_id": 1 } as const;

async function getSale(id: string, balance_used: boolean): Promise<SaleDocument | PendingSaleDocument | undefined> {
	const user = await validateJWTUserlessSC();
	if (!user) redirect("/");

	let sale;
	try {
		if (balance_used) {
			sale = await Sale.findOne({ _id: id, buyer: user.steam_id }, projection);
		} else {
			sale = await PendingSale.findOne({ _id: id, buyer: user.steam_id }, projection);
			if (sale) return sale;
			sale = await Sale.findOne({ _id: id, buyer: user.steam_id }, projection);
		}
	} catch {}

	if (!sale) return;
	return sale;
}

function countSaleItems(sale: ISale | IPendingSale) {
	return sale.items.reduce((total, item) => total + item.ids.length, 0);
}

export default async function CheckoutSuccess(props: { params: Promise<{ order_id: string }>; searchParams?: Promise<{ balance_used?: string }> }) {
	const searchParams = await props.searchParams;
	const params = await props.params;
	const balance_used = Boolean(searchParams?.balance_used);

	let sale = await getSale(params.order_id, balance_used);

	if (sale?.payment.method == "paypal" && sale.status == "open") {
		sale = await completePaypalPayment(sale as PendingSaleDocument);
	}

	const normalizedSale = sale ? normalizeSale(sale) : undefined;
	const itemCount = normalizedSale ? countSaleItems(normalizedSale) : 0;

	return (
		<Card className="overflow-hidden border-none pt-0 shadow-md md:shadow-lg">
			{normalizedSale ? (
				<>
					<div className="from-primary/8 via-accent/60 to-primary/5 border-b bg-linear-to-br px-6 py-8 md:px-10">
						<div className="flex items-start gap-4">
							<div className="bg-success-600/15 text-success-600 shrink-0 rounded-full p-3">
								<CheckCircle2Icon className="size-8" strokeWidth={1.75} />
							</div>
							<div className="min-w-0 space-y-2">
								<div>
									<h1 className="text-2xl font-bold tracking-tight md:text-3xl">Thank you for your order!</h1>
									<p className="text-muted-foreground mt-1 text-sm md:text-base">We&apos;ll keep you updated as your order progresses.</p>
								</div>
								<div className="flex flex-wrap items-center gap-2 pt-1">
									<Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs">
										<PackageIcon data-icon="inline-start" />
										{itemCount} {itemCount === 1 ? "item" : "items"}
									</Badge>
									<Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs">
										<ReceiptIcon data-icon="inline-start" />
										{formatCentsToDollar(normalizedSale.cents)}
									</Badge>
									<Badge variant="outline" className="font-mono text-xs">
										#{params.order_id}
									</Badge>
								</div>
							</div>
						</div>
					</div>
					<CardContent className="px-4 py-6 md:px-8 md:py-8">
						<Progress sale={normalizedSale} />
					</CardContent>
				</>
			) : (
				<CardContent className="px-6 py-12 text-center md:px-10">
					<p className="text-muted-foreground italic">Could not find Order. Try refreshing the page, or contact support.</p>
				</CardContent>
			)}
		</Card>
	);
}

async function completePaypalPayment(sale: PendingSaleDocument): Promise<SaleDocument | PendingSaleDocument> {
	await paypal.updateOrderDetails(sale);

	let completed_sale: SaleDocument | undefined = undefined;
	if (await sale.shouldHoldForReview()) {
		const success = await doPaypalAuthorization(sale);
		if (success) completed_sale = await doPaypalReview(sale);
	} else {
		const auth_success = await doPaypalAuthorization(sale);
		if (!auth_success) return sale;

		const capture_success = await doPaypalCapture(sale);
		if (capture_success) {
			completed_sale = await doPaypalTransfer(sale);
			if (completed_sale) await postSale(completed_sale.toObject());
		}
	}

	return completed_sale || sale;
}

function normalizeSale(sale: SaleDocument | PendingSaleDocument): ISale | IPendingSale {
	const normalized = sale.toObject();
	normalized._id = sale._id.toString();
	return normalized;
}

async function doPaypalReview(sale: PendingSaleDocument): Promise<SaleDocument | undefined> {
	const existing = await Sale.findById(sale._id);
	if (existing) return existing;

	let completed_sale: SaleDocument | undefined = undefined;
	try {
		const session = await mongoose.startSession();
		await session.withTransaction(async () => {
			completed_sale = await holdSaleForReview(sale.toObject(), session);
			await PendingSale.deleteOne({ _id: sale._id }, { session });
		});
		await session.endSession();
		Logs.log("system", "sale_held_for_review", sale._id.toString(), ELogLevel.INFO);
	} catch (err) {
		Logs.log("system", "paypal_review_init_fail", err, ELogLevel.ERROR);
		await Promise.all([refundPayment(sale, false), MongoItem.unsetPending(sale)]);
		return;
	}

	return completed_sale!;
}
async function doPaypalTransfer(sale: PendingSaleDocument): Promise<SaleDocument | undefined> {
	let completed_sale: SaleDocument | undefined = undefined;
	try {
		const session = await mongoose.startSession();
		await session.withTransaction(async () => {
			completed_sale = await transferItems(sale.toObject(), session);
			await PendingSale.deleteOne({ _id: sale._id }, { session });
		});
		await session.endSession();
	} catch (err) {
		Logs.log("system", "paypal_transfer_fail", err, ELogLevel.ERROR);
		await Promise.all([refundPayment(sale, false), MongoItem.unsetPending(sale)]);
		return;
	}

	return completed_sale!;
}
