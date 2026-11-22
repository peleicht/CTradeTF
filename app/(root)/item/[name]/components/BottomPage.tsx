"use client";

import { ItemDisplay, StaticItemInfo } from "@/types";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import dynamic from "next/dynamic";

const SalesChart = dynamic(() => import("@/(root)/components/SalesChart"), {
	ssr: false,
	loading: () => <Skeleton className="bg-background/60 h-full w-full rounded-3xl opacity-30" />
});
const SimilarItems = dynamic(() => import("@/(root)/item/[name]/components/SimilarItems"), { ssr: false });
const ItemList = dynamic(() => import("@/(root)/item/[name]/components/ItemList"), { ssr: false });

export default function BottomPage({ item_info, similar_items }: { item_info: StaticItemInfo; similar_items: ItemDisplay[] }) {
	return (
		<div className="flex flex-col gap-7">
			<ChartBox />
			<SimilarItems items={similar_items} />
			<ItemList item_info={item_info} />
		</div>
	);

	function ChartBox() {
		if (!item_info || item_info.daily_sales.length == 0) return;

		return (
			<Card className="bg-background-100/20 dark:bg-background-800 hidden md:block">
				<CardHeader>
					<p className="text-muted-foreground text-lg font-semibold">Sales History</p>
				</CardHeader>
				<CardContent className="pt-4">
					<div className="relative w-full pt-[24%]">
						<div className="absolute inset-0">
							<SalesChart daily_sales={item_info.daily_sales} />
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}
}
