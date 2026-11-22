"use client";

import { prettyText } from "@/item/client";
import { showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { IPayout, PayoutSearch, PayoutSearchResult, PayoutStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ReceiptTextIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useUserContext } from "../components/Providers";
import { cancelPendingPayout } from "./actions";
import ExportHistoryDialog from "./ExportHistoryDialog";

export default function PayoutTable() {
	const { user, setUser } = useUserContext();
	const [payouts, setPayouts] = useState<IPayout[]>([]);

	const [page, setPage] = useState(1);

	const [is_loading, setIsLoading] = useState(false);
	const [max_pages, setMaxPages] = useState(1);

	useEffect(() => {
		setIsLoading(true);
		searchPayoutHistory({
			page: page - 1
		})
			.then(res => {
				if (res) {
					setPayouts(res.payouts);
					if (res.more && page == max_pages) setMaxPages(page + 1);
				}
			})
			.finally(() => {
				setIsLoading(false);
			});
	}, [page]);

	const show_pagination = !is_loading && (max_pages != 1 || page != 1);

	return (
		<Card>
			<CardContent>
				<div className={`mb-3 flex w-full items-center gap-2 ${show_pagination ? "" : "hidden md:flex"}`}>
					{show_pagination && <ItemPagination page={page} max_pages={max_pages} onChange={setPage} />}
					<div className="ml-auto hidden shrink-0 md:block">
						<ExportHistoryDialog type="payouts" />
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
									<TableHead>Amount (including fee)</TableHead>
									<TableHead>Fee</TableHead>
									<TableHead>Payout method</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="w-10" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{payouts.length === 0 ? (
									<TableRow>
										<TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
											No Payouts
										</TableCell>
									</TableRow>
								) : (
									payouts.map((payout, i) => (
										<TableRow key={i}>
											<TableCell>
												{new Date(payout.timestamp).toLocaleDateString() + " " + new Date(payout.timestamp).toLocaleTimeString()}
											</TableCell>
											<TableCell>{formatCentsToDollar(payout.amount)}</TableCell>
											<TableCell>{formatCentsToDollar(payout.fee)}</TableCell>
											<TableCell>{prettyText(payout.method)}</TableCell>
											<TableCell>{prettyText(PayoutStatus[payout.status].toLowerCase())}</TableCell>
											<TableCell className="w-min pr-0">
												{payout.status == PayoutStatus.PENDING && !payout.locked ? (
													<PayoutCancel payout={payout} />
												) : (
													<div className="text-brand">
														<DownloadPayoutReportButton payout={payout} />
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

	function PayoutCancel({ payout }: { payout: IPayout }) {
		const [is_cancelling, setIsCancelling] = useState(false);

		return (
			<div className="min-w-24">
				<Button variant="destructive" size="sm" disabled={is_cancelling} onClick={() => cancelPayout(payout.timestamp)}>
					{is_cancelling ? <Spinner data-icon="inline-start" /> : undefined}
					Cancel
				</Button>
			</div>
		);

		async function cancelPayout(timestamp: number) {
			setIsCancelling(true);

			try {
				await cancelPendingPayout(timestamp);
				showNotification("Payout canceled");
				setPayouts(payouts => {
					const new_payouts = [...payouts];
					const index = new_payouts.findIndex(p => p.timestamp == timestamp);
					if (index != -1) new_payouts[index].status = PayoutStatus.CANCELLED;
					return new_payouts;
				});
				if (user) {
					setUser({
						...user,
						balance: user.balance + payout.amount
					});
				}
			} catch (err) {
				console.error(err);
				showNotificationError("Failed to cancel payout");
			}
			setIsCancelling(false);
		}
	}

	function DownloadPayoutReportButton({ payout }: { payout: IPayout }) {
		const [loading, setLoading] = useState(false);

		return (
			<Tooltip>
				<TooltipTrigger asChild>
					<Button variant="ghost" size="icon-sm" className="rounded-full" disabled={loading} onClick={dw}>
						{loading ? <Spinner /> : <ReceiptTextIcon />}
					</Button>
				</TooltipTrigger>
				<TooltipContent>Download payout report</TooltipContent>
			</Tooltip>
		);

		function dw() {
			setLoading(true);
			downloadPayoutReport(payout.timestamp).finally(() => setLoading(false));
		}
	}

	async function downloadPayoutReport(timestamp: number) {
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
		}
	}
}

function searchPayoutHistory(filters: PayoutSearch) {
	return makeFetch<PayoutSearchResult>("/api/private/history/payouts", {
		method: "POST",
		body: JSON.stringify(filters)
	});
}
