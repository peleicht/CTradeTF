"use client";

import { isMobile } from "@/lib/client";
import { MIN_ITEM_DISCOUNT } from "@/lib/shared/config";
import { formatCentsToDollar } from "@/lib/shared/util";
import { ItemDisplay } from "@/types";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { useEffect, useState } from "react";
import { BiWrench } from "react-icons/bi";
import { QualityTextLight } from "../QualityColorText";
import ItemDetailInfo from "./ItemDetailInfo";
import ItemImage from "./ItemImage";
import "./styles.css";

interface ItemCardProps {
	className?: string;
	item: ItemDisplay;
	href?: string;
	hover_disabled?: boolean;
	onClick?: () => void;
}

const name_cutoff = 70;
const mobile_name_cutoff = 50;

export default function ItemCard({ className, item, href, hover_disabled, onClick }: ItemCardProps) {
	const quality = item.item.quality || 6;
	const [name, setName] = useState(item.name.slice(0, name_cutoff) + (item.name.length > name_cutoff ? "..." : ""));
	const [is_mobile, setIsMobile] = useState(false);
	const [is_hover_disabled, setIsHoverDisabled] = useState(Boolean(hover_disabled));

	useEffect(() => {
		const mobile = isMobile();
		setIsMobile(mobile);
		if (mobile) {
			setIsHoverDisabled(true);
			if (item.name.length > mobile_name_cutoff) setName(item.name.slice(0, mobile_name_cutoff) + "...");
		}
	}, [item.name]);

	useEffect(() => {
		setIsHoverDisabled(Boolean(hover_disabled) || is_mobile);
	}, [hover_disabled, is_mobile]);

	const card = (
		<Card
			className={cn(
				"border-background-300 bg-secondary-400 dark:border-background-400 m-px scale-100 transform gap-0 rounded-3xl border py-0 shadow-md ring-0 transition-transform duration-200 ease-in-out dark:m-[2px] dark:border-2",
				!is_hover_disabled && `hover-gradient-group hover:m-0 hover:scale-[1.04] hover:border-2 hover:border-quality-${quality} hover:shadow-xl`
			)}
		>
			<CardContent
				className={cn(
					`gradient-color-${quality} bg-secondary-400 relative -mb-5 w-40 overflow-hidden p-0 pt-[-0.5em] md:w-56`,
					!is_hover_disabled && "hover-gradient"
				)}
			>
				<div className="rounded-br-medium bg-primary absolute top-0 left-0 z-10 flex h-7 min-w-20 items-center justify-center rounded-tl-xl md:min-w-28">
					<p className="text-secondary-foreground ml-2 px-3 text-lg md:text-xl">{formatCentsToDollar(item.cents)}</p>
				</div>
				{item.discount && item.discount > MIN_ITEM_DISCOUNT ? (
					<div
						className={cn(
							"md:text-medium absolute top-2 right-2 z-20 rotate-6 transform rounded-sm bg-linear-to-br px-2 py-1 text-sm text-white shadow-xl md:top-4 md:right-5",
							item.discount > 25
								? "border-2 from-red-300 from-10% to-red-500"
								: "from-background-200 to-background-400 border dark:from-[#eecfa6] dark:to-[#da9a43]"
						)}
					>
						-{item.discount}%
					</div>
				) : undefined}
				{item.count && item.count > 1 ? (
					<div>
						<div className="rounded-bl-medium rounded-tr-large bg-primary absolute top-0 right-0 z-0 h-7 w-full" />
						<div className="absolute top-0 right-0 flex h-7 w-20 items-center justify-center">
							<p className="text-secondary-50 text-xl">{item.count} x</p>
						</div>
					</div>
				) : undefined}
				<ItemImage src={item.img} size={is_mobile ? 144 : 192} className="mx-auto mt-1 h-36 w-36 bg-transparent md:h-48 md:w-48" />
				<InfoIcons item={item} />
			</CardContent>
			<CardFooter className="bg-primary z-10 h-14 rounded-none border-t-0 p-0 md:h-16">
				<div className="mx-auto px-1 py-2 text-center text-[0.8rem] font-semibold md:text-[0.9rem]">
					<QualityTextLight quality={item.item.quality} text={name} />
				</div>
			</CardFooter>
		</Card>
	);

	const wrapped_card = href ? (
		<a href={href} className="block max-w-min no-underline">
			{card}
		</a>
	) : onClick ? (
		<button type="button" className="block max-w-min cursor-pointer border-0 bg-transparent p-0 text-left" onClick={onClick}>
			{card}
		</button>
	) : (
		card
	);

	return (
		<div
			className={cn(
				className,
				"box-border max-w-min",
				!is_hover_disabled && "relative z-0 hover:z-30"
			)}
		>
			{is_hover_disabled ? (
				wrapped_card
			) : (
				<Tooltip disableHoverableContent>
					<TooltipTrigger asChild>{wrapped_card}</TooltipTrigger>
					<TooltipContent side="right" align="start" alignOffset={10}>
						<HoverInfo item={item} />
					</TooltipContent>
				</Tooltip>
			)}
		</div>
	);
}

function InfoIcons({ item }: { item: ItemDisplay }) {
	return (
		<div className="absolute bottom-5 left-1 flex items-center justify-start gap-0">
			{item.item.paint && <Image src={"/paints/" + item.item.paint + ".png"} width={32} height={32} alt={"Paint #" + item.item.paint} />}
			{item.item.strange_parts?.length ? <BiWrench className="text-quality-11 text-2xl" /> : undefined}
			{item.item.spells?.length
				? item.item.spells.map(spell => (
						<Image src={"/spells/" + spell + ".png"} width={32} height={32} key={spell} alt={"Spells #" + item.item.spells?.join(",")} />
					))
				: undefined}
			{item.item.usable && item.item.remaining_uses! < item.item.max_uses! && (
				<p className="text-secondary-50 ml-1 text-lg">
					{item.item.remaining_uses} / {item.item.max_uses}
				</p>
			)}
		</div>
	);
}

function HoverInfo({ item }: { item: ItemDisplay }) {
	return (
		<div className="flex flex-col items-center justify-center gap-1">
			<p className="font-semibold">{item.name}</p>
			<ItemDetailInfo item={item.item} />
		</div>
	);
}
