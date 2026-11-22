import { MAX_PRICE_VALUE } from "@/api/config";
import MongoItem from "@/mongo/MongoItem";
import { BuyBody, BuyGenericItem, Cart, DiscountCodeResult, IPendingSale, IUser } from "@/types";
import { makeImageURL } from "./images";

/* Discounts
Applied codes stored in sale.promo_codes
Discounts are subtracted from sale.cents (never below 0)
Extra items are added to sale.items, with normal cents value. sale.cents is not increased.
*/

const old_discount_codes: string[] = [];

export async function appyDiscountCodesToSale(user: IUser, sale: IPendingSale, buy_body: BuyBody): Promise<string | undefined> {
	if (buy_body.discount_codes?.length) {
		if (buy_body.discount_codes.length > 1) return "Only one discount code allowed";

		sale.promo_codes = [];
		for (let code of buy_body.discount_codes) {
			code = code.trim().toUpperCase();
			if (sale.promo_codes.find(c => c.code == code)) return "Discount code " + code + " already used";

			const result = await applyDiscountToSale(user, sale, code);
			if (typeof result == "string") return "Invalid code " + code + ": " + result;

			sale.promo_codes.push(result);

			// apply discount
			if (result.discount) {
				sale.cents -= result.discount;

				// dont reduce price below 0
				if (sale.cents < 0) {
					if (sale.payment.from_balance > 0) {
						sale.payment.from_balance += sale.cents;
						if (sale.payment.from_balance < 0) sale.payment.from_balance = 0;
					}
					sale.cents = 0;
				}
			}

			// add extra items
			if (result.extra_items?.length) {
				const buy_items: BuyGenericItem[] = [];
				for (let item of result.extra_items) {
					const known_item = buy_items.find(i => i.sku == item.sku);
					if (known_item) known_item.amount++;
					else buy_items.push({ sku: item.sku, amount: 1, max_price: item.max_price || MAX_PRICE_VALUE });
				}

				const used_items = sale.items.map(item => item.ids).flat();

				const [found_items, missing_items] = await MongoItem.getGenericItems(buy_items, user.steam_id, used_items);
				if (missing_items.length) return "Missing items for discount code " + code;

				// populate with real value
				for (let extra_item of result.extra_items) {
					const matching_found_items = found_items.filter(item => item.sku == extra_item.sku);
					const found_items_value = matching_found_items.reduce((acc, item) => acc + item.cents, 0);
					extra_item.value = found_items_value;
				}

				// add to sale
				for (let item of found_items) {
					const found_item = sale.items.find(
						sale_item => sale_item.from_promo && sale_item.sku == item.sku && sale_item.price_per_item == item.cents && sale_item.seller == item.steam_id
					);
					if (found_item) found_item.ids.push(item.item.id!);
					else {
						sale.items.push({
							sku: item.sku,
							price_per_item: item.cents,
							seller: item.steam_id,
							ids: [item.item.id!],
							item: {
								name: item.full_name,
								img: makeImageURL(item.item)
							},
							from_promo: true
						});
					}
				}
			}
		}
	}
}

interface DiscountInputItem {
	sku: string;
	price: number;
	amount: number;
}

export async function applyDiscountToSale(user: IUser, sale: IPendingSale, code: string, cents = sale.cents): Promise<DiscountCodeResult | string> {
	return applyDiscount(
		user,
		code,
		cents,
		sale.items.map(item => ({ sku: item.sku, price: item.price_per_item, amount: item.ids.length }))
	);
}
export async function applyDiscountToCart(user: IUser, cart: Cart, code: string): Promise<DiscountCodeResult | string> {
	const total =
		cart.generic_items.reduce((acc, item) => acc + item.amount * item.max_price, 0) + cart.specific_items.reduce((acc, item) => acc + item.expected_price, 0);
	const items = cart.generic_items
		.map(item => ({ sku: item.sku, price: item.max_price, amount: item.amount }))
		.concat(cart.specific_items.map(item => ({ sku: item.sku, price: item.expected_price, amount: 1 })));
	return applyDiscount(user, code, total, items);
}
export async function applyDiscount(user: IUser, code: string, cents: number, items: DiscountInputItem[]): Promise<DiscountCodeResult | string> {
	code = code.trim().toUpperCase();
	if (old_discount_codes.includes(code)) return "Code expired";

	const usedPromo = (promo: string) => user.used_promo_codes?.some(c => c.toUpperCase() === promo);

	switch (code) {
		case "FREEKEY": {
			// free key for one order over $20
			if (usedPromo(code)) return "Code already used";
			if (cents < 4) return "Order must be over $20";

			const MAX_KEY_PRICE = 200;

			const key_item = items.filter(item => item.sku == "5021;6" && item.price <= MAX_KEY_PRICE).sort((a, b) => a.price - b.price)[0];
			if (!key_item) {
				return {
					code,
					extra_items: [{ sku: "5021;6", max_price: 200 }],
					one_time_use: true,
					description: "1 free key added to order"
				};
			} else {
				return {
					code,
					target_sku: key_item.sku,
					discount: key_item.price,
					one_time_use: true,
					description: "Receive 1 free key"
				};
			}
		}
	}

	if (process.env.NODE_ENV == "development") {
		switch (code) {
			case "FREEKEY0": {
				// free key for one order over $20
				if (usedPromo(code)) return "Code already used";
				if (cents < 1) return "Order must be over $20";

				return {
					code,
					extra_items: [{ sku: "5021;6;uncraftable", max_price: 200 }],
					one_time_use: true,
					description: "1 free key"
				};
			}
			case "SAVEHALF": {
				// 20% off one order
				if (usedPromo(code)) return "Code already used";

				return {
					code,
					discount: Math.floor(cents * 0.2),
					one_time_use: true,
					description: "20% off"
				};
			}
		}
	}

	return "Unknown code";
}
