"use client";

import Dropdown from "@/(root)/components/Dropdown";
import TextInput from "@/(root)/components/TextInput";
import { prettyText } from "@/item/client";
import { showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { DailySalesInfo, ISale, SaleStatus, SalesSearchResult, TransactionInfo, finished_sale_states, payment_methods } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import { LuReceiptText } from "react-icons/lu";
import { MdOutlineAttachEmail } from "react-icons/md";
import { makeConfirmationEmailHTML } from "../../actions";
import SalesVolumeChart from "./SalesVolumeChart";
import { MobileField } from "./MobileField";
import { BiDollar } from "react-icons/bi";

const statuses = ["Succeeded", "Pending", "Failed"];

export default function Sales() {
	const [days_amount, setDaysAmount] = useState("30");
	const [sale_info, setSaleInfo] = useState<TransactionInfo>({ daily_sales: [], total_referral_cents: 0 });

	const [sales, setSales] = useState<ISale[]>([]);
	const [expandedSale, setExpandedSale] = useState<string>();

	const [buyer_filter, setBuyerFilter] = useState("");
	const [seller_filter, setSellerFilter] = useState("");
	const [method_filter, setMethodFilter] = useState<string[]>([]);
	const [status_filter, setStatusFilter] = useState(["Succeeded", "Pending"]);
	const [min_amount_filter, setMinAmountFilter] = useState<number | undefined>(undefined);
	const [max_amount_filter, setMaxAmountFilter] = useState<number | undefined>(undefined);
	const [referred_by_filter, setReferredByFilter] = useState("");
	const [page, setPage] = useState(1);
	const [max_pages, setMaxPages] = useState(1);

	useEffect(() => {
		setMaxPages(1);
		if (page == 1) updateSaleSearch();
		else setPage(1);
	}, [buyer_filter, seller_filter, method_filter, status_filter, min_amount_filter, max_amount_filter, referred_by_filter]);
	useEffect(() => {
		updateSaleSearch();
	}, [page]);
	useEffect(() => {
		updateInfoSearch();
	}, [days_amount, buyer_filter, seller_filter, method_filter, status_filter, min_amount_filter, max_amount_filter, referred_by_filter]);

	function toggleSale(i: number) {
		const key = String(i);
		setExpandedSale(expandedSale === key ? undefined : key);
	}

	return (
		<div>
			<div className="flex flex-row flex-wrap items-center justify-center gap-2 xl:flex-nowrap">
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

					<div className="light:bg-white grid grid-cols-2 items-center justify-center gap-2 rounded-lg p-3 text-lg whitespace-nowrap">
						<span>Sales Count:</span>
						<ListItem value="count" format_dollar={false} />

						<span>Sales Volume:</span>
						<ListItem value="amount" />

						<span>Fee Amount:</span>
						<ListItem value="fees" />

						<span>Third Party Fees:</span>
						<ListItem value="third_party_fees" />

						<span>Referral Volume:</span>
						<span className="text-lg text-gray-600 italic dark:text-gray-300">{formatCentsToDollar(sale_info.total_referral_cents)}</span>
					</div>
				</div>

				<SalesVolumeChart daily_sales={sale_info.daily_sales} />
			</div>

			<Card className="mt-3">
				<CardHeader className="flex flex-row flex-wrap items-center gap-2 md:flex-nowrap">
					<TextInput placeholder="Buyer (SteamID)" value={buyer_filter} onValueChange={setBuyerFilter} />
					<TextInput placeholder="Seller (SteamID)" value={seller_filter} onValueChange={setSellerFilter} />
					<Dropdown
						label="Status"
						labelPlacement="inside"
						selectionMode="multiple"
						defaultSelectedKeys={status_filter}
						onDropdownChange={setStatusFilter}
						options={statuses.map(status => ({ key: status, name: status }))}
					/>
					<Dropdown
						label="Payment Method"
						labelPlacement="inside"
						selectionMode="multiple"
						onDropdownChange={setMethodFilter}
						options={payment_methods.map(method => ({ key: method, name: method }))}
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
					<TextInput placeholder="Referred By" type="number" onValueChange={setReferredByFilter} />
				</CardHeader>
				<CardContent>
					{max_pages > 1 && <ItemPagination page={page} max_pages={max_pages} onChange={setPage} />}
					{sales.length === 0 ? (
						<div className="text-muted-foreground py-8 text-center">No Sales</div>
					) : (
						<>
							<div className="flex flex-col gap-3 lg:hidden">
								{sales.map((sale, i) => (
									<div key={i} className="dark:bg-background-800 rounded-lg border bg-gray-50 p-3">
										<div className="mb-3 flex items-start justify-between gap-2">
											<div className="flex min-w-0 flex-col gap-0.5">
												<span className="text-muted-foreground text-xs font-medium">Date</span>
												<span className="text-sm">
													{new Date(sale.timestamp).toLocaleDateString() + " " + new Date(sale.timestamp).toLocaleTimeString()}
												</span>
											</div>
											<div className="flex shrink-0 items-center gap-2">
												<span className="text-sm">{prettyText(sale.status)}</span>
												<SaleActionButtons sale={sale} onPrintReceipt={printReceipt} onPrintConfirmationEmail={printConfirmationEmail} />
											</div>
										</div>
										<div className="flex flex-col gap-3">
											<MobileField label="Buyer">
												<span className="text-sm break-all">{sale.buyer}</span>
											</MobileField>
											<MobileField label="Items">
												<SaleItemsAccordion sale={sale} index={i} expandedSale={expandedSale} onExpandChange={setExpandedSale} />
											</MobileField>
											<MobileField label="Payment method">
												<span className="text-sm">{prettyText(sale.payment.method)}</span>
											</MobileField>
											<MobileField label="Volume">
												<SaleVolumeAccordion sale={sale} index={i} expandedSale={expandedSale} onExpandChange={setExpandedSale} />
											</MobileField>
										</div>
									</div>
								))}
							</div>

							<div className="hidden lg:block">
								<Table className="table-fixed">
									<TableHeader>
										<TableRow>
											<TableHead className="w-36">Date</TableHead>
											<TableHead className="w-40">Buyer</TableHead>
											<TableHead>Items</TableHead>
											<TableHead className="w-36">Payment method</TableHead>
											<TableHead className="w-32">Volume</TableHead>
											<TableHead className="w-32">Status</TableHead>
											<TableHead className="w-12" />
										</TableRow>
									</TableHeader>
									<TableBody>
										{sales.map((sale, i) => (
											<TableRow key={i} className="dark:hover:bg-background-700 border-b hover:bg-gray-100">
												<TableCell className="cursor-pointer" onClick={() => toggleSale(i)}>
													{new Date(sale.timestamp).toLocaleDateString() + " " + new Date(sale.timestamp).toLocaleTimeString()}
												</TableCell>
												<TableCell className="cursor-pointer break-all whitespace-normal" onClick={() => toggleSale(i)}>
													{sale.buyer}
												</TableCell>
												<TableCell className="min-w-0 overflow-hidden whitespace-normal">
													<SaleItemsAccordion sale={sale} index={i} expandedSale={expandedSale} onExpandChange={setExpandedSale} />
												</TableCell>
												<TableCell className="cursor-pointer" onClick={() => toggleSale(i)}>
													{prettyText(sale.payment.method)}
												</TableCell>
												<TableCell className="min-w-0 overflow-hidden whitespace-normal">
													<SaleVolumeAccordion sale={sale} index={i} expandedSale={expandedSale} onExpandChange={setExpandedSale} />
												</TableCell>
												<TableCell className="cursor-pointer" onClick={() => toggleSale(i)}>
													{prettyText(sale.status)}
												</TableCell>
												<TableCell>
													<SaleActionButtons sale={sale} onPrintReceipt={printReceipt} onPrintConfirmationEmail={printConfirmationEmail} />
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

	async function updateSaleSearch() {
		const method = method_filter.join(",");
		const status = Array.from(status_filter)
			.map(s => toStatus(s.toString()))
			.flat()
			.join(",");

		const sales_result = await searchSales(buyer_filter, seller_filter, method, status, min_amount_filter, max_amount_filter, referred_by_filter, page - 1);
		setExpandedSale(undefined);
		setSales(sales_result?.sales || []);

		if (sales_result?.more && page == max_pages) {
			setMaxPages(max_pages + 1);
		}
	}
	async function updateInfoSearch() {
		const days = parseInt(days_amount);
		const method = Array.from(method_filter).join(",");
		const status = Array.from(status_filter)
			.map(s => toStatus(s.toString(), true))
			.flat()
			.join(",");
		if (isNaN(days) || days < 1) return;

		const info = await getSaleInfo(days, buyer_filter, seller_filter, method, status, min_amount_filter, max_amount_filter, referred_by_filter);
		setSaleInfo(info || { daily_sales: [], total_referral_cents: 0 });
	}

	async function printReceipt(timestamp: number) {
		try {
			const response = await fetch(domain() + `/api/private/history/receipt?timestamp=${timestamp}`);
			if (!response.ok) throw "Failed to download receipt";

			const receipt = await response.blob();

			const url = window.URL.createObjectURL(receipt);
			const a = document.createElement("a");
			a.href = url;
			a.download = `ctrade_receipt_${timestamp}.pdf`;
			a.click();
		} catch (err) {
			showNotificationError("Failed to download receipt: " + String(err));
		}
	}
	async function printConfirmationEmail(sale_id: string) {
		try {
			const receipt = await makeConfirmationEmailHTML(String(sale_id));
			if (!receipt) throw "Failed";

			const blob = new Blob([receipt], { type: "text/html" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `confirmation_email_${sale_id}.html`;
			document.body.appendChild(a);
			a.click();
			document.body.removeChild(a);
			URL.revokeObjectURL(url);
		} catch (err) {
			showNotificationError("Failed to download confirmation email: " + String(err));
		}
	}

	function ListItem({ value, format_dollar = true }: { value: string; format_dollar?: boolean }) {
		// @ts-ignore
		const num_value = sale_info.daily_sales.reduce((acc, info) => acc + info[value], 0);
		const text_value = format_dollar ? formatCentsToDollar(num_value) : num_value;

		return (
			<p className="text-lg whitespace-nowrap">
				<span className="text-lg text-gray-600 italic dark:text-gray-300">{text_value}</span>
			</p>
		);
	}
}

async function searchSales(buyer?: string, seller?: string, method?: string, status?: string, min_amount?: number, max_amount?: number, referred_by?: string, page = 0) {
	const params = new URLSearchParams();
	if (buyer) params.set("buyer", buyer);
	if (seller) params.set("seller", seller);
	if (method) params.set("method", method);
	if (status) params.set("status", status);
	if (min_amount) params.set("min_amount", String(min_amount));
	if (max_amount) params.set("max_amount", String(max_amount));
	if (referred_by) params.set("referred_by", referred_by);
	if (page) params.set("page", String(page));

	return await makeFetch<SalesSearchResult>("/api/private/mods/transactions/search?" + params.toString());
}
async function getSaleInfo(
	days: number,
	buyer?: string,
	seller?: string,
	method?: string,
	status?: string,
	min_amount?: number,
	max_amount?: number,
	referred_by?: string
) {
	const params = new URLSearchParams({ days: String(days) });
	if (buyer) params.set("buyer", buyer);
	if (seller) params.set("seller", seller);
	if (method) params.set("method", method);
	if (status) params.set("status", status);
	if (min_amount) params.set("min_amount", String(min_amount));
	if (max_amount) params.set("max_amount", String(max_amount));
	if (referred_by) params.set("referred_by", referred_by);

	return await makeFetch<TransactionInfo>("/api/private/mods/transactions/info?" + params.toString());
}

function toStatus(select_status: string, info_request = false): SaleStatus[] {
	switch (select_status) {
		case "Succeeded":
			return finished_sale_states;
		case "Pending":
			if (!info_request) return ["open", "paid", "trade_sent", "review"];
			return [];
		case "Failed":
			if (!info_request) return ["expired", "failed", "canceled", "refunded"];
			return ["expired", "failed", "canceled", "refunded", "open", "paid", "trade_sent", "review"];
	}

	throw "Invalid status";
}

function SaleItemsAccordion({
	sale,
	index,
	expandedSale,
	onExpandChange
}: {
	sale: ISale;
	index: number;
	expandedSale: string | undefined;
	onExpandChange: (value: string | undefined) => void;
}) {
	return (
		<Accordion
			type="single"
			collapsible
			className="w-full max-w-full min-w-0"
			value={expandedSale === String(index) ? String(index) : ""}
			onValueChange={v => onExpandChange(v || undefined)}
		>
			<AccordionItem value={String(index)} className="w-full min-w-0 border-none">
				<AccordionTrigger className="min-w-0 py-1 whitespace-normal">
					<div className="flex min-w-0 flex-col items-start gap-0.5 overflow-hidden text-left">
						{sale.items.map((item, j) => (
							<p key={j} className="w-full max-w-full text-sm wrap-normal">
								{item.ids.length > 1 ? item.ids.length + "x " : ""}
								{item.item.name}
							</p>
						))}
					</div>
				</AccordionTrigger>
				<AccordionContent className="w-full min-w-0">
					<div className="flex w-full min-w-0 flex-col gap-2">
						{sale.items.map((item, j) => (
							<div key={j} className="w-full min-w-0">
								<p className="wrap-break-word">
									{item.ids.length > 1 ? item.ids.length + "x " : ""}
									{item.item.name} -&gt; {formatCentsToDollar(item.price_per_item)}
									{item.ids.length > 1 ? " each" : ""}
								</p>
								<p className="wrap-break-word">Sold by {item.seller}</p>
								<p className="w-full max-w-full wrap-break-word">{item.ids.join(", ")}</p>
							</div>
						))}
					</div>
				</AccordionContent>
			</AccordionItem>
		</Accordion>
	);
}

function SaleVolumeAccordion({
	sale,
	index,
	expandedSale,
	onExpandChange
}: {
	sale: ISale;
	index: number;
	expandedSale: string | undefined;
	onExpandChange: (value: string | undefined) => void;
}) {
	return (
		<Accordion
			type="single"
			collapsible
			className="w-full max-w-full min-w-0"
			value={expandedSale === String(index) ? String(index) : ""}
			onValueChange={v => onExpandChange(v || undefined)}
		>
			<AccordionItem value={String(index)} className="border-none">
				<AccordionTrigger className="min-w-0 py-1 whitespace-normal">
					<p className="text-sm">{formatCentsToDollar(sale.cents)}</p>
				</AccordionTrigger>
				<AccordionContent>
					<div className="flex min-w-0 flex-col gap-2 overflow-hidden">
						{sale.payment.from_balance != 0 && sale.payment.method != "balance" ? (
							<p>From Balance: {formatCentsToDollar(sale.payment.from_balance)}</p>
						) : undefined}
						<p>Fee: {formatCentsToDollar(sale.fee, false)}</p>
						{sale.payment.third_party_fee !== undefined ? <p>Third Party Fee: {formatCentsToDollar(sale.payment.third_party_fee)}</p> : undefined}
						{sale.payment.keys ? <p>Keys: {sale.payment.keys}</p> : undefined}
						{sale.promo_codes?.length ? <p className="wrap-break-word">Promo Code: {sale.promo_codes.map(c => c.code).join(", ")}</p> : undefined}
						{sale.referral ? (
							<p className="wrap-break-word">
								Referral: {sale.referral.steam_id} - {formatCentsToDollar(sale.referral.cents)}
							</p>
						) : undefined}
					</div>
				</AccordionContent>
			</AccordionItem>
		</Accordion>
	);
}

function SaleActionButtons({
	sale,
	onPrintReceipt,
	onPrintConfirmationEmail
}: {
	sale: ISale;
	onPrintReceipt: (timestamp: number) => void;
	onPrintConfirmationEmail: (sale_id: string) => void;
}) {
	if (![...finished_sale_states, "review"].includes(sale.status)) return null;

	return (
		<div className="flex flex-row items-center justify-center gap-2">
			<Tooltip>
				<TooltipTrigger asChild>
					<Button variant="ghost" size="icon" className="text-brand dark:text-primary-400 rounded-full" onClick={() => onPrintReceipt(sale.timestamp)}>
						<LuReceiptText />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Download receipt</TooltipContent>
			</Tooltip>
			{sale.confirmation && (
				<Tooltip>
					<TooltipTrigger asChild>
						<Button variant="ghost" size="icon" className="text-brand dark:text-primary-400 rounded-full" onClick={() => onPrintConfirmationEmail(sale._id)}>
							<MdOutlineAttachEmail />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Download confirmation email</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
}
