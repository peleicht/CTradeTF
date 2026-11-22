import Dropdown from "@/(root)/components/Dropdown";
import { useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { showNotification } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { AutomaticPayoutInfo, crypto_payout_currencies, crypto_payout_networks, CryptoPayoutCurrencies, CryptoPayoutNetworks } from "@/types";
import { useEffect, useState } from "react";
import { BiDollar } from "react-icons/bi";
import { deleteAutomaticPayout, setupAutomaticPayout } from "./payout_actions";

export default function AutomaticForm({ onClose }: { onClose: () => void }) {
	const { user } = useUserContext();

	const [known_automatic_payout_info_loading, setKnownAutomaticPayoutInfoLoading] = useState(true);
	const [submit_loading, setSubmitLoading] = useState(false);
	const [delete_loading, setDeleteLoading] = useState(false);

	const [current_automatic_payout, setCurrentAutomaticPayout] = useState<AutomaticPayoutInfo | undefined>();

	const [payout_method, setPayoutMethod] = useState<string>("paypal");
	const [min_balance_enabled, setMinBalanceEnabled] = useState(false);
	const [min_amount_enabled, setMinAmountEnabled] = useState(false);
	const [min_balance, setMinBalance] = useState(0);
	const [min_amount, setMinAmount] = useState(0);

	const [paypal_payout_email, setPaypalPayoutEmail] = useState(user?.emails[0] || "");

	const [crypto_currency, setCryptoCurrency] = useState<CryptoPayoutCurrencies>("USDC");
	const [crypto_network, setCryptoNetwork] = useState<CryptoPayoutNetworks>("BASE");
	const [crypto_address, setCryptoAddress] = useState(localStorage.getItem("crypto_payout_address") || "");

	const [max_key_price, setMaxKeyPrice] = useState(0);
	const [key_purchase_time, setKeyPurchaseTime] = useState(0);
	const [time_dropdown_options, setTimeDropdownOptions] = useState<{ key: string; name: string }[]>([]);

	useEffect(() => {
		getCurrentAutomaticPayout().then(info => {
			if (info) {
				setCurrentAutomaticPayout(info);

				setPayoutMethod(info.method);
				if (info.paypal_email) setPaypalPayoutEmail(info.paypal_email);
				setMaxKeyPrice(info.max_key_price || 0);
				setMinBalance(info.min_balance || 0);
				setMinAmount(info.min_amount || 0);
				setMinBalanceEnabled(Boolean(info.min_balance));
				setMinAmountEnabled(Boolean(info.min_amount));
				setKeyPurchaseTime(info.key_purchase_time || 0);
			}
			setKnownAutomaticPayoutInfoLoading(false);

			const date = new Date().toLocaleTimeString();
			const use_12_hour_format = date.includes("AM") || date.includes("PM");

			const local_time_dropdown_options = [];
			for (let i = 0; i < 24; i++) {
				const utcHour = i;
				const localDate = new Date(Date.UTC(1970, 0, 1, utcHour));
				const localTime = localDate.toLocaleTimeString([], {
					hour: "2-digit",
					minute: "2-digit",
					hour12: use_12_hour_format
				});
				local_time_dropdown_options.push({ key: String(utcHour), name: localTime });
			}

			setTimeDropdownOptions(local_time_dropdown_options);
			if (!info?.key_purchase_time) {
				setKeyPurchaseTime(new Date().getUTCHours());
			}
		});
	}, []);

	return (
		<div className="flex flex-col gap-4">
			<p>Set up automatic Payouts to receive your earnings every day without lifting a finger!</p>

			{current_automatic_payout && (
				<p className="text-muted-foreground italic">You have already activated automatic payouts. You can update your settings below.</p>
			)}

			{known_automatic_payout_info_loading ? (
				<div className="flex w-full justify-center">
					<Spinner />
				</div>
			) : (
				<div className="flex flex-col gap-4">
					<Dropdown
						label="Payout method"
						selectedKeys={[payout_method!]}
						disallowEmptySelection
						options={[
							{ key: "paypal", name: "Paypal" },
							{ key: "crypto", name: "Crypto" },
							{ key: "keys", name: "Keys" }
						]}
						onDropdownChange={([method]) => setPayoutMethod(method)}
					/>

					{payout_method == "paypal" && (
						<Dropdown
							label="Paypal Email"
							selectedKeys={[paypal_payout_email]}
							disallowEmptySelection
							options={user!.emails.map(email => ({ key: email, name: email }))}
							onDropdownChange={([email]) => setPaypalPayoutEmail(email)}
						/>
					)}

					{payout_method == "crypto" && (
						<div>
							<Dropdown
								label="Currency"
								defaultSelectedKeys={[crypto_currency]}
								onDropdownChange={v => {
									setCryptoCurrency(v[0] as CryptoPayoutCurrencies);
								}}
								options={crypto_payout_currencies.map(c => ({ key: c, name: c }))}
								description="Currently only USDC is supported."
							/>

							<Dropdown
								label="Network"
								defaultSelectedKeys={[crypto_network]}
								onDropdownChange={v => setCryptoNetwork(v[0] as CryptoPayoutNetworks)}
								options={crypto_payout_networks.map(c => ({ key: c, name: c }))}
								description="Currently only BASE is supported."
							/>

							<TextInput
								label="Crypto Address"
								type="text"
								autoComplete="off"
								defaultValue={crypto_address}
								onValueChange={v => {
									setCryptoAddress(v);
									if (v == "") localStorage.removeItem("crypto_payout_address");
								}}
								description="Please ensure the address is correct. Funds sent to an incorrect address cannot be recovered."
								className="max-w-160"
								isClearable
								onClear={() => {
									setCryptoAddress("");
									localStorage.removeItem("crypto_payout_address");
								}}
							/>
						</div>
					)}

					{payout_method == "keys" && (
						<div className="mt-2">
							<p>This will automatically buy keys with your balance each day, sending them to you at the delivery time.</p>
							<p className="mt-2 mb-5">
								To avoid buying keys at a high price, you can set a maximum price. If keys are listed for more than this price, they will not be bought.
							</p>

							<div className="flex flex-row flex-wrap items-center gap-4">
								<TextInput
									label="Maximum Key Price"
									type="number"
									min={1}
									defaultValue={max_key_price ? String(max_key_price / 100) : undefined}
									autoComplete="off"
									isRequired
									startContent={<BiDollar className="pointer-events-none shrink-0 text-2xl text-muted-foreground" />}
									isInvalid={max_key_price != 0 && invalidCurrency(max_key_price)}
									onValueChange={v => setMaxKeyPrice(parseFloat(v) * 100)}
								/>

								<Dropdown
									label="Delivery Time"
									selectedKeys={[String(key_purchase_time)]}
									disallowEmptySelection
									options={time_dropdown_options}
									onDropdownChange={([time]) => setKeyPurchaseTime(parseInt(time))}
								/>
							</div>
						</div>
					)}

					<div>
						<div className="mt-4 flex flex-row items-center gap-2">
							<Checkbox id="min-balance" checked={min_balance_enabled} onCheckedChange={checked => setMinBalanceEnabled(checked === true)} />
							<Label htmlFor="min-balance">Maintain a minimum balance of</Label>

							<TextInput
								type="number"
								className="w-min min-w-24"
								size="sm"
								min={0}
								defaultValue={min_balance ? String(min_balance / 100) : undefined}
								step="any"
								autoComplete="off"
								onValueChange={v => setMinBalance(parseFloat(v) * 100)}
								isInvalid={min_balance_enabled && min_balance != 0 && invalidCurrency(min_balance)}
								startContent={<BiDollar className="pointer-events-none shrink-0 text-xl text-muted-foreground" />}
								classNames={{
									inputWrapper: "p-0"
								}}
							/>
						</div>
						<div className="mt-1 flex flex-row items-center gap-2">
							<Checkbox id="min-amount" checked={min_amount_enabled} onCheckedChange={checked => setMinAmountEnabled(checked === true)} />
							<Label htmlFor="min-amount">Only send payout with a minimum of</Label>

							<TextInput
								type="number"
								className="w-min min-w-24"
								size="sm"
								min={0}
								defaultValue={min_amount ? String(min_amount / 100) : undefined}
								step="any"
								autoComplete="off"
								onValueChange={v => setMinAmount(parseFloat(v) * 100)}
								isInvalid={min_amount_enabled && min_amount != 0 && invalidCurrency(min_amount)}
								startContent={<BiDollar className="pointer-events-none shrink-0 text-xl text-muted-foreground" />}
								classNames={{
									inputWrapper: "p-0"
								}}
							/>
						</div>
					</div>
				</div>
			)}

			<div className="mt-2 flex w-full flex-row justify-between gap-2">
				{current_automatic_payout && (
					<Button variant="ghost" className="text-destructive" disabled={delete_loading} onClick={deleteCurrentAutomaticPayout}>
						{delete_loading ? <Spinner data-icon="inline-start" /> : undefined}
						Disable automatic payouts
					</Button>
				)}

				<div className="ml-auto flex flex-row justify-end gap-2">
					<Button variant="ghost" onClick={onClose}>
						Cancel
					</Button>
					<Button variant="destructive" disabled={Boolean(!validInputs()) || submit_loading} onClick={() => sendAutomaticPayoutSetup(onClose)}>
						{submit_loading ? <Spinner data-icon="inline-start" /> : undefined}
						{current_automatic_payout ? "Update" : "Confirm"}
					</Button>
				</div>
			</div>
		</div>
	);

	async function sendAutomaticPayoutSetup(onClose: () => void) {
		if (!validInputs()) return;

		setSubmitLoading(true);

		try {
			const new_auto_payout = {
				method: payout_method as "paypal" | "crypto" | "keys",
				paypal_email: payout_method == "paypal" ? paypal_payout_email : undefined,
				crypto_currency: payout_method == "crypto" ? crypto_currency : undefined,
				crypto_network: payout_method == "crypto" ? crypto_network : undefined,
				crypto_address: payout_method == "crypto" ? crypto_address : undefined,
				max_key_price: payout_method == "keys" ? max_key_price : undefined,
				min_balance: min_balance_enabled ? min_balance : undefined,
				min_amount: min_amount_enabled ? min_amount : undefined,
				key_purchase_time: payout_method == "keys" ? key_purchase_time : undefined
			};
			const success = await setupAutomaticPayout(new_auto_payout);
			if (success) {
				showNotification("Automatic Payout setup " + (current_automatic_payout ? "updated" : "successful") + "!");
				setCurrentAutomaticPayout(new_auto_payout);
				onClose();

				if (payout_method == "crypto") localStorage.setItem("crypto_payout_address", crypto_address);
			}
		} catch {}

		setSubmitLoading(false);
	}
	async function deleteCurrentAutomaticPayout() {
		setDeleteLoading(true);

		try {
			const success = await deleteAutomaticPayout();
			if (success) {
				showNotification("Automatic Payouts disabled.");
				setCurrentAutomaticPayout(undefined);
				onClose();
			}
		} catch {}

		setDeleteLoading(false);
	}

	async function getCurrentAutomaticPayout() {
		try {
			const info = await makeFetch<AutomaticPayoutInfo>("/api/private/user/automatic-payout");
			if (info && "method" in info) return info;
		} catch {}
	}

	function validInputs() {
		if (payout_method == "keys" && invalidCurrency(max_key_price) && max_key_price > 0) return false;
		if (min_balance_enabled && invalidCurrency(min_balance)) return false;
		if (min_amount_enabled && invalidCurrency(min_amount)) return false;

		if (current_automatic_payout) {
			return (
				current_automatic_payout.method != payout_method ||
				(payout_method == "paypal" && current_automatic_payout.paypal_email != paypal_payout_email) ||
				(payout_method == "keys" && current_automatic_payout.max_key_price != max_key_price) ||
				(payout_method == "keys" && current_automatic_payout.key_purchase_time != key_purchase_time) ||
				(min_balance_enabled && min_balance != current_automatic_payout.min_balance) ||
				(!min_balance_enabled && current_automatic_payout.min_balance) ||
				(min_amount_enabled && min_amount != current_automatic_payout.min_amount) ||
				(!min_amount_enabled && current_automatic_payout.min_amount)
			);
		}

		return true;
	}
}

function invalidCurrency(num?: number) {
	return num === undefined || isNaN(num) || num < 0;
}
