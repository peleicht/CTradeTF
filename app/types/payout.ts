import { InferOutput, literal, number, object, optional, string, union } from "valibot";

export enum PayoutStatus {
	PENDING = 0,
	COMPLETED = 1, // unused, use SENT instead
	CANCELLED = 2,
	FAILED = 3,
	UNDER_CONSTRUCTION = 4,
	SENT = 5,
	SENDING = 6 // busy, cant be cancelled
}
export interface IPayout {
	_id: any;
	steam_id: string;
	email?: string;
	/**
	 * payout amount in cents, including fee
	 */
	amount: number;
	currency?: string;
	fee: number;
	third_party_fee?: number;
	method: PayoutMethod;
	timestamp: number;
	status: number;
	info?: PayPalPayoutInfo | CryptoPayoutInfo; // additional data, e.g. addresses for bank/crypto payouts
	data?: any; // resulting payout data from processor
	locked?: boolean;
	from_ip_address?: string;
}
export interface PayPalPayoutInfo {
	paypal_email: string;
}
export interface CryptoPayoutInfo {
	crypto_currency: string;
	crypto_network: string;
	crypto_address: string;
	converted_currency_estimate?: number;
	fee_estimate?: number;
	tx_hash?: string;
}

export const payout_methods: string[] = ["paypal", "bank_transfer", "crypto"];
export type PayoutMethod = "paypal" | "bank_transfer" | "crypto";

/**
 * Available balances in all money accounts and transfers between them
 * USD balances in cents. Crypto balances in full amount.
 */
export interface PayoutInfo {
	outstanding_balance: number;
	coinbase_balance_usdc: number;
	coinbase_balance_eth: number;
	stripe_balance: number;
	paypal_balance: number;
	uniwire_balance: number;
	kraken_balance_usd: number;
	kraken_balance_usdc: number;
	paypal_bank_transfer: number;
	stripe_bank_transfer: number;
	bank_kraken_transfer: number;
}
export const crypto_payout_currencies = ["USDC"] as const;
export type CryptoPayoutCurrencies = (typeof crypto_payout_currencies)[number];

export const crypto_payout_networks = ["BASE"] as const;
export type CryptoPayoutNetworks = (typeof crypto_payout_networks)[number];

export const PayoutSearchSchema = object({
	timestamp: optional(number()),
	page: optional(number())
});
export type PayoutSearch = InferOutput<typeof PayoutSearchSchema>;

export const InitPaypalPayoutBodySchema = object({
	method: literal("paypal"),
	email: string(),
	amount: number()
});
export const InitCryptoPayoutBodySchema = object({
	method: literal("crypto"),
	amount: number(),
	currency: string(),
	network: string(),
	address: string()
});
export const InitPayoutBodySchema = union([InitPaypalPayoutBodySchema, InitCryptoPayoutBodySchema]);
export type InitPayoutBody = InferOutput<typeof InitPayoutBodySchema>;

export interface PayoutSearchResult {
	payouts: IPayout[];
	more: boolean;
}

export interface DailyPayoutInfo {
	date: string;
	count: number;
	amount: number;
	fees: number;
	third_party_fees: number;
}

export interface UniwireBalanceResult {
	result: UniwireBalance[];
}
export interface UniwireBalance {
	id: string;
	name: string;
	balances: UniwireBalanceItem;
	token_balances?: UniwireBalanceItem[];
}
export interface UniwireBalanceItem {
	available?: string;
	pending?: string;
	to_consolidate?: string;
	currency?: string;
	network?: string;
}

export interface UniwirePayoutResult {
	result: UniwirePayout;
}
export interface UniwirePayout {
	id: string;
	kind: string;
	txid: string;
	created_at: string;
	executed_at: string;
	profile_id: string;
	wallet_id: string;
	confirmations: number;
	status: UniwirePayoutStatus;
	network: string;
	network_fee_pays: string;
	network_fee_preset: string;
	network_fee: number;
	passthrough: string;
	reference_id: string;
	amount: {
		total: string;
		network_fee: string;
	};
	recipients: {
		id: string;
		address: string;
		amount: {
			requested: {
				amount: string;
				currency: string;
			};
			received: {
				amount: string;
				currency: string;
			};
			custom_fee?: string;
			notes: string;
		};
	}[];
}
export interface UniwirePayoutWebhook {
	callback_id: string;
	callback_status: UniwirePayoutStatus;
	signature: string;
	payout: UniwirePayout;
}

export interface UniwireExchangeRatesResult {
	result: UniwireExchangeRate[];
}
export interface UniwireExchangeRate {
	id: string;
	kind: string;
	symbol: string;
	rate_usd: string;
	rate_btc: string;
	sign: string;
}

/* draft	Either payout was created manually in the app and is not yet approved or payout was made by an API, but the payout amount was larger than "Max Payout" value for current API key - in such case requires manual approval in the app.
scheduled	Payout is scheduled to be executed at certain time.
queued	Payout is queued as part of a larger batch (TON network only).
new	Payout is just created and is awaiting further processing.
pending	Payout transaction is broadcast on the Bitcoin network (0 confirmations).
confirmed	Payout transaction is included in the first block (1 confirmation).
complete	Payout transaction has 6+ confirmations.
rejected	Payout draft requiring approval has been rejected through API.
unconfirmed	Payout have been unconfirmed for more that 24h.
awaiting_funds	Payout is using "reserve wallet" functionality and is awaiting for funds to be converted and added to wallet balance.
awaiting_policies	Payout is awaiting payout policies to be complete - for example extra signatures, etc. */
export const UniwirePayoutStatuses = [
	"draft",
	"scheduled",
	"queued",
	"new",
	"pending",
	"confirmed",
	"complete",
	"rejected",
	"unconfirmed",
	"awaiting_funds",
	"awaiting_policies"
] as const;
export type UniwirePayoutStatus = (typeof UniwirePayoutStatuses)[number];
export const UniwirePendingPayoutStatuses = ["draft", "scheduled", "queued", "new", "pending", "confirmed", "complete", "awaiting_funds"];
