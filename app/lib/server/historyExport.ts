import {
	HistoryExportType,
	IPayout,
	ISale,
	PayoutExportField,
	payout_export_fields,
	PurchaseExportField,
	purchase_export_fields,
	SaleExportField,
	SaleItem,
	sale_export_fields
} from "@/types";

const MAX_EXPORT_ROWS = 10000;

export function centsToDollars(cents: number | undefined | null) {
	if (cents == null || isNaN(cents)) return 0;
	return Math.round(cents) / 100;
}

export function timestampToUtcString(timestamp: number) {
	return new Date(timestamp).toISOString();
}

export function escapeCsvCell(value: unknown): string {
	if (value == null) return "";
	const str = typeof value === "string" ? value : Array.isArray(value) || typeof value === "object" ? JSON.stringify(value) : String(value);
	if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
	return str;
}

export function rowsToCsv(headers: string[], rows: unknown[][]): string {
	const lines = [headers.map(escapeCsvCell).join(",")];
	for (const row of rows) {
		lines.push(row.map(escapeCsvCell).join(","));
	}
	return lines.join("\n");
}

function isPurchaseField(field: string): field is PurchaseExportField {
	return (purchase_export_fields as readonly string[]).includes(field);
}
function isSaleField(field: string): field is SaleExportField {
	return (sale_export_fields as readonly string[]).includes(field);
}
function isPayoutField(field: string): field is PayoutExportField {
	return (payout_export_fields as readonly string[]).includes(field);
}

export function validateExportFields(type: HistoryExportType, fields: string[]) {
	const allowed = type === "purchases" ? purchase_export_fields : type === "sales" ? sale_export_fields : payout_export_fields;
	const allowed_set = new Set<string>(allowed);
	const selected = fields.filter(field => allowed_set.has(field));
	if (selected.length === 0) throw new Error("No valid fields selected");
	return selected;
}

function getItemFields(fields: string[]) {
	return fields.filter(field => field.startsWith("items.")).map(field => field.slice("items.".length));
}
function getPaymentFields(fields: string[]) {
	return fields.filter(field => field.startsWith("payment.")).map(field => field.slice("payment.".length));
}

function itemCellValue(item: SaleItem & { name?: string }, key: string) {
	switch (key) {
		case "amount":
			return item.ids?.length || 0;
		case "sku":
			return item.sku;
		case "price_per_item":
			return centsToDollars(item.price_per_item);
		case "fee_per_item":
			return centsToDollars(item.fee_per_item);
		case "ids":
			return item.ids?.join(";") ?? "";
		case "name":
			return item.name ?? item.item?.name;
		case "from_promo":
			return item.from_promo ?? false;
		default:
			return undefined;
	}
}

function saleTopLevelValue(sale: ISale, field: string, item?: SaleItem) {
	switch (field) {
		case "dollars":
			if (item) return centsToDollars(item.price_per_item * (item.ids?.length || 1));
			return centsToDollars(sale.cents);
		case "fee":
			if (item) return centsToDollars((item.fee_per_item || 0) * (item.ids?.length || 1));
			return centsToDollars(sale.fee);
		case "timestamp":
			return timestampToUtcString(sale.timestamp);
		case "promo_codes":
			return sale.promo_codes ?? [];
		default:
			return undefined;
	}
}

function paymentCellValue(sale: ISale, key: string) {
	switch (key) {
		case "method":
			return sale.payment?.method;
		case "from_balance":
			return centsToDollars(sale.payment?.from_balance);
		case "keys":
			return sale.payment?.keys;
		default:
			return undefined;
	}
}

export function salesToCsv(type: "purchases" | "sales", sales: ISale[], fields: string[]) {
	const selected = type === "purchases" ? fields.filter(isPurchaseField) : fields.filter(isSaleField);
	const item_keys = getItemFields(selected);
	const payment_keys = getPaymentFields(selected);
	const top_level = selected.filter(field => !field.startsWith("items.") && !field.startsWith("payment."));

	const headers = [...top_level, ...payment_keys.map(key => `payment.${key}`), ...item_keys.map(key => `items.${key}`)];

	const rows: unknown[][] = [];
	for (const sale of sales) {
		if (rows.length >= MAX_EXPORT_ROWS) break;

		const payment_values = payment_keys.map(key => paymentCellValue(sale, key));

		if (item_keys.length === 0) {
			const top_values = top_level.map(field => saleTopLevelValue(sale, field));
			rows.push([...top_values, ...payment_values]);
			continue;
		}

		for (const item of sale.items || []) {
			if (rows.length >= MAX_EXPORT_ROWS) break;
			const top_values = top_level.map(field => saleTopLevelValue(sale, field, item));
			const item_values = item_keys.map(key => itemCellValue(item, key));
			rows.push([...top_values, ...payment_values, ...item_values]);
		}
	}

	return rowsToCsv(headers, rows);
}

export function payoutsToCsv(payouts: IPayout[], fields: string[]) {
	const selected = fields.filter(isPayoutField).sort((a, b) => payout_export_fields.indexOf(a) - payout_export_fields.indexOf(b));
	const headers = [...selected];
	const rows: unknown[][] = [];

	for (const payout of payouts) {
		if (rows.length >= MAX_EXPORT_ROWS) break;
		rows.push(
			selected.map(field => {
				switch (field) {
					case "amount":
						return centsToDollars(payout.amount);
					case "currency":
						return payout.currency ?? "USD";
					case "fee":
						return centsToDollars(payout.fee);
					case "method":
						return payout.method;
					case "timestamp":
						return timestampToUtcString(payout.timestamp);
					default:
						return "";
				}
			})
		);
	}

	return rowsToCsv(headers, rows);
}

export { MAX_EXPORT_ROWS };
