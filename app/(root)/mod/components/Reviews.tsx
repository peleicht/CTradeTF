"use client";

import UserAvatar from "@/(root)/components/UserAvatar";
import { JSONToText, showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { formatCentsToDollar, waitFor } from "@/lib/shared/util";
import { ReviewSale } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import Link from "next/link";
import { useEffect, useState } from "react";
import { approveReview, rejectReview, demandKYC } from "../actions";
import UserInfoBox from "./UserInfoBox";

function getReviewSales() {
	return makeFetch<ReviewSale[]>(`/api/private/mods/tickets/reviews`);
}

export default function Reviews({ initial_reviews }: { initial_reviews: ReviewSale[] }) {
	const [sales, setSales] = useState<ReviewSale[] | undefined>(initial_reviews);

	useEffect(() => {
		getReviewSales().then(setSales);
	}, []);

	return (
		<div>
			<p className="mb-4 text-3xl">Review Sales</p>
			{sales?.length == 0 ? (
				<p className="mt-6 w-full text-center text-lg text-gray-600 italic dark:text-gray-300">No reviews to show.</p>
			) : (
				<Card>
					<CardContent>
						<Accordion type="single" collapsible className="w-full">
							{sales!.map((sale, i) => (
								<AccordionItem key={i} value={sale._id}>
									<AccordionTrigger>
										<div className="flex flex-col items-start gap-0.5">
											<span>{makeTitle(sale)}</span>
											<span className="text-muted-foreground text-sm font-normal">{sale.buyer.username}</span>
										</div>
									</AccordionTrigger>
									<AccordionContent>
										<ReviewBody sale={sale} key={sale._id} />
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</CardContent>
				</Card>
			)}
		</div>
	);

	function ReviewBody({ sale }: { sale: ReviewSale }) {
		const [loading, setLoading] = useState(false);
		const [isKYCModalOpen, setIsKYCModalOpen] = useState(false);

		return (
			<div className="flex flex-col gap-1 px-2">
				<div className="flex flex-row flex-wrap justify-between gap-2 text-lg">
					<span>Order #{sale._id}</span>
					<span>{new Date(sale.timestamp).toLocaleString()}</span>
				</div>

				<Link className="mt-2 flex flex-row items-center gap-2" href={"http://steamcommunity.com/profiles/" + sale.buyer.steam_id} target="_blank">
					<UserAvatar src={sale.buyer.avatar_small} width={40} />
					<span className="text-lg">{sale.buyer.username}</span>
				</Link>

				{sale.confirmation &&
					(sale.confirmation.confirmed ? (
						<p className="text-success">Sale confirmed via {sale.confirmation.email}</p>
					) : (
						<p className="bold text-warning">Confirmation email sent to {sale.confirmation.email}</p>
					))}
				{sale.kyc_required && <p className="bold text-warning">KYC request sent to buyer</p>}

				<div className="mt-4 flex max-w-full flex-row flex-wrap justify-around gap-4 whitespace-break-spaces lg:flex-nowrap">
					{/* Condensed info */}
					<div className="flex flex-col gap-6 lg:w-1/2">
						<UserInfoBox user={sale.buyer} show_referred_by />
						{sale.buyer.risk_rating?.kyc?.status == "verified" && (
							<p className="bold">
								KYC verified as{" "}
								<p className="italic">
									{sale.buyer.risk_rating.kyc.data?.verified_outputs?.first_name} {sale.buyer.risk_rating.kyc.data?.verified_outputs?.last_name}
								</p>
							</p>
						)}

						<div className="my-2 flex w-full flex-row flex-wrap items-center justify-between">
							<p className="whitespace-nowrap">Sale risk rating: {sale.risk_rating?.value}</p>

							<div>
								{sale.risk_rating?.good && <span>Good: {JSONToText(sale.risk_rating.good)}</span>}
								{sale.risk_rating?.bad && <span>Bad: {JSONToText(sale.risk_rating.bad)}</span>}
							</div>
						</div>
					</div>

					{/* Payment info */}
					{sale.payment.payment_data && <div className="flex flex-col items-center text-sm lg:w-1/2">{PaymentData({ sale })}</div>}
				</div>

				<p className="mt-3 text-xl">Items</p>
				{sale.items.map(item => (
					<div key={item.ids[0]} className="flex flex-row justify-between gap-2">
						<div className="flex flex-row gap-2">
							<p>{item.ids.length}x</p>
							<p>{item.item.name}</p>
						</div>
						<p>{formatCentsToDollar(item.price_per_item)} each</p>
					</div>
				))}

				<Separator className="my-2" />
				{sale.promo_codes?.length ? (
					<p className="w-full text-right italic">Promo codes used: {sale.promo_codes.map(p => `${p.code} (${p.description})`).join(", ")}</p>
				) : undefined}
				<p className="mt-1 w-full text-right">Total: {formatCentsToDollar(sale.cents)}</p>

				{sale.payment.from_balance > 0 ? (
					<div className="ml-auto">
						<p>Paid {formatCentsToDollar(sale.payment.from_balance)} via balance</p>
						<p>
							Paid {formatCentsToDollar(sale.cents - sale.payment.from_balance)} via {sale.payment.method}
						</p>
					</div>
				) : (
					<p className="w-full text-right">Paid via {sale.payment.method}</p>
				)}

				<div className="mt-4 flex w-full flex-col gap-2 md:flex-row">
					<div className="w-full">
						<Button className="w-full" variant="destructive" disabled={loading} onClick={() => reject(sale._id)}>
							{loading ? <Spinner /> : "Reject"}
						</Button>
					</div>
					{!["required", "pending", "verified"].includes(sale.buyer.risk_rating?.kyc?.status || "") && (
						<Button className="min-w-fit bg-amber-500 text-white hover:bg-amber-600" disabled={loading} onClick={() => setIsKYCModalOpen(true)}>
							{loading ? <Spinner /> : <p>Demand KYC</p>}
						</Button>
					)}
					<div className="w-full">
						<Button className="w-full" disabled={loading} onClick={() => approve(sale._id)}>
							{loading ? <Spinner /> : "Approve"}
						</Button>
					</div>
				</div>

				<Dialog open={isKYCModalOpen} onOpenChange={setIsKYCModalOpen}>
					<DialogContent className="sm:max-w-2xl">
						<DialogHeader>
							<DialogTitle>Confirm KYC Demand</DialogTitle>
							<DialogDescription>Are you sure you want to demand KYC verification for this order?</DialogDescription>
						</DialogHeader>
						<div className="flex flex-col gap-2">
							<p className="text-sm">
								<strong>Order:</strong> #{sale._id}
							</p>
							<p className="text-sm">
								<strong>Buyer:</strong> {sale.buyer.username}
							</p>
							<p className="text-sm">
								<strong>Amount:</strong> {formatCentsToDollar(sale.cents)}
							</p>
							<p className="text-warning text-sm">This action will send a KYC verification request to the buyer and cannot be undone.</p>
						</div>
						<DialogFooter>
							<Button variant="outline" onClick={() => setIsKYCModalOpen(false)}>
								Cancel
							</Button>
							<Button
								className="bg-amber-500 text-white hover:bg-amber-600"
								disabled={loading}
								onClick={() => {
									setIsKYCModalOpen(false);
									demandKYCForSale(sale._id, true);
								}}
							>
								{loading ? <Spinner /> : "Confirm (With Selfie)"}
							</Button>
							<Button
								className="bg-amber-500 text-white hover:bg-amber-600"
								disabled={loading}
								onClick={() => {
									setIsKYCModalOpen(false);
									demandKYCForSale(sale._id, false);
								}}
							>
								{loading ? <Spinner /> : "Confirm"}
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		);

		async function approve(id: string) {
			setLoading(true);

			try {
				await approveReview(id);
				setSales(sales!.filter(sale => sale._id != id));
				showNotification("Sale approved");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occurred");
			}

			await waitFor(2);
			setLoading(false);
		}
		async function reject(id: string) {
			setLoading(true);

			try {
				await rejectReview(id);
				setSales(sales!.filter(sale => sale._id != id));
				showNotification("Sale rejected");
			} catch (err) {
				console.error(err);
				showNotificationError("An error occurred");
			}

			await waitFor(2);
			setLoading(false);
		}
		async function demandKYCForSale(id: string, request_selfie: boolean) {
			setLoading(true);

			try {
				const success = await demandKYC(id, request_selfie);
				if (!success) throw "Failed to demand KYC";

				showNotification("KYC demanded for this order");
				setSales(sales!.map(sale => (sale._id == id ? { ...sale, kyc_required: true } : sale)));
			} catch (err) {
				console.error(err);
				showNotificationError("An error occurred");
			}

			await waitFor(2);
			setLoading(false);
		}
	}
}

function makeTitle(sale: ReviewSale) {
	const price = formatCentsToDollar(sale.cents);
	const first_item = sale.items[0].item.name;
	const first_item_count = sale.items[0].ids.length;
	const rest_item_count = sale.items.slice(1).reduce((acc, item) => acc + item.ids.length, 0);

	let first_item_text = "";
	if (first_item_count > 1) first_item_text = first_item_count + "x ";
	first_item_text += first_item;

	const rest_item_text = rest_item_count > 0 ? ` + ${rest_item_count} more` : "";

	return `${price} - ${first_item_text} ${rest_item_text}`;
}

function PaymentData({ sale }: { sale: ReviewSale }) {
	const data = sale.payment.payment_data;
	if (!data) return null;

	const method = sale.payment.method;
	switch (method) {
		case "card":
			return JSONToText({
				customer_details: data.checkout.customer_details,
				payment_method_options: data.checkout.payment_method_options,
				payment_status: data.checkout.payment_status,
				amount_captured: data.charge?.amount_captured,
				amount_refunded: data.charge?.amount_refunded,
				billing_details: data.charge?.billing_details,
				currency: data.charge?.currency,
				disputed: data.charge?.disputed,
				outcome: data.charge?.outcome,
				payment_method_details: data.charge?.payment_method_details,
				status: data.charge?.status
			});
		case "paypal":
			delete data.purchase_units;
			delete data.links;
			delete data.payer; // duplicate of payment_source
			return JSONToText(data);
		default:
			return null;
	}
}
