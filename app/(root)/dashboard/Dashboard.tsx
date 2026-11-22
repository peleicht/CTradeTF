"use client";

import { cssVar } from "@/lib/client/css-vars";
import { makeFetch } from "@/lib/client/requests";
import { formatCentsToDollar } from "@/lib/shared/util";
import { DailySalesVolumeSteamID, DashboardInfo } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CategoryScale, Chart, Legend, LineElement, LinearScale, PointElement, Title } from "chart.js";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Line } from "react-chartjs-2";
import { FaPlus } from "react-icons/fa6";
import { SHELF_EXPANDER_COST } from "../../lib/shared/config";
import ItemImage from "../components/ItemCard/ItemImage";
import { useCartContext, useUserContext } from "../components/Providers";
import dynamic from "next/dynamic";
import { IoReturnUpForwardOutline } from "react-icons/io5";
import { SELLER_FEE } from "@/api/config";
const PayoutModal = dynamic(() => import("./Payouts/PayoutModal"), {
	ssr: false,
	loading: () => (
		<Button variant="ghost" size="icon-lg">
			<IoReturnUpForwardOutline className="text-brand size-6" />
		</Button>
	)
});

Chart.register([CategoryScale, LinearScale, PointElement, LineElement, Title, Legend]);

export default function Dashboard() {
	const { user } = useUserContext();
	const [is_client, setIsClient] = useState(false);
	const { addToCart } = useCartContext();
	const { theme } = useTheme();

	const [dashboard_info, setDashboardInfo] = useState<DashboardInfo | null>(null);

	useEffect(() => {
		setIsClient(true);

		makeFetch<DashboardInfo>("/api/private/user/dashboard", { next: { revalidate: 40 } }).then(info => {
			if (info) setDashboardInfo(info);
		});
	}, []);

	if (!is_client || !user || !dashboard_info) return null;

	return (
		<div>
			<div className="mt-3 flex flex-row flex-wrap gap-5 lg:flex-nowrap">
				<Card className="w-full">
					<CardHeader className="text-2xl font-semibold">Balance</CardHeader>
					<CardContent className="mt-8 flex flex-row justify-around">
						<span className="text-brand text-2xl font-semibold">{formatCentsToDollar(user.balance, false)}</span>
						<PayoutModal />
					</CardContent>
				</Card>
				<Card className="w-full">
					<CardHeader className="flex flex-col items-start pb-1">
						<div>
							<p className="text-2xl font-semibold">Seller</p>
							<p className="text-muted-foreground text-medium">{getFeePercentage()}% commission</p>
						</div>
					</CardHeader>
					<CardContent className="flex flex-row justify-center">
						<Tooltip>
							<TooltipTrigger asChild>
								<p className="mt-2 flex flex-row items-center gap-3">
									<span className="text-brand text-2xl font-semibold">{formatCentsToDollar(dashboard_info.recent_sales_volume, false)}</span>
									<span className="text-medium">in recent sales</span>
								</p>
							</TooltipTrigger>
							<TooltipContent>
								You have sold items worth {formatCentsToDollar(dashboard_info.recent_sales_volume, false)} in the last 30 days.
							</TooltipContent>
						</Tooltip>
					</CardContent>
				</Card>
				<Card className="w-full">
					<CardHeader className="text-2xl font-semibold">Shop</CardHeader>
					<CardContent className="mt-8 flex flex-row justify-around">
						<div>
							<span className="text-brand text-2xl font-semibold">
								{dashboard_info.total_listed_items} items totalling{" "}
								<span className="whitespace-nowrap">{formatCentsToDollar(dashboard_info.total_listed_items_value, false)}</span>
							</span>
						</div>
					</CardContent>
					<CardFooter className="-mt-2 flex flex-row flex-wrap justify-between gap-1 bg-transparent pt-2">
						{dashboard_info.total_unlisted_items > 0 && (
							<p className="text-medium font-medium">You have {dashboard_info.total_unlisted_items} unlisted items</p>
						)}
						<div className="flex flex-row items-center gap-1">
							<Tooltip>
								<TooltipTrigger asChild>
									<p className="text-medium">
										You have {user.shelf_space - (dashboard_info.total_listed_items + dashboard_info.total_unlisted_items)} remaining shelf space
									</p>
								</TooltipTrigger>
								<TooltipContent>
									You have a total of {user.shelf_space} shelf space, of which {dashboard_info.total_listed_items + dashboard_info.total_unlisted_items}{" "}
									are used.
								</TooltipContent>
							</Tooltip>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button variant="ghost" size="icon-sm" className="rounded-full" onClick={addShelfExpanderToCart}>
										<FaPlus className="text-brand size-5" />
									</Button>
								</TooltipTrigger>
								<TooltipContent>Increase your shelf space by 100 slots</TooltipContent>
							</Tooltip>
						</div>
					</CardFooter>
				</Card>
			</div>

			<div className="mt-5 flex flex-row flex-wrap gap-5 lg:flex-nowrap">
				<Card className="w-full lg:w-1/2">
					<CardHeader className="mt-1 pb-0 text-2xl">Recent Sales</CardHeader>
					<CardContent>
						{dashboard_info.recent_sales.length === 0 && <p className="text-center text-xl">No sales yet</p>}
						<Accordion type="single" collapsible className="w-full">
							{dashboard_info.recent_sales.map((sale, i) => (
								<AccordionItem key={i} value={String(i)}>
									<AccordionTrigger className="items-center gap-2">
										<ItemImage src={sale.img} size={44} />
										<div className="flex flex-col items-start text-left">
											<span>
												{sale.count}x {sale.name}
											</span>
											<span className="text-muted-foreground text-sm">{formatCentsToDollar(sale.total_price, false)}</span>
										</div>
									</AccordionTrigger>
									<AccordionContent>Sold on {new Date(sale.timestamp).toLocaleString()}</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</CardContent>
				</Card>
				<Card className="w-full lg:w-1/2">
					<CardHeader className="mt-1 pb-0 text-2xl">Sales Volume</CardHeader>
					<CardContent>
						<Chart />
					</CardContent>
				</Card>
			</div>
		</div>
	);

	function Chart() {
		if (!dashboard_info?.daily_sales_volume || dashboard_info?.daily_sales_volume.length === 0) {
			return <p className="text-center text-xl">No sales yet</p>;
		}

		const volumes: { [key: string]: number } = {};
		for (let v of dashboard_info.daily_sales_volume) {
			volumes[new Date(v.date).getTime()] = v.volume / 100;
		}

		const days: DailySalesVolumeSteamID[] = [];
		let current_date = new Date(dashboard_info.daily_sales_volume[0].date).getTime();

		const now = Date.now();
		while (current_date < now) {
			const volume = volumes[current_date] || 0;
			days.push({ date: new Date(current_date).toLocaleDateString(), volume });

			current_date += 24 * 60 * 60 * 1000;
		}

		const labels = [];
		const datapoints = [];
		for (let v of days) {
			labels.push(v.date);
			datapoints.push(v.volume);
		}

		return (
			<div className="relative h-full w-full overflow-hidden">
				<Line
					className="w-full"
					data={{
						labels: labels,
						datasets: [
							{
								label: "Sale Volume",
								data: datapoints,
								borderColor: theme == "light" ? cssVar("primary") : cssVar("primary-200"),
								backgroundColor: theme == "light" ? cssVar("primary-100") : cssVar("muted"),
								hoverBackgroundColor: cssVar("primary-700"),
								fill: false,
								cubicInterpolationMode: "monotone",
								tension: 0.4
							}
						]
					}}
					options={{
						responsive: true,
						plugins: {
							legend: {
								display: false
							}
						},
						interaction: {
							intersect: false
						},
						scales: {
							x: {
								display: true,
								grid: {
									color: theme === "dark" ? cssVar("background-600") : undefined
								},
								ticks: {
									color: theme === "dark" ? cssVar("background-300") : undefined
								}
							},
							y: {
								display: true,
								title: {
									display: true,
									text: "Sales ($)",
									color: theme === "dark" ? cssVar("background-300") : undefined
								},
								suggestedMin: 0,
								suggestedMax: 50,
								grid: {
									color: theme === "dark" ? cssVar("background-600") : undefined
								},
								ticks: {
									color: theme === "dark" ? cssVar("background-300") : undefined
								}
							}
						}
					}}
				/>
			</div>
		);
	}

	function getFeePercentage() {
		const fee = user?.fixed_fee || SELLER_FEE + (dashboard_info?.has_api_key ? 0.01 : 0);
		return Math.round(fee * 100);
	}

	function addShelfExpanderToCart() {
		addToCart([
			{
				sku: "ctrade_shelf_expander",
				amount: 1,
				max_price: SHELF_EXPANDER_COST,
				full_name: "CTrade Shelf Expander (100)",
				img: "https://steamcommunity-a.akamaihd.net/economy/image/fWFc82js0fmoRAP-qOIPu5THSWqfSmTELLqcUywGkijVjZULUrsm1j-9xgEJbQQaTRrhswdGkNjnA_aJGt8Mmsgy4N5UjW5uwAd4ZrDlMmI1J1zGWPYNCqY7ol-_XiRmv587VdHvrr0CL13uqsKYZJhWvX8I",
				item: {}
			}
		]);
	}
}
