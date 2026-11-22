import { array, InferOutput, minLength, number, object, picklist, pipe, string } from "valibot";

export const history_export_types = ["purchases", "sales", "payouts"] as const;
export type HistoryExportType = (typeof history_export_types)[number];

/** Fields from sale_buyer_projection except auto_withdraw, status, confirmation, trade_ids, buyer. cents → dollars, items.item → items.name */
export const purchase_export_fields = [
	"timestamp",
	"dollars",
	"items.amount",
	"items.name",
	"items.sku",
	"items.price_per_item",
	"items.ids",
	"items.from_promo",
	"payment.method",
	"payment.from_balance",
	"payment.keys",
	"promo_codes"
] as const;
export type PurchaseExportField = (typeof purchase_export_fields)[number];

/** Fields from sale_seller_projection except items.seller. cents → dollars, items.item → items.name */
export const sale_export_fields = [
	"dollars",
	"fee",
	"timestamp",
	"items.amount",
	"items.name",
	"items.sku",
	"items.price_per_item",
	"items.fee_per_item",
	"items.ids"
] as const;
export type SaleExportField = (typeof sale_export_fields)[number];

export const payout_export_fields = ["timestamp", "amount", "currency", "fee", "method"] as const;
export type PayoutExportField = (typeof payout_export_fields)[number];

export const purchase_export_field_labels: Record<PurchaseExportField, string> = {
	timestamp: "Date (UTC)",
	dollars: "Amount (USD)",
	"items.amount": "Item quantity",
	"items.name": "Item name",
	"items.sku": "Item SKU",
	"items.price_per_item": "Item price (USD)",
	"items.ids": "Item IDs",
	"items.from_promo": "From promo",
	"payment.method": "Payment method",
	"payment.from_balance": "Paid from balance (USD)",
	"payment.keys": "Keys used",
	promo_codes: "Promo codes"
};

export const sale_export_field_labels: Record<SaleExportField, string> = {
	timestamp: "Date (UTC)",
	dollars: "Amount (USD)",
	fee: "Fee (USD)",
	"items.amount": "Item quantity",
	"items.name": "Item name",
	"items.sku": "Item SKU",
	"items.price_per_item": "Item price (USD)",
	"items.fee_per_item": "Item fee (USD)",
	"items.ids": "Item IDs"
};

export const payout_export_field_labels: Record<PayoutExportField, string> = {
	timestamp: "Date (UTC)",
	amount: "Amount (USD)",
	currency: "Currency",
	fee: "Fee (USD)",
	method: "Method"
};

export const HistoryExportSchema = object({
	type: picklist(history_export_types),
	from: number(),
	to: number(),
	fields: pipe(array(string()), minLength(1))
});
export type HistoryExportRequest = InferOutput<typeof HistoryExportSchema>;
