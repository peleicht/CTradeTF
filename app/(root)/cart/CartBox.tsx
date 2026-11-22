"use client";

import { getCartItemCount, getCartTotalPrice } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { Cart, CartGenericItem, CartSpecificItem } from "@/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BiCart } from "react-icons/bi";
import ItemDetailInfo from "../components/ItemCard/ItemDetailInfo";
import ItemImage from "../components/ItemCard/ItemImage";
import { useCartContext } from "../components/Providers/CartProvider";
import { QualityTextDark } from "../components/QualityColorText";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCentsToDollar } from "@/lib/shared/util";
import TextInput from "../components/TextInput";

interface ItemAmounts {
	[key: string]: number; // sku|max_price -> amount
}
type CartItemAvailableResponse = [CartGenericItem[], CartSpecificItem[], ItemAmounts];
async function checkItemsAvailable(items: Cart) {
	items = {
		...items,
		generic_items: items.generic_items.filter(item => item.max_price || item.sku.startsWith("ctrade_"))
	};
	if ((items.generic_items.length == 0 || !items.generic_items.find(item => !item.sku.startsWith("ctrade_"))) && items.specific_items.length == 0) return;

	return await makeFetch<CartItemAvailableResponse>(`/api/private/buy/available`, {
		method: "POST",
		body: JSON.stringify(items)
	});
}

