export function waitFor(s: number) {
	return new Promise(resolve => setTimeout(resolve, s * 1000));
}

export function formatCentsToDollar(cents = 0, reduce_0 = true) {
	if (reduce_0 && !cents) return "-";

	const dollars = cents / 100;
	return `$ ${dollars.toFixed(2)}`;
}
/**
 * Calculates the fee for a given price and fee level.
 * @param cents
 * @param fee_level_decimal
 * @returns
 */
export function calculateFee(cents: number, fee_level_decimal: number) {
	if (cents <= 3) return 0;
	return Math.ceil(cents * fee_level_decimal);
}
/**
 * Calculates the fee of the price + fee.
 * @param cents
 * @param fee_level_decimal
 * @returns
 */
export function calculateFeeWithFee(cents: number, fee_level_decimal: number) {
	if (cents <= 3) return 0;
	return Math.ceil(cents / (1 - fee_level_decimal)) - cents;
}

export function domain() {
	const protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	return protocol + "://" + process.env.NEXT_PUBLIC_DOMAIN;
}
export function notificationDomain(use_ws: boolean) {
	let protocol;
	if (use_ws) protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "wss" : "ws";
	else protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	return protocol + "://" + process.env.NEXT_PUBLIC_NOTIFICATION_DOMAIN;
}
export function priceUpdateDomain() {
	const protocol = process.env.NEXT_PUBLIC_USE_HTTPS == "1" ? "https" : "http";
	return protocol + "://" + process.env.PRICE_UPDATE_DOMAIN;
}

export function makeItemLink(name: string) {
	if (name.includes("Site Balance")) return "/fund";
	else if (name.includes("Shelf Expander")) return "/dashboard";
	return "/item/" + encodeURIComponent(name);
}
