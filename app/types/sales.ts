import { InferOutput, number, object, optional, string } from "valibot";
import { IUser } from ".";

/**
 * open: waiting for payment, skipped when using balance
 * paid: waiting for delivery (unused)
 * trade_sent: special status for key orders; trade sent, waiting for accept
 * ready: waiting for delivery, skipped when no auto withdraw
 * review: account or order is potentially fraudulent, waiting for manual review
 * delivered: trade sent / items in site inventory
 */
export type SaleStatus =
	"open" | "paid" | "trade_sent" | "ready" | "review" | "delivered" | "expired" | "failed" | "canceled" | "trade_failed" | "trade_declined" | "refunded";
export const finished_sale_states: SaleStatus[] = ["ready", "delivered", "trade_failed", "trade_declined"];
export const unmodifiable_sale_states: SaleStatus[] = ["delivered", "expired", "failed", "canceled", "refunded"];

export const payment_methods = ["balance", "keys", "paypal", "card", "crypto", "afterpay", "cashapp"] as const;
export type PaymentMethod = (typeof payment_methods)[number];
export const stripe_payment_methods = ["card", "cashapp", "afterpay"];

export interface ISale {
	_id: any;
	buyer: string; // steam_id
	cents: number; // total cents in cents (including fee)
	fee: number; // total fees in cents
	auto_withdraw?: boolean;
	status: SaleStatus;
	timestamp: number;
	items: SaleItem[];
	payment: {
		method: PaymentMethod;
		from_balance: number;
		payment_id?: string;
		keys?: number; // keys used for payment (does not include from_balance)
		payment_data?: any; // third party payment data
		third_party_fee?: number; // third party fee in cents
	};
	promo_codes?: DiscountCodeResult[];
	risk_rating?: SaleSusRating;
	indempotency_key?: string;
	from_ip_address?: string;
	confirmation?: {
		token?: string;
		email: string;
		confirmed?: boolean;
	};
	kyc_required?: boolean;
	referral?: {
		steam_id: string;
		cents: number;
	};
	trade_ids?: string[];
}
export interface SaleSusRating {
	value: number;
	good?: GoodSaleResultStats;
	bad?: BadSaleResultStats;
}
export interface GoodSaleResultStats {
	risk_level?: number;
	account_verified?: boolean;
	secured_3d?: boolean;
	paypal_email_verified?: boolean;
	kyc_matches_name?: boolean;
	[other: string]: any;
}
export interface BadSaleResultStats {
	high_value?: boolean;
	risk_level?: number;
	paypal_checkout?: boolean;
	not_account_verified?: boolean;
	other_sale_review?: boolean;
	recent_sale_volume?: number;
	recent_sale_attempts?: number;
	is_balance_checkout?: boolean;
	recent_registration?: boolean;
	kyc_name_mismatch?: boolean;
	[other: string]: any;
}
export interface DiscountCodeResult {
	code: string;
	extra_items?: {
		sku: string;
		max_price?: number;
		value?: number; // real value of added items to use for discount display
	}[];
	discount?: number; // discount amount in cents
	target_sku?: string; // sku of the item that is being discounted
	one_time_use?: boolean;
	description: string;
}
export type CheckoutCodeResult = { type: "promo"; code: DiscountCodeResult } | { type: "referral"; referred_by: string } | { type: "error"; message: string };

export type IPendingSale = Omit<ISale, "fee" | "items"> & {
	items: Omit<SaleItem, "fee_per_item">[]; // calculate fee on completion
	bot_id?: number;
	do_not_cancel?: boolean; // used for crypto payments, do not cancel sale if payment is confirming
	payment: {
		crypto_type?: CryptoType;
	} & ISale["payment"];
};
export const crypto_types = [
	"BTC",
	"BTC_LIGHTNING",
	"USDT-BSC",
	"USDC-BSC",
	"BUSD",
	"USDT-ARBITRUM",
	"USDC-ARBITRUM",
	"ETH",
	"ETH_USDT",
	"ETH_USDC",
	"LTC",
	"XRP"
] as const;
export type CryptoType = (typeof crypto_types)[number];

export type ReviewSale = Omit<ISale, "buyer"> & {
	buyer: IUser;
};

export interface SaleItem {
	sku: string;
	price_per_item: number;
	fee_per_item: number;
	seller: string;
	ids: string[];
	item: {
		name: string;
		img?: string;
	};
	from_promo?: boolean;
}
export interface SingleSale {
	name: string;
	sku: string;
	count: number;
	total_price: number;
	img: string;
	timestamp: number;
}

export interface DailySalesVolumeSteamID {
	date: string;
	volume: number;
}
export interface DailySalesSKU {
	date: string;
	amount: number;
	median: number;
}

export const SalesSearchSchema = object({
	sku: optional(string()),
	timestamp: optional(number()),
	page: optional(number())
});
export type SalesSearch = InferOutput<typeof SalesSearchSchema>;

export interface SalesSearchResult {
	sales: ISale[];
	more: boolean;
}

export interface TransactionInfo {
	daily_sales: DailySalesInfo[];
	total_referral_cents: number;
}
export interface DailySalesInfo {
	date: string;
	count: number;
	amount: number;
	fees: number;
	third_party_fees: number;
}

export interface ReferralInfo {
	cents_earned: number;
	user_count: number;
	referral_code: string;
	referred_by?: string;
}

export interface UniwirePaymentResult {
	result: UniwirePayment;
}
export interface UniwirePayment {
	id: string;
	kind: string;
	created_at: string;
	profile_id: string;
	address: string;
	lightning?: string;
	network: string;
	status: UniwirePaymentStatus;
	amount: {
		requested: {
			amount: string;
			currency: string;
		};
		invoiced: {
			amount: string;
			currency: string;
		};
		paid: {
			amount: number;
			currency: string;
		};
		paid_total?: {
			// If custom fee is used
			amount: string;
			currency: string;
		};
	};
	custom_fee?: string;
	min_confirmations?: string;
	zero_conf_enabled?: string;
	notes: string;
	passthrough: string;
	transactions: {
		id: string;
		txid: string;
		kind: string;
		confirmations: number;
		amount: number;
		created_at: string;
		currency: string;
		url: string;
	}[];
}
export const UniwirePaymentStatuses = ["new", "incomplete", "paid", "confirmed", "complete", "expired", "failed"] as const; // expired, failed not observed
export type UniwirePaymentStatus = (typeof UniwirePaymentStatuses)[number];

export interface UniwirePaymentWebhook {
	callback_id: string;
	callback_status: string;
	signature: string;
	invoice: UniwirePayment;
}
