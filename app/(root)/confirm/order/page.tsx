import { DEFAULT_RISK_SCORE, MAX_RISK_SCORE } from "@/api/config";
import { abortSale, finishTransfer } from "@/api/controllers/sale";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { Metadata } from "next";
import Redirect from "./Redirect";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { IoArrowBack } from "react-icons/io5";
import { finished_sale_states, unmodifiable_sale_states } from "@/types";
import Logs from "@/mongo/Logs";

export const maxDuration = 120;

export const metadata: Metadata = {
	title: "Order confirmation"
};

/* 
on checkout done check if should hold for review.
 if should hold, and used paypal and email not verified, send verification email
on verification email click, reduce risk score by 4 and continue holding for normal review or release order

on confirm:
  unset email confirmation field
  unset user pending email field
  add email to users verified emails
  find other orders with same email and confirm them
  reduce risk score by 4, potentially release orders

on cancel:
  unset email confirmation field
  unset user pending email field
  cancel + refund order
*/

export default async function ConfirmOrderPage(props: { searchParams?: Promise<{ order_id?: string; token?: string; cancel?: string }> }) {
	const { order_id, token, cancel } = (await props.searchParams) || {};
	if (!order_id || !token) return showError("Invalid confirmation link");

	const sale = await Sale.findById(order_id);
	if (!sale) return showError("Invalid confirmation link");

	const already_done = finished_sale_states.includes(sale.status);
	const already_cancelled = !already_done && unmodifiable_sale_states.includes(sale.status);

	const sale_email = sale.confirmation?.email;
	if (!already_done && !already_cancelled && sale_email && token && sale.confirmation?.token === token) {
		if (cancel) {
			// cancel order
			try {
				await abortSale(sale);
				Logs.log(sale.buyer, "sale_cancelled", order_id);
			} catch {
				return showError("Failed to cancel order.");
			}
		} else {
			// confirm orders
			try {
				await Promise.all([confirmAllOrders(), confirmUserEmail()]);
			} catch {
				return showError("Failed to confirm order.");
			}

			async function confirmAllOrders() {
				const [confirm_orders, user] = await Promise.all([
					Sale.find({ buyer: sale!.buyer, status: "review", "confirmation.email": sale_email, "confirmation.confirmed": { $ne: true } }),
					User.getUserBySteamId(sale!.buyer)
				]);

				for (let order of confirm_orders) {
					// confirm one at a time to avoid conflicts
					if (!order.risk_rating) order.risk_rating = { value: 0 };
					if (!order.risk_rating.good) order.risk_rating.good = {};
					order.risk_rating.good.paypal_email_verified = true;
					order.confirmation!.confirmed = true;

					order.risk_rating.value -= 3;
					order.markModified("risk_rating.good");

					await order.save();

					if (order.risk_rating.value + (user?.risk_rating?.value ?? DEFAULT_RISK_SCORE) <= MAX_RISK_SCORE) {
						await finishTransfer(order._id!);
					}

					Logs.log(order.buyer, "sale_confirmed", order_id);
				}
			}
			async function confirmUserEmail() {
				const user = await User.getUserBySteamId(sale!.buyer);
				if (user) {
					if (!user.risk_rating) user.risk_rating = { value: 0, last_check: 0 };
					if (!user.risk_rating.verified_paypal_emails) user.risk_rating.verified_paypal_emails = [];
					if (!user.risk_rating.verified_paypal_emails.includes(sale_email!)) user.risk_rating.verified_paypal_emails.push(sale_email!);
					await user.save();
				}
			}
		}
	}

	return (
		<div>
			<Button asChild className="mb-8">
				<Link href="/">
					<IoArrowBack data-icon="inline-start" />
					Back Home
				</Link>
			</Button>

			<div className="text-muted-foreground flex w-full flex-col items-center justify-center text-center">
				<div className="my-4 text-2xl">{makeTitle()}</div>
				{!already_done && (cancel || already_cancelled) ? <p>You can close this page now.</p> : <Redirect order_id={order_id} />}
			</div>
		</div>
	);

	function makeTitle() {
		if (already_done) return "Order has already been confirmed.";
		if (already_cancelled) return "Order has already been cancelled.";
		if (cancel) return "Order cancelled.";
		return "Order confirmed.";
	}
}

function showError(message: string) {
	return (
		<div className="flex w-full flex-col text-center">
			<div className="text-muted-foreground mt-4 w-full text-center text-2xl">{message}</div>
		</div>
	);
}
