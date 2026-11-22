"use client";

import { formatCentsToDollar } from "@/lib/shared/util";
import { CartGenericItem, CartSpecificItem } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BiCart } from "react-icons/bi";
import ItemDetailInfo from "../components/ItemCard/ItemDetailInfo";
import ItemImage from "../components/ItemCard/ItemImage";
import { useCartContext } from "../components/Providers";
import { QualityTextDark } from "../components/QualityColorText";
import TextInput from "../components/TextInput";

export default function ReceiveItems() {
	const { checkout_items } = useCartContext();

	const [display_checkout_items, setDisplayCheckoutItems] = useState<(CartGenericItem | CartSpecificItem)[]>(
		new Array(1).fill({
			sku: "",
			id: "",
			amount: 1,
			max_price: 0,
			expected_price: 0,
			full_name: "",
			item: {},
			img: ""
		})
	);

	useEffect(() => {
		//@ts-ignore
		setDisplayCheckoutItems(checkout_items.specific_items.concat(checkout_items.generic_items));
	}, [checkout_items]);

	return (
		<div>
			{display_checkout_items.length != 0 ? (
				<Accordion type="multiple" className="w-full">
					{display_checkout_items.map((item, index) => (
						<AccordionItem key={index} value={String(index)}>
							<AccordionTrigger className="items-center gap-3 hover:no-underline">
								<ItemImage src={item.img} size={64} className="h-auto max-w-10 md:max-w-16" />
								<span className="text-left">{("amount" in item && item.amount > 1 ? item.amount + "x " : "") + item.full_name}</span>
							</AccordionTrigger>
							<AccordionContent>
								{index != 0 && <Separator className="mb-4" />}
								<CartItem item={item} />
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			) : (
				<div className="mt-3 flex w-full flex-col justify-around gap-2 text-center">
					<p className="text-lg">No items to checkout with.</p>
					<Button asChild size="lg" className="mt-1 mb-1 w-full">
						<Link href="/">Continue Browsing</Link>
					</Button>
				</div>
			)}
		</div>
	);

	function CartItem({ item }: { item: CartGenericItem | CartSpecificItem }) {
		return (
			<div className="flex flex-row flex-wrap gap-2 pl-1 sm:flex-nowrap md:py-1">
				<div className="mt-1 hidden min-w-fit items-center justify-center sm:flex">
					<ItemImage src={item.img} size={256} className="max-w-40 md:max-w-64" />
				</div>
				<div className="flex w-full grow flex-col sm:mt-4">
					<Link href={`/item/${item.full_name}`} target="_blank" scroll={false} className="mb-2 hidden text-xl whitespace-normal no-underline! sm:block">
						<QualityTextDark quality={item.item.quality} text={item.full_name} />
					</Link>
					<div className="flex w-full grow flex-row flex-wrap justify-between">
						{"amount" in item ? (
							<TextInput
								label="Amount"
								type="number"
								value={String(item.amount)}
								description={formatCentsToDollar(item.max_price) + " each"}
								autoComplete="off"
								readOnly
								startContent={<BiCart className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
								className="sm:mt-3"
							/>
						) : (
							<ItemDetailInfo item={item.item} align_center={false} />
						)}

						<p className="text-right text-lg font-semibold whitespace-nowrap">{formatCentsToDollar(getPrice(item))}</p>
					</div>
				</div>
			</div>
		);

		function getPrice(item: CartGenericItem | CartSpecificItem) {
			if ("amount" in item) {
				return item.amount * item.max_price;
			} else {
				return item.expected_price;
			}
		}
	}
}
