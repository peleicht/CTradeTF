"use client";

import Dropdown from "@/(root)/components/Dropdown";
import { useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { showNotification, showNotificationError } from "@/lib/client";
import { formatCentsToDollar } from "@/lib/shared/util";
import { useState } from "react";
import { BiDollar } from "react-icons/bi";
import { initPayPalPayout } from "./payout_actions";

export default function PaypalForm({ onClose }: { onClose: () => void }) {
	const { user, setUser } = useUserContext();

	const [payout_email, setPayoutEmail] = useState(user?.emails[0] || "");
	const [amount, setAmount] = useState(0);

	const [loading, setLoading] = useState(false);

	return (
		<div>
			<p>Paypal payouts usually arrive instantly, but may take up to a few hours. 2% fee.</p>
			<div className="mt-4 flex flex-col gap-4">
				<Dropdown
					label="Paypal Email"
					description="Paypal email"
					defaultSelectedKeys={[payout_email]}
					disallowEmptySelection
					options={user!.emails.map(email => ({ key: email, name: email }))}
					onDropdownChange={([email]) => setPayoutEmail(email)}
				/>

				<TextInput
					label="Amount to payout"
					type="number"
					min={1}
					max={Math.min(user?.balance || 0, 10000)}
					autoComplete="off"
					onValueChange={v => setAmount(parseFloat(v))}
					startContent={<BiDollar className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
					isInvalid={amount != 0 && Boolean(invalidCurrencyError())}
					errorMessage={invalidCurrencyError()}
					description={
						amount && !isNaN(amount) ? "You will receive " + formatCentsToDollar(Math.ceil(amount * 0.98 * 10000) / 100, false) : "Enter your desired amount"
					}
				/>
			</div>

			<div className="mt-4 flex flex-row justify-end gap-2">
				<Button variant="ghost" onClick={onClose}>
					Cancel
				</Button>
				<Button variant="destructive" disabled={Boolean(invalidCurrencyError()) || loading} onClick={() => makePayout(onClose)}>
					{loading ? <Spinner data-icon="inline-start" /> : undefined}
					Send
				</Button>
			</div>
		</div>
	);

	async function makePayout(onClose: () => void) {
		if (invalidCurrencyError()) return;

		setLoading(true);

		try {
			const result = await initPayPalPayout(payout_email, Math.floor(amount * 100));
			if (typeof result == "string") {
				showNotificationError(result);
			} else {
				if (result) showNotification("Your payout has been sent successfully.");
				else showNotification("Payout is being processed. It will arrive within 1 day.");

				setLoading(false);
				onClose();
				if (user) setUser({ ...user, balance: user.balance - Math.floor(amount * 100) });
				return;
			}
		} catch {}

		setLoading(false);
	}
	function invalidCurrencyError() {
		if (isNaN(amount)) return "Invalid amount";
		if (amount < 1) return "Amount must be at least 1";
		if (amount * 100 > user!.balance) return "Insufficient balance";
		if (amount.toString().split(".")[1]?.length > 2) return "Amount can have at most 2 decimal places";
	}
}
