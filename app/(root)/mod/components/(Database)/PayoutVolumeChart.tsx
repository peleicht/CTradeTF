"use client";

import { cssVar } from "@/lib/client/css-vars";
import { formatCentsToDollar } from "@/lib/shared/util";
import { DailyPayoutInfo } from "@/types/payout";
import { CategoryScale, Chart, Legend, LineElement, LinearScale, PointElement, Title, Tooltip } from "chart.js";
import { useTheme } from "next-themes";
import { Line } from "react-chartjs-2";

Chart.register([CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend]);

export default function PayoutVolumeChart({ daily_payouts }: { daily_payouts: DailyPayoutInfo[] }) {
	const { theme } = useTheme();

	if (daily_payouts?.length === 0) {
		return <p className="text-center text-xl">No recent payouts</p>;
	}

	const payouts: { [key: string]: DailyPayoutInfo } = {};
	for (let p of daily_payouts) {
		payouts[new Date(p.date).getTime()] = p;
	}

	const days: DailyPayoutInfo[] = [];
	let current_date = new Date(daily_payouts[0].date).getTime();

	const now = Date.now();
	while (current_date < now) {
		const payout = payouts[current_date];
		days.push({
			date: new Date(current_date).toLocaleDateString(undefined, { timeZone: "UTC" }),
			count: payout?.count || 0,
			amount: payout?.amount || 0,
			fees: payout?.fees || 0,
			third_party_fees: payout?.third_party_fees || 0
		});

		current_date += 24 * 60 * 60 * 1000;
	}

	let max_price = 0;
	const labels = [];
	const count_points = [];
	const amount_points = [];
	const fees_points = [];
	const third_party_fees_points = [];
	for (let v of days) {
		labels.push(v.date);
		count_points.push(v.count);
		amount_points.push(v.amount / 100);
		fees_points.push(v.fees / 100);
		third_party_fees_points.push(v.third_party_fees / 100);

		if (v.amount / 100 > max_price) max_price = v.amount / 100;
	}

	return (
		<div className="relative flex h-full w-full flex-col items-center overflow-hidden">
			<Line
				className="w-full max-w-6xl grow"
				data={{
					labels,
					datasets: [
						{
							label: "Payout Count",
							data: count_points,
							borderColor: cssVar("secondary"),
							backgroundColor: cssVar("primary-100"),
							hoverBackgroundColor: cssVar("primary-700"),
							fill: false,
							cubicInterpolationMode: "monotone",
							tension: 0.4
						},
						{
							label: "Payout Volume",
							data: amount_points,
							borderColor: cssVar("primary"),
							backgroundColor: cssVar("primary-100"),
							hoverBackgroundColor: cssVar("primary-700"),
							fill: false,
							cubicInterpolationMode: "monotone",
							tension: 0.4
						},
						{
							label: "Our Fees",
							data: fees_points,
							borderColor: "#32a852",
							backgroundColor: cssVar("primary-100"),
							hoverBackgroundColor: cssVar("primary-700"),
							fill: false,
							cubicInterpolationMode: "monotone",
							tension: 0.4
						},
						{
							label: "Third Party Fees",
							data: third_party_fees_points,
							borderColor: "#a83232",
							backgroundColor: cssVar("primary-100"),
							hoverBackgroundColor: cssVar("primary-700"),
							fill: false,
							cubicInterpolationMode: "monotone",
							tension: 0.4
						}
					]
				}}
				options={{
					responsive: true,
					maintainAspectRatio: false,
					aspectRatio: 3,
					spanGaps: true,
					plugins: {
						legend: {
							display: false
						},
						tooltip: {
							callbacks: {
								afterBody: tooltipItems => {
									const day = days[tooltipItems[0].dataIndex];
									return `    ${day?.count} total payouts
				${formatCentsToDollar(day?.amount)} payout volume
				${formatCentsToDollar(day?.fees)} our fees
				${formatCentsToDollar(day?.third_party_fees)} third party fees`;
								},
								label: context => {
									let label = context.dataset.label || "";

									if (label) {
										label += ": ";
									}

									if (context.parsed.y !== null) {
										switch (context.dataset.label) {
											case "Payout Count":
												label += context.parsed.y;
												break;
											default:
												label += formatCentsToDollar(context.parsed.y * 100);
												break;
										}
									}
									return label;
								}
							}
						}
					},
					interaction: {
						intersect: false
					},
					scales: {
						x: {
							display: true,
							grid: {
								color: theme === "dark" ? cssVar("background-700") : undefined
							},
							ticks: {
								color: theme === "dark" ? cssVar("background-400") : undefined
							}
						},
						y: {
							display: true,
							min: 0,
							max: Math.ceil(max_price * 1.1),
							grid: {
								color: theme === "dark" ? cssVar("background-700") : undefined
							},
							ticks: {
								color: theme === "dark" ? cssVar("background-400") : undefined
							}
						}
					}
				}}
			/>
		</div>
	);
}
