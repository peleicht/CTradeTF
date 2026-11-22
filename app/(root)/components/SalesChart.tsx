"use client";

import { DailySalesSKU } from "@/types";
import { Chart } from "react-chartjs-2";
import { CategoryScale, Chart as ChartJS, Filler, Legend, LineElement, LinearScale, PointElement, ScriptableContext, Title, Tooltip } from "chart.js";
import { cssVar } from "@/lib/client/css-vars";
import { formatCentsToDollar } from "@/lib/shared/util";
import { useTheme } from "next-themes";
import { useMemo } from "react";

ChartJS.register([CategoryScale, LinearScale, PointElement, LineElement, Filler, Title, Tooltip, Legend]);

export default function SalesChart({ daily_sales }: { daily_sales: DailySalesSKU[] }) {
	const { theme } = useTheme();
	const is_dark = theme === "dark";

	const { labels, datapoints, amount_datapoints, min_price, max_price, max_amount } = useMemo(() => {
		const sales: { [key: string]: [number, number] } = {};
		for (const s of daily_sales) {
			sales[new Date(s.date).getTime()] = [s.amount, s.median / 100];
		}

		const days: DailySalesSKU[] = [];
		let current_date = new Date(daily_sales[0].date).getTime();
		const now = Date.now();

		while (current_date < now) {
			days.push({ date: new Date(current_date).toLocaleDateString(), amount: sales[current_date]?.[0] ?? 0, median: sales[current_date]?.[1] });
			current_date += 24 * 60 * 60 * 1000;
		}

		let max_price = 0;
		let min_price = Infinity;
		let max_amount = 0;
		const labels: string[] = [];
		const datapoints: number[] = [];
		const amount_datapoints: number[] = [];

		for (const v of days) {
			labels.push(v.date);
			datapoints.push(v.median);
			amount_datapoints.push(v.amount);

			if (v.median > max_price) max_price = v.median;
			if (v.median < min_price) min_price = v.median;
			if (v.amount > max_amount) max_amount = v.amount;
		}

		return { labels, datapoints, amount_datapoints, min_price, max_price, max_amount };
	}, [daily_sales]);

	const line_color = is_dark ? cssVar("primary-200") : cssVar("primary");
	const amount_color = is_dark ? cssVar("secondary-300") : cssVar("secondary-600");
	const grid_color = is_dark ? cssVar("background-500") : "rgba(57, 92, 120, 0.08)";
	const tick_color = is_dark ? cssVar("background-300") : cssVar("primary-700");

	return (
		<Chart
			type="line"
			className="h-full w-full"
			data={{
				labels,
				datasets: [
					{
						type: "line",
						label: "Median Price",
						data: datapoints,
						borderColor: line_color,
						backgroundColor: (context: ScriptableContext<"line">) => {
							const chart = context.chart;
							const { ctx, chartArea } = chart;

							if (!chartArea) {
								return is_dark ? "rgba(168, 194, 215, 0.12)" : "rgba(57, 92, 120, 0.12)";
							}

							const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
							if (is_dark) {
								gradient.addColorStop(0, "rgba(168, 194, 215, 0.35)");
								gradient.addColorStop(1, "rgba(168, 194, 215, 0)");
							} else {
								gradient.addColorStop(0, "rgba(57, 92, 120, 0.28)");
								gradient.addColorStop(1, "rgba(57, 92, 120, 0)");
							}

							return gradient;
						},
						borderWidth: 2.5,
						pointRadius: 4,
						pointBackgroundColor: line_color,
						pointBorderColor: is_dark ? cssVar("background-800") : cssVar("background"),
						pointBorderWidth: 1.5,
						pointHoverRadius: 6,
						pointHoverBackgroundColor: line_color,
						pointHoverBorderColor: is_dark ? cssVar("background-800") : cssVar("background"),
						pointHoverBorderWidth: 2,
						fill: true,
						cubicInterpolationMode: "monotone",
						tension: 0.35,
						yAxisID: "y",
						order: 1
					},

					{
						type: "line",
						label: "Amount Sold",
						data: amount_datapoints,
						borderColor: amount_color,
						backgroundColor: "transparent",
						borderWidth: 1,
						borderDash: [4, 3],
						pointRadius: 3,
						pointBackgroundColor: amount_color,
						pointBorderColor: is_dark ? cssVar("background-800") : cssVar("background"),
						pointBorderWidth: 1.5,
						pointHoverRadius: 5,
						fill: false,
						cubicInterpolationMode: "monotone",
						tension: 0.35,
						yAxisID: "yAmount",
						order: 2
					}
				]
			}}
			options={{
				responsive: true,
				maintainAspectRatio: false,
				spanGaps: true,
				animation: {
					duration: 600,
					easing: "easeOutQuart"
				},
				plugins: {
					legend: {
						display: true,
						position: "top",
						align: "end",
						labels: {
							boxWidth: 10,
							usePointStyle: true,
							pointStyle: "circle",
							color: tick_color,
							font: { size: 11 }
						}
					},
					tooltip: {
						backgroundColor: is_dark ? cssVar("background-700") : cssVar("primary-700"),
						titleColor: "#fff",
						bodyColor: "#fff",
						padding: 12,
						cornerRadius: 8,
						displayColors: true,
						callbacks: {
							title: tooltipItems => tooltipItems[0]?.label ?? "",
							label: context => {
								if (context.datasetIndex === 1) {
									return `Amount Sold: ${context.parsed.y}`;
								}

								if (context.parsed.y === null || Number.isNaN(context.parsed.y)) {
									return "Median: No price data";
								}

								return `Median: ${formatCentsToDollar(context.parsed.y * 100)}`;
							}
						}
					}
				},
				interaction: {
					mode: "index",
					intersect: false
				},
				scales: {
					x: {
						display: true,
						grid: {
							display: false
						},
						border: {
							display: false
						},
						ticks: {
							color: theme === "dark" ? cssVar("background-300") : undefined,
							maxTicksLimit: 8,
							maxRotation: 0
						}
					},
					y: {
						display: true,
						min: Math.floor(min_price * 0.95 * 10) / 10,
						max: Math.ceil(max_price * 1.05 * 10) / 10,
						title: {
							display: true,
							text: "Median Price ($)",
							color: tick_color,
							font: { size: 12, weight: 500 }
						},
						grid: {
							color: grid_color,
							drawTicks: false
						},
						border: {
							display: false,
							dash: [4, 4]
						},
						ticks: {
							color: tick_color,
							padding: 8,
							callback: value => `$${value}`
						}
					},
					yAmount: {
						display: false,
						position: "right",
						min: 0,
						max: Math.max(Math.ceil(max_amount * 2), 1),
						title: {
							display: true,
							text: "Amount Sold",
							color: amount_color,
							font: { size: 12, weight: 500 }
						},
						grid: {
							display: false
						},
						border: {
							display: false
						},
						ticks: {
							color: amount_color,
							padding: 8,
							precision: 0,
							stepSize: max_amount <= 5 ? 1 : undefined
						}
					}
				}
			}}
		/>
	);
}
