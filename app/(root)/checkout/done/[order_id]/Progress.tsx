"use client";

import { useCartContext, useUserContext } from "@/(root)/components/Providers";
import { useNotificationContext } from "@/(root)/components/Providers/NotificationProvider";
import TextLink from "@/(root)/components/TextLink";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { fireDeliveryConfetti } from "@/lib/client/confetti";
import { showNotificationError } from "@/lib/client";
import { dismissTrustpilotReviewPrompt, isTrustpilotReviewPromptDismissed } from "@/lib/client/trustpilot";
import { hasRole } from "@/lib/shared/user";
import { cn } from "@/lib/utils";
import { IPendingSale, ISale, SaleStatus } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { CheckIcon, CircleCheckIcon, CreditCardIcon, PackageCheckIcon, ShoppingBagIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IoArrowRedoOutline } from "react-icons/io5";
import { LuExternalLink } from "react-icons/lu";
import { SiTrustpilot } from "react-icons/si";
import { withdrawSaleItems } from "../../actions";

const TRUSTPILOT_URL = "https://www.trustpilot.com/review/ctrade.tf";

const status_list: SaleStatus[] = ["open", "paid", "ready", "delivered"];

const step_icons = [ShoppingBagIcon, CreditCardIcon, PackageCheckIcon, CircleCheckIcon];

