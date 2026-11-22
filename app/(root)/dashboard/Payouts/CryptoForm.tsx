import Dropdown from "@/(root)/components/Dropdown";
import { useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { showNotification, showNotificationError } from "@/lib/client";
import { formatCentsToDollar } from "@/lib/shared/util";
import { crypto_payout_currencies, crypto_payout_networks, CryptoPayoutCurrencies, CryptoPayoutInfo, CryptoPayoutNetworks } from "@/types";
import { useState } from "react";
import { BiDollar } from "react-icons/bi";
import { confirmCryptoPayout, initCryptoPayout } from "./payout_actions";

export default function CryptoForm({ onClose }: { onClose: () => void }) {
	const { user, setUser } = useUserContext();

	const [amount, setAmount] = useState(0);
	const [currency, setCurrency] = useState<CryptoPayoutCurrencies>("USDC");
	const [address, setAddress] = useState(localStorage.getItem("crypto_payout_address") || "");
	const [network, setNetwork] = useState<CryptoPayoutNetworks>("BASE");

	const [payout_id, setPayoutId] = useState<string | undefined>(undefined);
	const [converted_currency_estimate, setConvertedCurrencyEstimate] = useState<number | undefined>(undefined);
	const [fee_estimate, setFeeEstimate] = useState<number | undefined>(undefined);

	const [continue_loading, setContinueLoading] = useState(false);
	const [confirm_loading, setConfirmLoading] = useState(false);
	const [confirm_open, setConfirmOpen] = useState(false);

	return (
		<div>
			<p>Crypto payouts are usually instant, but may take up to a day to arrive. 1% fee.</p>
			<div className="wrap mt-4 flex flex-col gap-6">
				<TextInput
					label="Amount to payout in USD"
					type="number"
					min={1}
					max={Math.min(user?.balance || 0, 10000)}
					autoComplete="off"
					onValueChange={v => setAmount(parseFloat(v))}
					startContent={<BiDollar className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
					isInvalid={amount != 0 && Boolean(invalidCurrencyError())}
					errorMessage={invalidCurrencyError()}
				/>

				<Dropdown
					label="Currency"
					defaultSelectedKeys={[currency]}
					onDropdownChange={v => {
						setCurrency(v[0] as CryptoPayoutCurrencies);
						setConvertedCurrencyEstimate(undefined);
					}}
					options={crypto_payout_currencies.map(c => ({ key: c, name: c }))}
					description="Currently only USDC is supported."
				/>

				<Dropdown
					label="Network"
					defaultSelectedKeys={[network]}
					onDropdownChange={v => setNetwork(v[0] as CryptoPayoutNetworks)}
					options={crypto_payout_networks.map(c => ({ key: c, name: c }))}
					description="Currently only BASE is supported."
				/>

				<TextInput
					label="Crypto Address"
					type="text"
					placeholder="0x..."
					autoComplete="off"
					defaultValue={address}
					onValueChange={v => {
						setAddress(v);
						if (v == "") localStorage.removeItem("crypto_payout_address");
					}}
					description="Please ensure the address is correct. Funds sent to an incorrect address cannot be recovered."
					className="w-full max-w-160"
					isClearable
					onClear={() => {
						setAddress("");
						localStorage.removeItem("crypto_payout_address");
					}}
				/>
			</div>

			<div className="mt-4 flex flex-row justify-end gap-2">
				<Button variant="ghost" onClick={onClose}>
					Cancel
				</Button>
				<Button variant="destructive" disabled={Boolean(invalidCurrencyError()) || !address || continue_loading} onClick={() => continueForm()}>
					{continue_loading ? <Spinner data-icon="inline-start" /> : undefined}
					Continue
				</Button>
			</div>

			<ConfirmModal />
		</div>
	);

	async function continueForm() {
		if (invalidCurrencyError() || !address) return;

		setContinueLoading(true);

		try {
			const result = await initCryptoPayout(address, currency, network, Math.floor(amount * 100));
			if (typeof result == "string") showNotificationError(result);
			else if (!result) showNotificationError("Failed to initialize payout. Please try again later.");
			else {
				const info = result.info as CryptoPayoutInfo;
				setPayoutId(result.id);
				setConvertedCurrencyEstimate(info.converted_currency_estimate);
				setFeeEstimate(info.fee_estimate);
				setConfirmOpen(true);

				localStorage.setItem("crypto_payout_address", address);
			}
		} catch (error) {
			showNotificationError("Failed to estimate payout: " + error);
		}

		setContinueLoading(false);
	}

	function ConfirmModal() {
		if (!payout_id || !converted_currency_estimate || !fee_estimate) return null;

		const receive_amount = (converted_currency_estimate - fee_estimate).toFixed(6).replace(/\.?0+$/, "");

		return (
			<Dialog open={confirm_open} onOpenChange={setConfirmOpen}>
				<DialogContent className="sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle>Review Payout</DialogTitle>
					</DialogHeader>
					<div className="flex flex-col gap-1">
						<span>Sending {formatCentsToDollar(amount * 100, false)}</span>
						<span>
							You will receive an estimated {receive_amount} {currency} after all fees.
						</span>
					</div>

					<div className="mt-4 flex flex-wrap items-center gap-2">
						<p>Sending to</p>
						<code className="bg-muted rounded-md px-2 py-1 font-mono text-sm">{address}</code>
					</div>

					<div className="mt-1 flex flex-col gap-1 text-sm">
						<span>Arrival within zero to three business days.</span>
						<span>Received amount is an estimate. Actual amount may differ slightly.</span>
						<span>Ensure the addres is correct and supports the BASE network. Cryptocurrency sent to an incorrect address cannot be recovered.</span>
					</div>

					<div className="mt-4 flex flex-row justify-end gap-2">
						<Button variant="ghost" onClick={() => setConfirmOpen(false)}>
							Cancel
						</Button>

						<Button disabled={confirm_loading} onClick={() => makePayout(() => setConfirmOpen(false), onClose)}>
							{confirm_loading ? <Spinner data-icon="inline-start" /> : undefined}
							Send
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		);
	}

	async function makePayout(onContinueClose: () => void, onClose: () => void) {
		if (invalidCurrencyError() || !payout_id) return;

		setConfirmLoading(true);

		try {
			const result = await confirmCryptoPayout(payout_id);
			if (typeof result == "string") showNotificationError(result);
			else {
				if (result) showNotification("Your Payout is on its way!");
				else showNotification("Payout is being processed. It will be sent shortly.");

				setConfirmLoading(false);
				onClose();
				onContinueClose();

				if (user) setUser({ ...user, balance: user.balance - Math.floor(amount * 100) });
			}
		} catch {}

		setConfirmLoading(false);
	}

	function invalidCurrencyError() {
		if (isNaN(amount)) return "Invalid amount";
		if (amount < 1) return "Amount must be at least 1";
		if (amount * 100 > user!.balance) return "Insufficient balance";
		if (amount.toString().split(".")[1]?.length > 2) return "Amount can have at most 2 decimal places";
	}
}
