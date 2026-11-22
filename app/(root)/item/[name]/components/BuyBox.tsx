"use client";

import { useCartContext, useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { redirectClientToLogin, showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { formatCentsToDollar } from "@/lib/shared/util";
import { BuyGenericItem, CartGenericItem, ItemCountByPrice, StaticItemInfo } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BiCart, BiCartDownload } from "react-icons/bi";

export default function BuyBox({ item_info }: { item_info: StaticItemInfo }) {
	const { user } = useUserContext();

	const [amount, setAmount] = useState(1);
	const { addToCart, setCheckoutItems } = useCartContext();

	const router = useRouter();

	const [user_items, setUserItems] = useState<ItemCountByPrice[]>([]);
	useEffect(() => {
		if (user && user.roles.includes(ERoles.SELLER)) {
			makeFetch<[ItemCountByPrice[], number]>(`/api/private/item/${item_info.sku}/user_items`, { next: { revalidate: 120 } }).then(items => {
				if (!items || items[0].length == 0) return;
				setUserItems(items[0]);
			});
		}
	}, []);

	return (
		<div className="flex flex-row flex-wrap gap-4 md:flex-nowrap lg:gap-10">
			<TextInput
				placeholder="1"
				type="number"
				min={1}
				max={item_info.total_count}
				className="w-full max-w-full min-w-0 md:w-1/2"
				autoComplete="off"
				description={
					item_info.counts_by_price[0]
						? item_info.counts_by_price[0].count + " available at " + formatCentsToDollar(item_info.counts_by_price[0].cents)
						: "None available"
				}
				isDisabled={item_info.total_count === 0}
				onValueChange={value => setAmount(parseInt(value) || 0)}
				startContent={<BiCart className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
			/>
			<div className="mb-4 w-full">
				<Button
					className="bg-primary text-primary-foreground hover:bg-primary/90 dark:border-primary/40 mb-5 h-12 w-full text-lg dark:border-2"
					disabled={item_info.total_count == 0}
					onClick={buyGeneric}
				>
					Buy now
				</Button>

				<Button
					className="bg-primary-700 text-primary-foreground hover:bg-primary/90 dark:border-primary/40 w-full dark:border"
					disabled={item_info.total_count == 0}
					onClick={addToCartGeneric}
				>
					Add to cart
					<BiCartDownload data-icon="inline-end" />
				</Button>
			</div>
		</div>
	);

	function buyGeneric() {
		if (!user) return redirectClientToLogin(router);
		if (amount == 0) {
			showNotificationError("Cannot add 0 items to cart");
			return;
		}

		const [items, own_items_used] = toGenericItems(item_info.sku, amount, item_info!.counts_by_price, user_items);
		const total = items.reduce((acc, item) => acc + item.amount, 0);
		if (total < amount) {
			if (!own_items_used) showNotificationError("Not enough items available");
			else showNotificationError("Cannot buy your own items");
			return;
		}

		setCheckoutItems(
			items.map(item => {
				return {
					full_name: item_info.name,
					sku: item_info.sku,
					amount: item.amount,
					max_price: item.max_price,
					img: item_info.img,
					item: item_info.item
				};
			})
		);

		router.push("/checkout");
	}
	function addToCartGeneric() {
		if (!user) return redirectClientToLogin(router);
		if (amount == 0) {
			showNotificationError("Cannot add 0 items to cart");
			return;
		}

		const [items, own_items_used] = toGenericItems(item_info.sku, amount, item_info!.counts_by_price, user_items);

		if (items.length == 0) {
			if (!own_items_used) showNotificationError("No items available");
			else showNotificationError("Cannot buy your own items");
			return;
		}

		const cart_items: CartGenericItem[] = items.map(item => {
			return {
				full_name: item_info!.name,
				sku: item_info.sku,
				amount: item.amount,
				max_price: item.max_price,
				img: item_info!.img,
				item: item_info!.item
			};
		});

		addToCart(cart_items);

		const total = cart_items.reduce((acc, item) => acc + item.amount, 0);
		const notification = `Added ${total} item${total == 1 ? "" : "s"} to cart`;
		showNotification(notification);

		if (total < amount && own_items_used) showNotificationError("Ignored some of your own items");
	}
}

function toGenericItems(sku: string, amount: number, counts_by_price: ItemCountByPrice[], own_items_counts: ItemCountByPrice[]): [BuyGenericItem[], boolean] {
	const items: BuyGenericItem[] = [];

	let used = 0;
	let own_items_used = false;

	for (const count of counts_by_price) {
		let available = count.count;

		const own_items = own_items_counts.find(c => c.cents === count.cents);
		if (own_items) {
			available -= own_items.count;
			own_items_used = true;
		}

		const use = Math.min(amount - used, available);
		if (use === 0) {
			if (!own_items?.count) break;
			else continue;
		}

		items.push({
			sku,
			amount: use,
			max_price: count.cents
		});
		used += use;

		if (used === amount) break;
	}

	return [items, own_items_used];
}