export default function Progress({ sale }: { sale: ISale | IPendingSale }) {
	const { user } = useUserContext();
	const { clearCart, clearCheckoutItems } = useCartContext();
	const { onEvent, removeEvent } = useNotificationContext();

	const [status, setStatus] = useState<SaleStatus>(sale.status);
	const [showReviewDialog, setShowReviewDialog] = useState(false);
	const prevStatusRef = useRef<SaleStatus>(sale.status);

	const activeIndex = statusToProgressIndex(status);
	const failed = statusIsFailed(status);
	const delivered = status === "delivered";

	useEffect(() => {
		clearCartOnPaidStatus(status);
		if (finished(status)) return;

		const event_id = onEvent(notification => {
			if (notification.message.startsWith(sale._id)) {
				const status = notification.event_type!;
				setStatus(status);

				clearCartOnPaidStatus(status);

				if (notification.message.includes(";")) {
					const email = notification.message.split(";")[1];
					sale.confirmation = { email };
				} else if (status == "review") sale.confirmation = undefined;
			}
		});
		return () => removeEvent(event_id);
	}, []);

	useEffect(() => {
		if (status === "delivered" && prevStatusRef.current !== "delivered") {
			fireDeliveryConfetti();
			if (!isTrustpilotReviewPromptDismissed()) setShowReviewDialog(true);
		}
		prevStatusRef.current = status;
	}, [status]);

	function permanentlyDismissReviewPrompt() {
		dismissTrustpilotReviewPrompt();
		setShowReviewDialog(false);
	}

	return (
		<div className="space-y-8">
			<ol className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-2">
				{status_list.map((base_status, index) => {
					const StepIcon = step_icons[index];
					const isComplete = index < activeIndex;
					const isActive = index === activeIndex;
					const isPending = index > activeIndex;

					return (
						<li key={base_status} className="relative flex flex-col items-center text-center">
							{index < status_list.length - 1 && (
								<div
									aria-hidden
									className={cn(
										"bg-border absolute top-5 hidden h-0.5 md:block",
										index < 2 ? "left-[calc(50%+1.25rem)] w-[calc(100%-2.5rem)]" : "left-[calc(50%+1.25rem)] w-[calc(100%-2.5rem)]",
										isComplete && "bg-primary",
										isActive && !failed && "from-primary to-border bg-linear-to-r",
										isActive && failed && "from-destructive to-border bg-linear-to-r"
									)}
								/>
							)}

							<div
								className={cn(
									"relative z-10 flex size-10 items-center justify-center rounded-full border-2 transition-all duration-300",
									isComplete && "border-primary bg-primary text-primary-foreground",
									isActive && !failed && "border-primary bg-background text-brand shadow-primary/15 shadow-[0_0_0_4px]",
									isActive && failed && "border-destructive bg-background text-destructive shadow-destructive/15 shadow-[0_0_0_4px]",
									isPending && "border-muted-foreground/25 bg-muted/50 text-muted-foreground/50"
								)}
							>
								{isComplete ? <CheckIcon className="size-5" strokeWidth={2.5} /> : <StepIcon className="size-4" strokeWidth={isActive ? 2 : 1.75} />}
							</div>

							<p
								className={cn(
									"mt-2.5 text-xs font-semibold tracking-wide uppercase md:text-sm",
									isActive && !failed && "text-foreground",
									isActive && failed && "text-destructive",
									isComplete && "text-brand",
									isPending && "text-muted-foreground/50"
								)}
							>
								{makeTitle(index, status)}
							</p>

							{isActive && showSpinner(index) && <Spinner className="text-brand mt-2 size-4" />}
						</li>
					);
				})}
			</ol>

			<div
				className={cn(
					"rounded-xl border p-5 transition-colors md:p-6",
					failed && "border-destructive/30 bg-destructive/5",
					delivered && "border-success-600/30 bg-success-600/5",
					!failed && !delivered && "border-border bg-muted/30"
				)}
			>
				<div className="text-muted-foreground mb-1 text-xs font-medium tracking-wider uppercase">Current status</div>
				<div className="text-foreground text-base leading-relaxed md:text-lg">{makeDescription(activeIndex, status)}</div>
			</div>

			{delivered && (
				<div className="flex justify-center md:justify-end">
					<a href={TRUSTPILOT_URL} target="_blank" rel="noopener noreferrer" onClick={permanentlyDismissReviewPrompt}>
						<Button variant="outline" className="gap-2 border-[#00b67a]/40 bg-[#00b67a]/5 text-[#00b67a] hover:bg-[#00b67a]/10 hover:text-[#00945f]">
							<SiTrustpilot className="size-5" />
							Review us on Trustpilot
						</Button>
					</a>
				</div>
			)}

			<Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
				<DialogContent>
					<DialogHeader className="items-center text-center">
						<div className="bg-success-600/15 text-success-600 mb-2 flex size-14 items-center justify-center rounded-full">
							<CircleCheckIcon className="size-8" />
						</div>
						<DialogTitle className="text-xl">Your order has been delivered!</DialogTitle>
						<DialogDescription className="text-base">
							We hope you&apos;re happy with your purchase. Would you take a moment to share your experience on Trustpilot? It helps other players discover
							CTrade.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter className="flex-col justify-between gap-2 border-0 bg-transparent sm:items-center">
						<Button variant="ghost" className="text-muted-foreground sm:flex-1" onClick={permanentlyDismissReviewPrompt}>
							Don&apos;t show again
						</Button>
						<Button asChild className="w-full gap-2 bg-[#00b67a] text-white hover:bg-[#00945f] sm:w-auto">
							<a href={TRUSTPILOT_URL} target="_blank" rel="noopener noreferrer" onClick={permanentlyDismissReviewPrompt}>
								<SiTrustpilot className="size-5" />
								Leave a review
							</a>
						</Button>
						<Button variant="outline" className="sm:flex-1" onClick={() => setShowReviewDialog(false)}>
							Maybe later
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);

	function showSpinner(index: number) {
		if (index != statusToProgressIndex(status)) return false;
		return ["open", "paid", "trade_sent", "ready"].includes(status);
	}
	function clearCartOnPaidStatus(status: SaleStatus) {
		if (status == "ready" || status == "trade_failed" || status == "paid" || status == "delivered") {
			clearCart();
			clearCheckoutItems();
		}
	}

	function finished(status: SaleStatus) {
		if (statusIsFailed(status)) {
			if ((status == "trade_declined" || status == "trade_failed") && !hasRole(user, ERoles.SELLER)) return false;
			return true;
		}

		return status == "delivered";
	}

	function makeTitle(i: number, status: SaleStatus): string {
		switch (i) {
			case 0:
				if (status == "expired") return "Expired";
				else return "Order received";
			case 1:
				if (status == "failed") return "Payment failed";
				if (status == "canceled") return "Canceled";
				return "Payment processed";
			case 2:
				if (status == "review") {
					if (sale.confirmation?.email && !sale.confirmation.confirmed) return "Confirm your order";
					else return "Under review";
				}
				if (status == "trade_failed") return "Delivery failed";
				if (status == "refunded") return "Refunded";
				return "Order is ready";
			case 3:
				if (status == "trade_failed") return "Delivered to Site Inventory";
				if (status == "trade_declined") return "Delivery was not accepted";
				return "Delivered";
			default:
				return "";
		}
	}
	function makeDescription(i: number, status: SaleStatus): ReactNode {
		switch (i) {
			case 0:
				if (status == "expired") return "Your order has expired. Please try again.";
				else if (sale.payment.method == "keys") return <p>Your offer has been sent. {tradeOfferLink(sale)}</p>;
				else if (sale.payment.method == "crypto")
					return (
						<div>
							<p>We have received your order. Our payment provider will notify us once the payment is processed.</p>
						</div>
					);
				else return "We have received your order. Our payment provider will notify us once the payment is processed.";
			case 1:
				if (status == "failed") return "Your payment has failed. Please try again.";
				if (status == "canceled") return "Your order has been canceled.";
				return "Your payment has been processed. Your items are being prepared for delivery.";
			case 2:
				if (status == "review") {
					if (sale.confirmation?.email && !sale.confirmation.confirmed)
						return (
							<div>
								<p>
									We have sent a confirmation email to <span className="font-semibold">{sale.confirmation.email}</span>. Please click the link in the
									email to confirm your order.
								</p>
								<p>
									If you did not receive the email, please check your spam folder or{" "}
									<TextLink href="/support" className="underline">
										contact support
									</TextLink>
									.
								</p>
							</div>
						);
					else
						return "Your order is under review. Some orders are held to prevent fraud. We will notify you once it has been approved. This can take up to a few hours.";
				}
				if (status == "refunded") {
					const text = "Your purchase failed, and your payment has been refunded.";
					const extra = sale.payment.method == "card" ? " Please allow a few hours to days for the refund to appear in your account." : "";
					return text + extra;
				}
				if (status == "trade_failed") {
					return (
						<div className="flex flex-row flex-wrap items-center justify-between gap-4">
							<p>Failed to send your trade offer.</p>
							<Button onClick={() => attemptWithdraw(sale)}>Retry</Button>
						</div>
					);
				}
				return <p>Your trade offer has been sent. {tradeOfferLink(sale)}</p>;
			case 3:
				if (status == "trade_failed") {
					if (hasRole(user, ERoles.SELLER)) {
						return (
							<p className="flex flex-row flex-wrap gap-1">
								Failed to send your trade offer. Your items have been added to your <SiteInventoryLink /> instead.
							</p>
						);
					} else {
						return (
							<div className="flex flex-row flex-wrap justify-between gap-4">
								<p>Failed to send your trade offer. This is usually an issue with Steam.</p>
								<Button onClick={() => attemptWithdraw(sale)}>Retry</Button>
							</div>
						);
					}
				}
				if (status == "trade_declined") {
					if (hasRole(user, ERoles.SELLER)) {
						return (
							<p className="flex flex-row flex-wrap gap-1">
								The delivery was not accepted. Your items have been added to your <SiteInventoryLink /> instead.
							</p>
						);
					} else {
						return (
							<div className="flex flex-row flex-wrap justify-between gap-4">
								<p>The delivery was not accepted.</p>
								<Button onClick={() => attemptWithdraw(sale)}>Retry</Button>
							</div>
						);
					}
				}
				if (sale.auto_withdraw || sale.payment.method == "keys") {
					const show_dashboard_link = hasRole(user, ERoles.SELLER) && !sale.auto_withdraw;
					return (
						<div className="flex w-full flex-row flex-wrap items-center justify-between gap-4">
							<p>Your items have been delivered. Thank you for using CTrade!</p>
							<a href={show_dashboard_link ? "/dashboard" : "/"}>
								<Button>{show_dashboard_link ? "View Items" : "Continue Shopping"}</Button>
							</a>
						</div>
					);
				}
				return (
					<p className="flex flex-row flex-wrap gap-1">
						Your items have been added to your <SiteInventoryLink />
					</p>
				);
			default:
				return "";
		}
	}

	function statusToProgressIndex(status: SaleStatus): number {
		switch (status) {
			case "open":
			case "expired":
				return 0;
			case "paid":
			case "failed":
			case "canceled":
				return 1;
			case "ready":
			case "review":
			case "refunded":
			case "trade_sent":
			case "trade_failed":
				if (status == "trade_failed" && hasRole(user, ERoles.SELLER)) return 3;
				return 2;
			case "delivered":
			case "trade_declined":
			case "trade_failed":
				return 3;
			default:
				return 0;
		}
	}

	function statusIsFailed(status: SaleStatus): boolean {
		return (
			status == "expired" ||
			status == "failed" ||
			status == "canceled" ||
			status == "refunded" ||
			((status == "trade_failed" || status == "trade_declined") && !hasRole(user, ERoles.SELLER))
		);
	}
}

async function attemptWithdraw(sale: ISale | IPendingSale) {
	try {
		const response = await withdrawSaleItems(sale);
		if (response) showNotificationError(response);
	} catch (err) {
		console.error(err);
		showNotificationError("An error occured.");
	}
}
function tradeOfferLink(sale: ISale | IPendingSale) {
	if (sale.trade_ids?.length == 1) {
		return (
			<span className="flex flex-row gap-1">
				<TextLink href={`https://steamcommunity.com/tradeoffer/${sale.trade_ids[0]}`} target="_blank" className="flew-row flex items-center gap-1">
					Go here to accept it <LuExternalLink className="text-lg" />
				</TextLink>
			</span>
		);
	} else {
		return (
			<span className="flex flex-row gap-1">
				Go to your
				<TextLink href="https://steamcommunity.com/my/tradeoffers" target="_blank" className="flew-row flex items-center gap-1">
					Steam Trade Offers <LuExternalLink className="text-lg" />
				</TextLink>
				to complete the trade.
			</span>
		);
	}
}

function SiteInventoryLink() {
	return (
		<TextLink href="/dashboard#items" className="flew-row inline-flex items-center gap-1">
			Site Inventory <IoArrowRedoOutline className="text-lg" />
		</TextLink>
	);
}
