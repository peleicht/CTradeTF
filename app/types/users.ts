import SteamID from "steamid";
import { InferOutput, literal, number, object, optional, string, union } from "valibot";
import { DailySalesVolumeSteamID, SingleSale } from ".";
import EBans from "./enums/EBans";
import ERoles from "./enums/ERoles";
import Stripe from "stripe";

export interface APIKeyData {
	prefix: string;
	hash: string;
}
export interface IUser {
	steam_id: string;
	username: string;
	balance: number;
	bought_balance?: number; // balance that was bought with real money (cant be withdrawn)
	avatar_small: string;
	avatar_large: string;
	trade_url?: string;
	api_key?: APIKeyData;
	emails: string[];
	phone?: string;
	fixed_fee?: number;
	fees_paid: number;
	risk_rating?: RiskRating;
	known_ips: string[];
	bans: EBans[];
	ban_reason?: string;
	ban_expires?: number;
	external_bans: EBans[];
	warnings: string[];
	createdAt: Date;
	updatedAt: Date;
	roles: ERoles[];
	shelf_space: number;
	withdrawal_limit: number;
	has_not_withdrawn_items?: boolean;
	unread_support_tickets?: string;
	kick_session_before?: number;
	pending_email?: {
		email: string;
		token: string;
	};
	address?: IAddress;
	used_promo_codes?: string[];
	alias?: string; // treat this account as if it were the same as another account
	display_name?: string;
	hide_display_name?: boolean;
	mod_note?: string;
	is_whitelisted?: boolean;
	automatic_payout?: AutomaticPayoutInfo;
	referred_by?: string;
	referral_code?: string;
	is_temp_data?: boolean; // if true, the data is temporary (i.e. initial fetch from steam failed) and shall be updated later
}
export interface RiskRating {
	value: number;
	good?: GoodResultStats;
	bad?: BadResultStats;
	last_check: number;
	fixed_value?: number;
	verified_paypal_emails?: string[];
	customer_names?: string[];
	kyc?: {
		/** Verification status
		 * - required: KYC is required, user has not started verification
		 * - pending: KYC is completed verification, waiting for stripe to verify
		 * - verified: user is verified
		 * - failed: KYC has failed, user can try again
		 * - cancelled: user has cancelled verification
		 */
		status: "required" | "pending" | "verified" | "failed" | "cancelled";
		data?: Stripe.Identity.VerificationSession;
		request_selfie?: boolean;
		order_cents?: number;
		demanded_at?: number;
	};
}
export const AutomaticPayoutInfoSchema = object({
	method: union([literal("paypal"), literal("crypto"), literal("keys")]),
	paypal_email: optional(string()),
	wise_account_id: optional(number()),
	crypto_currency: optional(string()),
	crypto_network: optional(string()),
	crypto_address: optional(string()),
	min_balance: optional(number()),
	min_amount: optional(number()),
	max_key_price: optional(number()),
	key_purchase_time: optional(number())
});
export type AutomaticPayoutInfo = InferOutput<typeof AutomaticPayoutInfoSchema>;
export interface IAddress {
	name: string;
	line_1?: string;
	line_2?: string;
	line_3?: string;
	email?: string;
}

export interface UserInfo {
	steam_id: string;
	username: string;
	avatar_small: string;
	avatar_large: string;
	created_at?: number;
	bans: EBans[];
	roles: ERoles[];
	ban_reason?: string;
	ban_expires?: number;
	display_name?: string;
}
export type PersonalUserInfo = UserInfo & {
	balance: number;
	trade_url?: string;
	emails: string[];
	phone?: string;
	fixed_fee?: number;
	api_key_prefix?: string;
	shelf_space: number;
	bans: EBans[];
	ban_reason?: string;
	ban_expires?: number;
	warnings: string[];
	has_not_withdrawn_items?: boolean;
	unread_support_tickets?: string;
	referred_by?: string;
	referral_code?: string;
	kyc?: {
		status: "required" | "pending" | "verified" | "failed" | "cancelled";
		order_cents?: number;
	};
};
export type BotPersonalUserInfo = PersonalUserInfo & {
	remaining_space: number;
};

export interface GoodResultStats {
	level?: number;
	is_automatic?: boolean;
	ref_value?: number;
	pos_trust?: number;
	friend_number?: number;
	kyc_successful?: boolean;
	paypal_email_verified?: boolean;
}
export interface BadResultStats {
	profile_names?: string[];
	level?: number;
	total_playtime?: number;
	tf2_playtime?: number;
	tf2_not_owned?: boolean;
	ref_value?: number;
	achievement_count?: number;
	achievement_playtime_ratio?: number;
	profile_public?: boolean;
	avatar_set?: boolean;
	profile_created_ago?: number;
	friend_number?: number;
	neg_trust?: number;
	friends_private?: boolean;
	steam_banned?: boolean;
	steam_rep_banned?: boolean;
	bp_banned?: boolean;
	bp_scammer_banned?: boolean;
	bp_ban_expires?: number;
	marketplace_banned?: boolean;
	mp_chargeback_banned?: boolean;
	customer_names?: string[];
}

export interface SteamPlayerData {
	steamid: string;
	communityvisibilitystate: number; // 1 - Private, 3 - Public
	profilestate: number; // 1 - Has a profile configured, 0 - No profile configured
	personaname: string; // Display name
	commentpermission: number; // 1 - Friends Only, 2 - Public
	profileurl: string;
	avatar: string; // 32x32
	avatarmedium: string; // 64x64
	avatarfull: string; // 184x184
	avatarhash: string;
	lastlogoff: number; // Unix timestamp
	personastate: number; // 0 - Offline, 1 - Online, 2 - Busy, 3 - Away, 4 - Snooze, 5 - looking to trade, 6 - looking to play
	primaryclanid: string;
	timecreated: number; // Unix timestamp
	personastateflags: number; // 1 - Has Rich Presence, 2 - In-game, 4 - Online using Web, 256 - Online using Mobile
	realname?: string;
	gameextrainfo?: string; // Game description if user is in-game
	gameid?: string; // Game id if user is in-game
}

export interface DashboardInfo {
	recent_sales_volume: number;
	total_listed_items: number;
	total_listed_items_value: number;
	total_unlisted_items: number;
	recent_sales: SingleSale[];
	daily_sales_volume: DailySalesVolumeSteamID[];
	has_api_key: boolean;
}
export interface DBUserInfo {
	user_amount: number;
	seller_amount: number;
}

export const trade_url_regex = new RegExp(/^https?:\/\/(?:www\.)?steamcommunity\.com\/tradeoffer\/new\/\?partner=(\d+)&token=([a-zA-Z0-9-_]+)$/);
export function validateTradeURL(trade_url?: string, expected_steamid?: string) {
	if (trade_url === "") return true;

	const reg = trade_url?.match(trade_url_regex);
	if (!reg) return false;

	const partner = reg[1];
	if (!partner) return false;

	const steam_id = SteamID.fromIndividualAccountID(partner);
	if (!steam_id.isValid()) return false;

	if (expected_steamid && expected_steamid !== steam_id.getSteamID64()) return false;

	return true;
}
export function validateEmail(email: string) {
	if (email === "") return true; // allow empty email (for removal)

	const re = /\S+@\S+\.\S+/;
	return re.test(email);
}
