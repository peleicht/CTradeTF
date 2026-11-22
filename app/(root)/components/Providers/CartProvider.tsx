"use client";

import { isClient } from "@/lib/client";
import { Cart, CartGenericItem, CartSpecificItem } from "@/types";
import { createContext, useContext, useState } from "react";

export interface CartContextProps {
	cart: Cart;
	checkout_items: Cart;
	setCart: (cart: Cart) => void;
	addToCart: (items: CartGenericItem[] | CartSpecificItem) => boolean;
	updateItemInCart: (item: CartGenericItem) => void;
	removeItemFromCart: (item: CartGenericItem | CartSpecificItem | CartGenericItem[] | CartSpecificItem[]) => void;
	clearCart: () => void;
	setCheckoutItems: (items: Cart | CartGenericItem[] | CartSpecificItem[]) => void;
	moveCartToCheckout: () => void;
	clearCheckoutItems: () => void;
}

const CartContext = createContext<CartContextProps>(undefined!);
export function CartProvider({ children }: any) {
	const local_cart = getLocalCart();
	const checkout_items = getLocalCheckoutItems();
	const [currentCart, setCurrentCart] = useState<Cart>(local_cart);
	const [currentCheckoutItems, setCurrentCheckoutItems] = useState<Cart>(checkout_items);

	return (
		<CartContext.Provider
			value={{
				cart: currentCart,
				checkout_items: currentCheckoutItems,
				setCart,
				addToCart,
				updateItemInCart,
				removeItemFromCart,
				clearCart,
				setCheckoutItems,
				moveCartToCheckout,
				clearCheckoutItems
			}}
		>
			{children}
		</CartContext.Provider>
	);

	function setCart(cart: Cart) {
		localStorage.setItem("cart", JSON.stringify(cart));
		setCurrentCart(cart);
	}
	function addToCart(item: CartGenericItem[] | CartSpecificItem) {
		const cart_copy = { ...getLocalCart() };

		if (Array.isArray(item)) {
			if (item.length == 0) return true;

			for (const new_item of item as CartGenericItem[]) {
				const existing_item = cart_copy.generic_items.find(i => i.sku == new_item.sku && i.max_price == new_item.max_price);
				if (existing_item) {
					existing_item.amount += new_item.amount;
				} else {
					cart_copy.generic_items.push(new_item);
				}
			}
		} else {
			const existing_item = cart_copy.specific_items.find(i => i.id == item.id);
			if (existing_item) {
				return false;
			} else {
				cart_copy.specific_items.push(item);
			}
		}

		setCart(cart_copy);

		return true;
	}
	function updateItemInCart(item: CartGenericItem) {
		const cart_copy = { ...currentCart };

		const found_item = cart_copy.generic_items.find(i => i.sku == item.sku && i.max_price == item.max_price);
		if (found_item) {
			found_item.amount = item.amount;
			setCart(cart_copy);
		}
	}
	function removeItemFromCart(item: CartGenericItem | CartSpecificItem | CartGenericItem[] | CartSpecificItem[]) {
		const cart_copy = { ...getLocalCart() };

		if (Array.isArray(item)) {
			for (const single_item of item) {
				removeSingleItemFromCart(single_item);
			}
		} else {
			removeSingleItemFromCart(item);
		}

		setCart(cart_copy);

		function removeSingleItemFromCart(item: CartGenericItem | CartSpecificItem) {
			if ("amount" in item) {
				const found_item_index = cart_copy.generic_items.findIndex(i => i.sku == item.sku && i.max_price == item.max_price);
				if (found_item_index != -1) {
					const found_item = cart_copy.generic_items[found_item_index];
					found_item.amount -= item.amount;
					if (found_item.amount <= 0) cart_copy.generic_items.splice(found_item_index, 1);
				}
			} else {
				cart_copy.specific_items = cart_copy.specific_items.filter(i => i.id != item.id);
			}
		}
	}
	function clearCart() {
		setCart(makeEmptyCart());
	}

	function setCheckoutItems(items: Cart | CartGenericItem[] | CartSpecificItem[]) {
		if (Array.isArray(items)) {
			if (items.length == 0) {
				clearCheckoutItems();
				return;
			}

			if ("amount" in items[0]) {
				items = { generic_items: items, specific_items: [] } as Cart;
			} else {
				items = { generic_items: [], specific_items: items } as Cart;
			}
		}

		localStorage.setItem("checkout_items", JSON.stringify(items));
		setCurrentCheckoutItems(items);
	}
	function moveCartToCheckout() {
		setCheckoutItems(currentCart);
	}
	function clearCheckoutItems() {
		setCheckoutItems(makeEmptyCart());
	}
}

export function useCartContext(): CartContextProps {
	const context = useContext(CartContext);

	if (typeof context === "undefined") {
		throw "useCartContext should be used within the CartContext provider!";
	}

	return context;
}

function getLocalCart() {
	if (isClient()) {
		const cart = localStorage.getItem("cart");
		if (cart) return JSON.parse(cart) as Cart;
	}

	return makeEmptyCart();
}
function getLocalCheckoutItems() {
	if (isClient()) {
		const items = localStorage.getItem("checkout_items");
		if (items) return JSON.parse(items) as Cart;
	}

	return makeEmptyCart();
}
function makeEmptyCart() {
	return {
		generic_items: [],
		specific_items: []
	};
}
