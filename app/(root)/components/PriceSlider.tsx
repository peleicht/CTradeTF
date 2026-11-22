"use client";

import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const marks = [
	{ value: 0, label: "$ 0" },
	{ value: 1, label: "$ 100" },
	{ value: 1.9, label: "> $ " + Number(10000).toLocaleString() }
];

export default function PriceSlider({ onChange, min_price }: { onChange?: (filters: { min_price: number; max_price: number }) => void; min_price?: number }) {
	const [slider_value, setSliderValue] = useState<number[]>([0, 2]);

	useEffect(() => {
		if (min_price != undefined) setSliderValue([calculateSliderPosition(min_price / 100), 2]);
	}, [min_price]);

	return (
		<div className="flex w-full max-w-md flex-col gap-3 px-2">
			<div className="flex items-center justify-between gap-2">
				<Label>Price Range</Label>
				<span className="text-sm text-muted-foreground">{formatSliderValue(slider_value)}</span>
			</div>
			<Slider
				min={0}
				max={2}
				step={0.0001}
				value={slider_value}
				onValueChange={setSliderValue}
				onValueCommit={values => {
					onChange?.({ min_price: calculateSliderValue(values[0]) * 100, max_price: calculateSliderValue(values[1]) * 100 });
				}}
				className="[&_[data-slot=slider-track]]:bg-secondary/30"
			/>
			<div className="relative h-4 w-full">
				{marks.map(mark => (
					<span
						key={mark.value}
						className="absolute -translate-x-1/2 whitespace-nowrap text-xs text-muted-foreground"
						style={{ left: `${(mark.value / 2) * 100}%` }}
					>
						{mark.label}
					</span>
				))}
			</div>
		</div>
	);

	function formatSliderValue(value: number[]): string {
		return value.map(v => formatValue(v)).join(" - ");
	}
	function formatValue(num: number): string {
		if (num >= 1.999) num = 2;
		return "$ " + calculateSliderValue(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	}
	function calculateSliderValue(num: number) {
		let v = Math.pow(100, num);
		if (v < 100) v -= 1;

		return v;
	}
	function calculateSliderPosition(num: number) {
		if (num < 100) num += 1;
		return Math.log10(num) / 2;
	}
}
