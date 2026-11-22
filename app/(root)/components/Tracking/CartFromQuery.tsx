"use client";

import { MAX_ITEM_CHECKOUT } from "@/lib/shared/config";
import { CartGenericItem } from "@/types";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useCartContext } from "../Providers/CartProvider";

const STRIP_PARAMS = ["cart", "origin", "referred_by"] as const;
const ALLOWED_CART_REFERRER_HOSTS = ["tradinghall.tf"];

function CartFromQueryInner() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const { cart, addToCart, removeItemFromCart } = useCartContext();
	const handled = useRef(false);

	useEffect(() => {
		if (handled.current) return;

		const cart_query = searchParams.get("cart");
		if (!cart_query) return;
		handled.current = true;

		if (isAllowedCartReferrer(document.referrer)) {
			const items = parseCartQuery(cart_query);
			if (items.length) {
				for (const item of items) {
					const existing_item = cart.generic_items.find(i => i.sku === item.sku);
					if (existing_item) removeItemFromCart(existing_item);
				}
			}

			addToCart(items);
		}

		const params = new URLSearchParams(searchParams.toString());
		for (const param of STRIP_PARAMS) {
			params.delete(param);
		}

		const query = params.toString();
		const hash = typeof window !== "undefined" ? window.location.hash : "";
		router.replace((query ? `${pathname}?${query}` : pathname) + hash, { scroll: false });
	}, [addToCart, pathname, router, searchParams]);

	return null;
}

export default function CartFromQuery() {
	return (
		<Suspense fallback={null}>
			<CartFromQueryInner />
		</Suspense>
	);
}

function isAllowedCartReferrer(referrer: string) {
	return true;
	/* if (!referrer) return false;

	try {
		const host = new URL(referrer).hostname.toLowerCase();
		return ALLOWED_CART_REFERRER_HOSTS.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
	} catch {
		return false;
	} */
}

/**
 * Parses `5x5021;6,30793;6;uncraftable` into generic cart stubs.
 * Optional amount is prefixed with `x` (defaults to 1); items are comma-separated.
 */
function parseCartQuery(value: string) {
	const items: CartGenericItem[] = [];

	for (const part of value.split(",")) {
		const entry = part.trim();
		if (!entry) continue;

		const match = entry.match(/^(\d+)x(.+)$/i);
		const amount = match ? Number(match[1]) : 1;
		const sku = (match ? match[2] : entry).trim();
		if (!Number.isInteger(amount) || amount < 1 || !sku.includes(";")) continue;

		items.push({
			sku,
			amount: Math.min(amount, MAX_ITEM_CHECKOUT),
			max_price: 0,
			full_name: "",
			img: "",
			item: {}
		});

		if (items.length >= 50) break;
	}

	return items;
}
