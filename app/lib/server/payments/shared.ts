import { domain } from "@/lib/shared/util";
import { IPendingSale } from "@/types";

export function makeReturnURL(sale_id: string) {
	return `${domain()}/checkout/done/${sale_id}`;
}
export function makeCancelURL(sale: IPendingSale) {
	const from_funding_page = sale.items.find(i => i.sku.includes("ctrade_balance_"));
	if (from_funding_page) return `${domain()}/fund`;
	return `${domain()}/checkout?canceled=${sale._id}`;
}