export default function CartBox() {
	const { cart, setCart, clearCart, removeItemFromCart, updateItemInCart, moveCartToCheckout } = useCartContext();
	const router = useRouter();

	const [is_client, setIsClient] = useState(false);
	const [total_items, setTotalItems] = useState(0);
	const [total_price, setTotalPrice] = useState(0);

	const [missing_generic_items, setMissingGenericItems] = useState<CartGenericItem[]>([]);
	const [missing_specific_items, setMissingSpecificItems] = useState<CartSpecificItem[]>([]);
	const [item_amounts, setItemAmounts] = useState<ItemAmounts>({});

	const unresolved_skus = cart.generic_items
		.filter(item => !item.full_name || !item.max_price)
		.map(item => item.sku)
		.sort()
		.join(",");

	useEffect(() => {
		setIsClient(true);

		setTotalItems(getCartItemCount(cart));
		setTotalPrice(getCartTotalPrice(cart));
	}, [cart]);

	useEffect(() => {
		let cancelled = false;

		resolveAndCheckCart();

		async function resolveAndCheckCart() {
			let items = cart;
			const stubs = items.generic_items.filter(item => !item.full_name || !item.max_price);
			if (stubs.length) {
				const resolved = await makeFetch<CartGenericItem[]>(`/api/private/buy/resolve-cart`, {
					method: "POST",
					body: JSON.stringify({ items: stubs.map(item => ({ sku: item.sku, amount: item.amount })) })
				});
				if (cancelled || !resolved) return;

				const stub_skus = new Set(stubs.map(item => item.sku));
				const priced = resolved.filter(item => item.max_price);
				const unresolved_missing: CartGenericItem[] = [];
				for (const stub of stubs) {
					const filled = priced.filter(item => item.sku === stub.sku).reduce((sum, item) => sum + item.amount, 0);
					if (filled >= stub.amount) continue;
					const display = resolved.find(item => item.sku === stub.sku) || stub;
					unresolved_missing.push({ ...display, amount: stub.amount - filled, max_price: 0 });
				}

				items = {
					...items,
					generic_items: [...items.generic_items.filter(item => !stub_skus.has(item.sku)), ...priced]
				};
				setCart(items);
				if (unresolved_missing.length) setMissingGenericItems(prev => prev.concat(unresolved_missing));
				return;
			}

			const missing = await checkItemsAvailable(items);
			if (cancelled || !missing) return;

			const [missing_generic_items, missing_specific_items, item_amounts] = missing;
			setItemAmounts(item_amounts);
			if (!missing_generic_items.length && !missing_specific_items.length) return;

			setMissingGenericItems(prev => prev.concat(missing_generic_items));
			setMissingSpecificItems(missing_specific_items);

			removeItemFromCart(missing_generic_items);
			removeItemFromCart(missing_specific_items);
		}

		return () => {
			cancelled = true;
		};
	}, [unresolved_skus]);

	return (
		<div>
			{(missing_generic_items.length != 0 || missing_specific_items.length != 0) && (
				<Alert variant="destructive" className="mt-2 mb-4">
					<AlertDescription className="text-center text-base">Some items are no longer available and have been removed. See below.</AlertDescription>
				</Alert>
			)}
			<div className="mb-8 hidden w-full flex-row gap-6 lg:flex">
				<div className="flex w-full flex-col gap-6">
					<CartItems />
					<MissingCartItems />
				</div>
				{(!is_client || total_items != 0) && (
					<div className="flex w-full max-w-80 flex-col">
						<CartCheckout />
					</div>
				)}
			</div>

			{/* Mobile */}
			<div className="mt-6 mb-8 flex w-full flex-col gap-6 lg:hidden">
				{(!is_client || total_items != 0) && (
					<div className="w-full">
						<CartCheckout />
					</div>
				)}
				<CartItems />
				<MissingCartItems />
			</div>
		</div>
	);

	function CartCheckout() {
		return (
			<Card className="gap-0 border-none py-0 shadow-sm ring-0">
				<CardContent className="pt-4 text-lg">
					<Button
						className="bg-primary text-primary-foreground hover:bg-primary/90 dark:border-primary/40 mt-1 mb-3 h-12 w-full text-base dark:border-2"
						size="lg"
						disabled={total_items == 0}
						onClick={goToCheckout}
					>
						Go to Checkout
					</Button>
					<div className="flex min-h-16 flex-row justify-between">
						<p>Subtotal</p>
						<div hidden={!is_client}>
							<p className="mb-1 text-right">
								{total_items} Item{total_items != 1 && "s"}
							</p>
							<p className="text-right">{formatCentsToDollar(total_price)}</p>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}

	function CartItems() {
		// @ts-ignore
		const cart_items: (CartSpecificItem | CartGenericItem)[] = cart.specific_items.concat(cart.generic_items);

		return (
			<Card className="w-full gap-0 border-none px-1 py-0 shadow-sm ring-0">
				<CardContent className="py-4">
					{cart_items.length != 0 ? (
						<div>
							{cart_items.map((item, index) => (
								<div key={index}>
									{index != 0 && <Separator className="my-4" />}
									<CartItem item={item} />
								</div>
							))}
							{cart_items.length > 5 && (
								<div className="flex w-full flex-row justify-end">
									<Button variant="link" className="text-muted-foreground my-3 h-auto px-0" onMouseDown={clearCart}>
										Clear Cart
									</Button>
								</div>
							)}
						</div>
					) : (
						<div className="mt-3 flex w-full flex-col justify-around gap-2 text-center">
							<p className="text-lg">Your cart is empty.</p>
							<Button asChild size="lg" className="mt-1 mb-1 w-full">
								<Link href="/">Continue Browsing</Link>
							</Button>
						</div>
					)}
				</CardContent>
			</Card>
		);
	}

	function MissingCartItems() {
		if (missing_generic_items.length == 0 && missing_specific_items.length == 0) return null;

		return (
			<Card>
				<CardHeader className="flex flex-wrap items-center justify-between">
					<CardTitle className="text-destructive text-xl">Removed Items</CardTitle>
					<CardAction>
						<Button
							variant="ghost"
							onClick={() => {
								setMissingGenericItems([]);
								setMissingSpecificItems([]);
							}}
						>
							Dismiss
						</Button>
					</CardAction>
				</CardHeader>
				<CardContent>
					<div>
						<p className="text-muted-foreground">These items are no longer available and have been removed from your cart.</p>
						<p className="text-muted-foreground mb-2">This usually happens when the item is sold or the price changes.</p>

						{missing_specific_items.map((item, index) => (
							<div key={index}>
								{index != 0 && <Separator className="my-4" />}
								<CartItem item={item} interactive={false} />
							</div>
						))}
						{missing_generic_items.map((item, index) => (
							<div key={index}>
								{index != 0 && <Separator className="my-4" />}
								<CartItem item={item} interactive={false} />
							</div>
						))}
					</div>
				</CardContent>
			</Card>
		);
	}

	function CartItem({ item, interactive = true }: { item: CartGenericItem | CartSpecificItem; interactive?: boolean }) {
		let max_amount = 0;
		if ("max_price" in item) {
			const m = item_amounts[item.sku + "|" + item.max_price];
			if (m) max_amount = m;
		}

		return (
			<div className="flex flex-row flex-wrap gap-x-4 pl-1 sm:flex-nowrap">
				<div className="mt-1 flex w-full min-w-fit items-center justify-center md:w-auto md:justify-normal">
					{is_client ? (
						<ItemImage src={item.img} size={256} className="max-w-52 md:max-w-64" />
					) : (
						<Skeleton className="size-52 max-w-52 rounded-xl md:max-w-64" />
					)}
				</div>
				<div className="flex-full flex w-full flex-col sm:mt-4">
					<Link href={`/item/${item.full_name}`} target="_blank" scroll={false} className="mb-2 text-xl whitespace-normal">
						{is_client ? <QualityTextDark quality={item.item.quality} text={item.full_name} /> : <Skeleton className="min-h-7 w-full rounded-lg" />}
					</Link>
					<div className="flex w-full grow flex-row flex-wrap justify-between">
						{"amount" in item ? (
							is_client ? (
								<TextInput
									label="Amount"
									type="number"
									value={String(item.amount)}
									description={max_amount ? max_amount + " available at " + formatCentsToDollar(item.max_price) : undefined}
									autoComplete="off"
									min={1}
									max={max_amount || undefined}
									startContent={<BiCart className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
									isDisabled={!interactive}
									onValueChange={value => {
										const parsed = parseInt(value);
										if (isNaN(parsed) || parsed < 1 || (max_amount && parsed > max_amount)) return;
										item.amount = parsed;
										updateItemInCart(item);
									}}
								/>
							) : (
								<Skeleton className="mt-3 h-10 w-full max-w-80 rounded-lg" />
							)
						) : (
							<ItemDetailInfo item={item.item} align_center={false} />
						)}

						<p className="text-right text-lg font-semibold whitespace-nowrap" hidden={!is_client}>
							{formatCentsToDollar(getPrice(item))}
						</p>
					</div>
					{interactive && (
						<div className="mr-1 flex w-full justify-end sm:mb-1">
							<Button variant="link" className="text-muted-foreground text-base" hidden={!is_client} onMouseDown={() => removeItemFromCart(item)}>
								Remove
							</Button>
						</div>
					)}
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

	function goToCheckout() {
		moveCartToCheckout();
		router.push("/checkout");
	}
}
