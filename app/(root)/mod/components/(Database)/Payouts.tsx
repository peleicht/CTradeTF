"use client";

import Dropdown from "@/(root)/components/Dropdown";
import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { prettyText } from "@/item/client";
import { showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { RETURN_TRANSACTIONS_COUNT } from "@/lib/shared/config";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { DailyPayoutInfo, IPayout, payout_methods, PayoutInfo, PayoutStatus } from "@/types/payout";
import { useEffect, useState } from "react";
import { BiDollar } from "react-icons/bi";
import { LuReceiptText } from "react-icons/lu";
import { MobileField } from "./MobileField";
import PayoutVolumeChart from "./PayoutVolumeChart";

const payout_statuses = Object.values(PayoutStatus).filter(s => typeof s == "string") as string[];

function toDateInputValue(date: Date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

export default function Payouts() {
	const [days_amount, setDaysAmount] = useState("30");
	const [payout_stats, setPayoutStats] = useState<DailyPayoutInfo[]>([]);

	const [payouts, setPayouts] = useState<IPayout[]>([]);
	const [payout_info, setPayoutInfo] = useState<PayoutInfo | undefined>(undefined);

	const [user_filter, setUserFilter] = useState("");
	const [method_filter, setMethodFilter] = useState<string[]>([]);
	const [status_filter, setStatusFilter] = useState<string[]>([]);
	const [end_date, setEndDate] = useState<Date | undefined>(undefined);
	const [min_amount_filter, setMinAmountFilter] = useState<number | undefined>(undefined);
	const [max_amount_filter, setMaxAmountFilter] = useState<number | undefined>(undefined);
	const [page, setPage] = useState(1);
	const [max_pages, setMaxPages] = useState(1);

	useEffect(() => {
		if (page == 1) updatePayoutSearch();
		else {
			setPage(1);
			setMaxPages(1);
		}
	}, [user_filter, method_filter, status_filter, min_amount_filter, max_amount_filter, end_date]);
	useEffect(() => {
		updatePayoutSearch();
	}, [page]);
	useEffect(() => {
		getPayoutInfo().then(info => {
			if (info) setPayoutInfo(info);
		});
	}, []);
	useEffect(() => {
		updateStatsSearch();
	}, [days_amount, user_filter, method_filter, status_filter, min_amount_filter, max_amount_filter]);

	return (
		<div>
			{payout_info ? (
				<div className="flex flex-row flex-wrap justify-between gap-4">
					<div className="mt-2 flex flex-col gap-1 text-lg lg:ml-4">
						<div className="mb-1 grid grid-cols-2 gap-2">
							Outstanding Balance:
							<ListItem value={payout_info?.outstanding_balance} />
						</div>

						<div className="grid grid-cols-2 gap-2">
							Coinbase:
							<span className="text-lg whitespace-nowrap text-gray-600 italic dark:text-gray-300">
								{payout_info?.coinbase_balance_usdc.toFixed(2)} USDC (+{payout_info?.coinbase_balance_eth.toFixed(4)} ETH)
							</span>
						</div>

						<div className="grid grid-cols-2 gap-2">
							Stripe:
							<ListItem value={payout_info?.stripe_balance} />
						</div>

						<div className="grid grid-cols-2 gap-2">
							Paypal:
							<ListItem value={payout_info?.paypal_balance} />
						</div>

						<div className="grid grid-cols-2 gap-2">
							Uniwire:
							<ListItem value={payout_info?.uniwire_balance} />
						</div>

						<div className="grid grid-cols-2 gap-2">
							Kraken:
							<span className="text-lg whitespace-nowrap text-gray-600 italic dark:text-gray-300">
								{formatCentsToDollar(payout_info?.kraken_balance_usd, false)} USD{" "}
								{payout_info?.kraken_balance_usdc && payout_info?.kraken_balance_usdc > 10
									? "(" + payout_info.kraken_balance_usdc.toFixed(2) + " USDC)"
									: ""}
							</span>
						</div>
					</div>

					<div className="flex flex-col gap-1 text-lg lg:ml-4">
						Transfers:
						<div className="grid grid-cols-2 gap-2">
							Paypal-Bank:
							<ListItem value={payout_info?.paypal_bank_transfer} />
						</div>
						<div className="grid grid-cols-2 gap-2">
							Stripe-Bank:
							<ListItem value={payout_info?.stripe_bank_transfer} />
						</div>
					</div>
				</div>
			) : (
				<Skeleton className="h-48 w-full rounded-lg" />
			)}
			<div className="mt-4 flex flex-row flex-wrap items-center justify-center gap-2 xl:flex-nowrap">
				<div className="flex w-full max-w-md flex-col items-center justify-center gap-2">
					<TextInput
						label="Number of Days"
						labelPlacement="outside"
						className="w-52"
						size="md"
						type="number"
						value={days_amount}
						onValueChange={setDaysAmount}
					/>

					<div className="light:bg-white grid grid-cols-2 items-center justify-center gap-2 rounded-lg p-3">
						<p className="text-lg">Payout Count:</p>
						<StatsListItem value="count" format_dollar={false} />

						<p className="text-lg">Payout Volume:</p>
						<StatsListItem value="amount" />

						<p className="text-lg">Our Fees:</p>
						<StatsListItem value="fees" />

						<p className="text-lg">Third Party Fees:</p>
						<StatsListItem value="third_party_fees" />
					</div>
				</div>

				<PayoutVolumeChart daily_payouts={payout_stats} />
			</div>

			<Card className="mt-2">
				<CardHeader className="flex w-full flex-row flex-wrap items-center gap-2 md:flex-nowrap">
					<TextInput placeholder="User (SteamID)" value={user_filter} onValueChange={setUserFilter} />
					<Dropdown
						label="Status"
						labelPlacement="inside"
						selectionMode="multiple"
						onDropdownChange={setStatusFilter}
						options={payout_statuses.map(status => ({ key: status, name: status }))}
					/>
					<Dropdown
						label="Payout Method"
						labelPlacement="inside"
						selectionMode="multiple"
						onDropdownChange={setMethodFilter}
						options={payout_methods.map(method => ({ key: method, name: method }))}
					/>
					<TextInput
						placeholder="Min Amount"
						type="number"
						onValueChange={v => setMinAmountFilter(v ? Number(v) * 100 : undefined)}
						startContent={<BiDollar className="text-2xl text-gray-400" />}
					/>
					<TextInput
						placeholder="Max Amount"
						type="number"
						onValueChange={v => setMaxAmountFilter(v ? Number(v) * 100 : undefined)}
						startContent={<BiDollar className="text-2xl text-gray-400" />}
					/>
					<Input
						id="payout-end-date"
						type="date"
						className="bg-primary-50 hover:bg-primary-100"
						max={toDateInputValue(new Date())}
						value={end_date ? toDateInputValue(end_date) : ""}
						onChange={e => setEndDate(e.target.value ? new Date(e.target.value + "T00:00:00") : undefined)}
					/>
				</CardHeader>
				<CardContent>
					{max_pages > 1 && <ItemPagination page={page} max_pages={max_pages} onChange={setPage} />}
					{payouts.length === 0 ? (
						<div className="text-muted-foreground py-8 text-center">No Payouts</div>
					) : (
						<>
							<div className="flex flex-col gap-3 md:hidden">
								{payouts.map((payout, i) => (
									<div key={i} className="dark:bg-background-800 rounded-lg border bg-gray-50 p-3">
										<div className="mb-3 flex items-start justify-between gap-2">
											<div className="flex min-w-0 flex-col gap-0.5">
												<span className="text-muted-foreground text-xs font-medium">Date</span>
												<span className="text-sm">
													{new Date(payout.timestamp).toLocaleDateString() + " " + new Date(payout.timestamp).toLocaleTimeString()}
												</span>
											</div>
											<div className="flex shrink-0 items-center gap-2">
												<span className="text-sm">{prettyText(PayoutStatus[payout.status])}</span>
												<PayoutReportButton payout={payout} />
											</div>
										</div>
										<div className="flex flex-col gap-3">
											<MobileField label="User">
												<span className="text-sm break-all">{payout.steam_id}</span>
											</MobileField>
											<MobileField label="Amount (including fee)">
												<span className="text-sm">{formatCentsToDollar(payout.amount)}</span>
											</MobileField>
											<MobileField label="Fee">
												<span className="text-sm">{formatCentsToDollar(payout.fee)}</span>
											</MobileField>
											<MobileField label="Payout method">
												<span className="text-sm">{prettyText(payout.method)}</span>
											</MobileField>
										</div>
									</div>
								))}
							</div>

							<div className="hidden md:block">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Date</TableHead>
											<TableHead>User</TableHead>
											<TableHead>Amount (including fee)</TableHead>
											<TableHead>Fee</TableHead>
											<TableHead>Payout method</TableHead>
											<TableHead>Status</TableHead>
											<TableHead />
										</TableRow>
									</TableHeader>
									<TableBody>
										{payouts.map((payout, i) => (
											<TableRow key={i} className="dark:hover:bg-background-700 border-b hover:bg-gray-100">
												<TableCell>
													{new Date(payout.timestamp).toLocaleDateString() + " " + new Date(payout.timestamp).toLocaleTimeString()}
												</TableCell>
												<TableCell>{payout.steam_id}</TableCell>
												<TableCell className="whitespace-nowrap">{formatCentsToDollar(payout.amount)}</TableCell>
												<TableCell className="whitespace-nowrap">{formatCentsToDollar(payout.fee)}</TableCell>
												<TableCell>{prettyText(payout.method)}</TableCell>
												<TableCell>{prettyText(PayoutStatus[payout.status])}</TableCell>
												<TableCell>
													<PayoutReportButton payout={payout} />
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						</>
					)}
				</CardContent>
			</Card>
		</div>
	);

	async function updatePayoutSearch() {
		const method = method_filter.join(",");
		const send_filter = status_filter.length == 0 ? payout_statuses : status_filter;
		const status = send_filter
			.map(s => toStatus(s.toString()))
			.flat()
			.join(",");
		const timestamp = end_date?.getTime();

		const payouts = await searchPayouts(user_filter, method, status, min_amount_filter, max_amount_filter, timestamp, page - 1);
		setPayouts(payouts || []);

		if (payouts && payouts.length >= RETURN_TRANSACTIONS_COUNT && page == max_pages) setMaxPages(max_pages + 1);
	}

	function ListItem({ value, format_dollar = true }: { value?: number; format_dollar?: boolean }) {
		const text_value = format_dollar ? formatCentsToDollar(value, false) : value;

		return (
			<p className="text-lg whitespace-nowrap">
				<span className="text-lg text-gray-600 italic dark:text-gray-300">{text_value}</span>
			</p>
		);
	}

	function StatsListItem({ value, format_dollar = true }: { value: "count" | "amount" | "fees" | "third_party_fees"; format_dollar?: boolean }) {
		const num_value = payout_stats.reduce((acc, info) => acc + info[value], 0);
		const text_value = format_dollar ? formatCentsToDollar(num_value) : num_value;

		return (
			<p className="text-lg whitespace-nowrap">
				<span className="text-lg text-gray-600 italic dark:text-gray-300">{text_value}</span>
			</p>
		);
	}

	async function updateStatsSearch() {
		const days = parseInt(days_amount);
		const method = method_filter.join(",");
		const status =
			status_filter.length == 0
				? String(PayoutStatus.SENT)
				: status_filter
						.map(s => toStatus(s.toString()))
						.flat()
						.join(",");
		if (isNaN(days) || days < 1) return;

		const stats = await getPayoutStats(days, user_filter, method, status, min_amount_filter, max_amount_filter);
		setPayoutStats(stats || []);
	}
}

async function searchPayouts(user: string, method?: string, status?: string, min_amount?: number, max_amount?: number, timestamp?: number, page = 0) {
	const params = new URLSearchParams();
	if (user) params.set("user", user);
	if (method) params.set("method", method);
	if (status) params.set("status", status);
	if (min_amount) params.set("min_amount", String(min_amount));
	if (max_amount) params.set("max_amount", String(max_amount));
	if (timestamp) params.set("timestamp", String(timestamp));
	if (page) params.set("page", String(page));

	return await makeFetch<IPayout[]>("/api/private/mods/payouts/search?" + params.toString());
}
async function getPayoutInfo() {
	return await makeFetch<PayoutInfo>("/api/private/mods/payouts/info", { next: { revalidate: 60 } });
}
async function getPayoutStats(days: number, user?: string, method?: string, status?: string, min_amount?: number, max_amount?: number) {
	const params = new URLSearchParams({ days: String(days) });
	if (user) params.set("user", user);
	if (method) params.set("method", method);
	if (status) params.set("status", status);
	if (min_amount) params.set("min_amount", String(min_amount));
	if (max_amount) params.set("max_amount", String(max_amount));

	return await makeFetch<DailyPayoutInfo[]>("/api/private/mods/payouts/stats?" + params.toString());
}

function toStatus(select_status: string): PayoutStatus {
	return PayoutStatus[select_status as keyof typeof PayoutStatus];
}

function PayoutReportButton({ payout }: { payout: IPayout }) {
	const [loading, setLoading] = useState(false);

	if (payout.status == PayoutStatus.PENDING && !payout.locked) return null;

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button variant="ghost" size="icon-sm" className="rounded-full" disabled={loading} onClick={() => downloadPayoutReport(payout.timestamp, setLoading)}>
					{loading ? <Spinner /> : <LuReceiptText className="text-xl font-semibold" />}
				</Button>
			</TooltipTrigger>
			<TooltipContent>Download payout report</TooltipContent>
		</Tooltip>
	);
}

async function downloadPayoutReport(timestamp: number, setLoading?: (loading: boolean) => void) {
	setLoading?.(true);
	try {
		const response = await fetch(domain() + `/api/private/history/payout_report?timestamp=${timestamp}`);
		if (!response.ok) throw "Failed to download payout report";

		const payout_report = await response.blob();

		const url = window.URL.createObjectURL(payout_report);
		const a = document.createElement("a");
		a.href = url;
		a.download = `ctrade_payout_report_${timestamp}.pdf`;
		a.click();
	} catch (err) {
		showNotificationError("Failed to download payout report");
	} finally {
		setLoading?.(false);
	}
}
