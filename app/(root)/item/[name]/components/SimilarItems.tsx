"use client";

import ItemCard from "@/(root)/components/ItemCard/ItemCard";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { makeItemLink } from "@/lib/shared/util";
import { ItemDisplay } from "@/types";
import { useLayoutEffect, useRef, useState } from "react";

export default function SimilarItems({ items }: { items: ItemDisplay[] }) {
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const [showRightShadow, setShowRightShadow] = useState(false);

	useLayoutEffect(() => {
		const container = scrollContainerRef.current;
		if (!container) return;

		const viewport = container.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
		if (!viewport) return;

		const updateShadow = () => {
			const canScrollRight = viewport.scrollWidth > viewport.clientWidth + 1;
			const atEnd = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - 1;
			setShowRightShadow(canScrollRight && !atEnd);
		};

		updateShadow();
		viewport.addEventListener("scroll", updateShadow, { passive: true });

		const resizeObserver = new ResizeObserver(updateShadow);
		resizeObserver.observe(viewport);
		if (viewport.firstElementChild) resizeObserver.observe(viewport.firstElementChild);

		return () => {
			viewport.removeEventListener("scroll", updateShadow);
			resizeObserver.disconnect();
		};
	}, [items]);

	if (!items.length) return;

	return (
		<Card className="bg-background-100/20 dark:bg-background-800">
			<CardHeader>
				<p className="text-muted-foreground text-lg font-semibold">Similar Items</p>
			</CardHeader>
			<CardContent>
				<div ref={scrollContainerRef} className="relative w-full">
					<ScrollArea className="w-full">
						<div className="flex w-full flex-row items-center justify-around gap-2 p-1 pb-3">
							{items.map(item => (
								<ItemCard key={item.name} className="shrink-0" item={item} href={makeItemLink(item.name)} />
							))}
						</div>
						<ScrollBar orientation="horizontal" />
					</ScrollArea>
					<div
						aria-hidden
						className={cn(
							"from-background-100/20 dark:from-background-800 pointer-events-none absolute top-0 right-0 bottom-4 z-10 w-10 bg-linear-to-l to-transparent transition-opacity duration-200",
							showRightShadow ? "opacity-100" : "opacity-0"
						)}
					/>
				</div>
			</CardContent>
		</Card>
	);
}
