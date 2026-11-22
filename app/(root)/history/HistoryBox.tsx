"use client";

import { prettyType } from "@/item/client";
import { checkLoggedIn, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { hasRole } from "@/lib/shared/user";
import { domain, formatCentsToDollar, makeItemLink } from "@/lib/shared/util";
import { ISale, SalesSearch, SalesSearchResult } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CircleAlertIcon, ReceiptTextIcon, UploadIcon } from "lucide-react";
import { useEffect, useState } from "react";
import ItemImage from "../components/ItemCard/ItemImage";
import { useUserContext } from "../components/Providers";
import { makeWithdrawl } from "./actions";
import ExportHistoryDialog from "./ExportHistoryDialog";
import PayoutTable from "./PayoutTable";
import Link from "next/link";

function searchPurchaseHistory(filters: SalesSearch) {
	return makeFetch<SalesSearchResult>("/api/private/history/purchases", {
		method: "POST",
		body: JSON.stringify(filters)
	});
}
function searchSaleHistory(filters: SalesSearch) {
	return makeFetch<SalesSearchResult>("/api/private/history/sales", {
		method: "POST",
		body: JSON.stringify(filters)
	});
}

export default function HistoryBox() {
	const { user } = useUserContext();
	const [is_client, setIsClient] = useState(false);
	const [tab, setTab] = useState("sales");
	const [withdrawal_loading, setWithdrawalLoading] = useState(false);

	useEffect(() => {
		checkLoggedIn(user);
		setIsClient(true);

		const hash = window.location.hash.slice(1);
		if (hash) setTab(hash);
	}, [user]);

	if (!is_client) return null;

	return (
		<div className="mb-8">
			<p className="text-2xl font-bold">{hasRole(user, ERoles.SELLER) && "Sales & "}Purchase History</p>

			<div className="mt-3 w-full">
				{hasRole(user, ERoles.SELLER) ? (
					<Tabs
						value={tab}
						onValueChange={value => {
							setTab(value);
							window.history.replaceState(null, "", "#" + value);
						}}
					>
						<TabsList className="w-full">
							<TabsTrigger value="sales" className="flex-1">
								Sales
							</TabsTrigger>
							<TabsTrigger value="purchases" className="flex-1">
								Purchases
							</TabsTrigger>
							<TabsTrigger value="payouts" className="flex-1">
								Payouts
							</TabsTrigger>
						</TabsList>
						<TabsContent value="sales">
							<HistoryTable />
						</TabsContent>
						<TabsContent value="purchases">
							<HistoryTable purchase />
						</TabsContent>
						<TabsContent value="payouts">
							<PayoutTable />
						</TabsContent>
					</Tabs>
				) : (
					<HistoryTable purchase />
				)}
			</div>
		</div>
	);

	function HistoryTable({ purchase = false }: { purchase?: boolean }) {
		const [sales, setSales] = useState<ISale[]>([]);

		const [sku, setSku] = useState("");
		const [page, setPage] = useState(1);
		const [timestamp, setTimestamp] = useState(0);

		const [is_loading, setIsLoading] = useState(false);
		const [max_pages, setMaxPages] = useState(1);

		const getter = purchase ? searchPurchaseHistory : searchSaleHistory;
		useEffect(() => {
			setIsLoading(true);
			getter({
				sku,
				page,
				timestamp
			})
				.then(res => {
					if (res) {
						setSales(res.sales);
						if (res.more && page == max_pages) setMaxPages(page + 1);
					}
				})
				.finally(() => {
					setIsLoading(false);
				});
		}, [sku, page, timestamp]);

		const show_pagination = !is_loading && (max_pages != 1 || page != 1);

		return (
			<Card>
				<CardContent>
					<div className={`mb-3 flex w-full items-center gap-2 ${show_pagination ? "" : "hidden md:flex"}`}>
						{show_pagination && <ItemPagination page={page} max_pages={max_pages} onChange={setPage} />}
						<div className="ml-auto hidden shrink-0 md:block">
							<ExportHistoryDialog type={purchase ? "purchases" : "sales"} />
						</div>
					</div>
					{is_loading ? (
						<div className="flex w-full justify-center py-8">
							<Spinner />
						</div>
					) : (
						<>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Date</TableHead>
										<TableHead>Items</TableHead>
										<TableHead className="min-w-12">Total</TableHead>
										<TableHead className={purchase ? "w-0 pr-0 md:w-1/5" : "w-0 pr-0"}>
											<div className="flex w-full flex-row items-center gap-3">
												{purchase && <span className="hidden md:block">Payment Method</span>}

												{user && !hasRole(user, ERoles.SELLER) && (
													<div className="float-right ml-auto">
														<Tooltip>
															<TooltipTrigger asChild>
																<Button
																	variant="default"
																	size="icon"
																	className="rounded-full"
																	disabled={withdrawal_loading}
																	onClick={startWithdrawal}
																>
																	{withdrawal_loading ? <Spinner /> : <UploadIcon />}
																</Button>
															</TooltipTrigger>
															<TooltipContent>Withdraw all purchased items</TooltipContent>
														</Tooltip>
													</div>
												)}
											</div>
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{sales.length === 0 ? (
										<TableRow className="hover:bg-transparent">
											<TableCell colSpan={4} className="text-muted-foreground py-8 text-center">
												No entries found
											</TableCell>
										</TableRow>
									) : (
										sales.map(sale => (
											<TableRow key={sale.timestamp}>
												<TableCell>{timestampToDate(sale.timestamp)}</TableCell>
												<TableCell>
													{sale.items.map(item => {
														return (
															<div key={item.ids[0]} className="flex flex-row items-center gap-2">
																{item.item.img && item.item.img.startsWith("https://") ? (
																	<ItemImage src={item.item.img} size={40} className="hidden sm:block" />
																) : (
																	<div className="hidden h-10 w-10 rounded-md sm:block" />
																)}

																<Link className="hover:underline" target="_blank" href={makeItemLink(item.item.name)}>
																	{item.ids.length}x {item.item.name}
																</Link>
															</div>
														);
													})}
												</TableCell>
												<TableCell>{formatCentsToDollar(sale.cents, false)}</TableCell>
												<TableCell>
													{purchase && (
														<div className="hidden flex-row items-center md:flex">
															<div>
																{!sale.payment.keys && prettyType(sale.payment?.method)}
																{sale.payment.keys && (
																	<p>
																		{sale.payment.keys} Key{sale.payment.keys != 1 ? "s" : ""}
																	</p>
																)}
																{sale.payment.from_balance < 0 && <p>Gained {formatCentsToDollar(-sale.payment.from_balance)} balance</p>}
																{sale.payment.from_balance > 0 && sale.payment.method != "balance" && (
																	<p>Paid {formatCentsToDollar(sale.payment.from_balance)} from balance</p>
																)}
															</div>

															<ReviewInfo sale={sale} />

															{purchase && sale.status != "review" && (
																<div className="text-brand float-right ml-auto">
																	<DownloadReceiptButton sale={sale} />
																</div>
															)}
														</div>
													)}
												</TableCell>
											</TableRow>
										))
									)}
								</TableBody>
							</Table>
						</>
					)}
				</CardContent>
			</Card>
		);
	}

	async function startWithdrawal() {
		setWithdrawalLoading(true);

		try {
			const r = await makeWithdrawl();
			if (r) showNotificationError(r);
		} catch {
			showNotificationError("Failed to withdraw items");
		}

		setWithdrawalLoading(false);
	}

	async function downloadReceipt(timestamp: number) {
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
			showNotificationError("Failed to download receipt");
		}
	}

	function DownloadReceiptButton({ sale }: { sale: ISale }) {
		const [loading, setLoading] = useState(false);

		return (
			<Tooltip>
				<TooltipTrigger asChild>
					<Button variant="ghost" size="icon-sm" className="rounded-full" disabled={loading} onClick={dw}>
						{loading ? <Spinner /> : <ReceiptTextIcon />}
					</Button>
				</TooltipTrigger>
				<TooltipContent>Download receipt</TooltipContent>
			</Tooltip>
		);

		function dw() {
			setLoading(true);
			downloadReceipt(sale.timestamp).finally(() => setLoading(false));
		}
	}

	function ReviewInfo({ sale }: { sale: ISale }) {
		if (sale.status != "review") return null;

		return (
			<div className="float-right mr-1.5 ml-auto">
				<Tooltip>
					<TooltipTrigger asChild>
						<div>
							<CircleAlertIcon className="size-5 text-yellow-500" />
						</div>
					</TooltipTrigger>
					<TooltipContent className="max-w-xs">
						{sale.confirmation && !sale.confirmation.confirmed ? (
							<div>
								<p className="font-semibold">Order requires confirmation</p>
								<p>Please check your email at {sale.confirmation.email} to confirm your order.</p>
							</div>
						) : (
							<div>
								<p className="font-semibold">Order under review</p>
								<p>Your order is being held for manual review. These are done to prevent fraud.</p>
								<p>You will receive your items once the review is finished. This may take up to 12 hours.</p>
							</div>
						)}
					</TooltipContent>
				</Tooltip>
			</div>
		);
	}
}

function timestampToDate(timestamp: number) {
	const date = new Date(timestamp);
	return (
		<p>
			<span>{date.toLocaleDateString()}</span>
			<span className="whitespace-nowrap"> {date.toLocaleTimeString()}</span>
		</p>
	);
}
