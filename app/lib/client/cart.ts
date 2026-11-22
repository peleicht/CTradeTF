import { Cart } from "@/types";

export function getCartItemCount(cart: Cart) {
	const generic_items = cart.generic_items.reduce((acc, item) => acc + item.amount, 0);
	const specific_items = cart.specific_items.length;

	return generic_items + specific_items;
}
export function getCartTotalPrice(cart: Cart) {
	let total = 0;
	for (const item of cart.generic_items) {
		total += item.amount * item.max_price;
	}
	for (const item of cart.specific_items) {
		total += item.expected_price;
	}

	return total;
}
