// Special accounts
export const ADMIN_STEAM_ID = "76561198169960987";
export const KEYS_STEAM_ID = "76561199690811031";
export const MISSING_ITEMS_STEAM_ID = "76561199690886551";

// User
export const JWT_EXPIRE_TIME = 60 * 60 * 24 * 31; // 1 month
export const SAFE_TRANSACTION_AGE = 1000 * 60 * 60 * 24 * 30; // consider a transaction not chargebackable after 30 days, trust user more
export const DEFAULT_MAX_SHELF_SPACE = 300;
export const DEFAULT_WITHDRAWAL_LIMIT = 1000000; // 10.000 USD
export const RISK_CHECK_FREQUENCY = 1000 * 60 * 60 * 24 * 30; // 30 days
export const DEFAULT_RISK_SCORE = 4; // default risk score for new users, or if check failed
export const MAX_RISK_SCORE = 3;
export const CHECK_EXPENSIVE_RISK_SCORE_CENTS = 5000;
export const EXTRA_RISK_SCORE_PER_RECENT_BUY_CENTS = 50000; // add 1 to risk score for every x cents spent in the last day
export const EXTRA_RISK_SCORE_PER_RECENT_CHECKOUTS = 3; // add 1 to risk score for every x checkouts in the last day

// Fees
export const DAILY_SALES_MAX_AGE = 1000 * 60 * 60 * 24; // 1 day
export const RECENT_SALES_MAX_AGE = 1000 * 60 * 60 * 24 * 30; // 30 days
export const SELLER_FEE = 0.06; // 6%
export const KEY_PAYMENT_FEE = 0;
export const PAYPAL_PAYOUT_FEE = 0.02;
export const CRYPTO_PAYOUT_FEE = 0.01;
export const CRYPTO_KRAKEN_CONVERSION_FEE = 0.002;
export const KRAKEN_COINBASE_TRANSFER_FEE_CENTS = 200;

// Listings
export const MIN_DEALS_PERCENTAGE = 4;
export const FEATURED_ITEMS_COUNT = 7;
export const RETURN_HOT_ITEMS_COUNT = 10;
export const MAX_LISTINGS_BULK_UPDATE = 500;
export const RETURN_LISTINGS_USER_COUNT = 500;
export const RETURN_LISTINGS_USER_COUNT_API = 1000;
export const RETURN_BASE_SEARCH_ITEMS_COUNT = 10;
export const RETURN_SEARCH_ITEMS_COUNT = 20;
export const RETURN_LISTINGS_COUNT = 100;

export const MAX_PRICE_VALUE = 9999999;

// Sales
export const RETURN_SALES_COUNT = 50;
export const EXPIRE_SALES_TIME = 1000 * 60 * 30; // 30 minutes (stripe requires >= 30 minutes)
export const FORCE_EXPIRE_SALES_TIME = 1000 * 60 * 60 * 4; // 4 hours, expire even if do_not_cancel is true
export const FORCE_UNSET_PENDING_SALE_TIME = 1000 * 60 * 60 * 6; // must be longer than max crypto invoice time
export const FORCE_UNSET_PENDING_WITHDRAWAL_TIME = 1000 * 60 * 60 * 6;

// Referrals
export const REFERRAL_BUNUS = 0.01; // 1% of the sale value
export const REFERRAL_TIME = 1000 * 60 * 60 * 24 * 90; // referee will gain REFERRAL_BUNUS for 30 days
export const REFERRAL_REMEMBER_TIME = 1000 * 60 * 60 * 24 * 7; // referral cookie expires after 7 days

// Support
export const MAX_TICKETS_RETURN = 20;

// Notifications
export const MAX_NOTIFICATIONS_RETURN = 10;

// Mods
export const RETURN_USER_COUNT = 14;
export const RETURN_LOGS_COUNT = 50;
export const CLOSE_TICKET_AFTER = 1000 * 60 * 60 * 24 * 7; // 7 days

// API
export const MAX_REQUESTS_PER_MINUTE = 30;
export const MAX_PRICE_UPDATE_FREQUENCY = 1000 * 60 * 60 * 6 - 10; // 6 hours
export const BUY_WAIT_TIME_AFTER_PRICE_UPDATE = 1000 * 60 * 60; // cant buy an item within an hour of its price being updated

// Internal transfers
export const MIN_KRAKEN_SEND_AMOUNT = 100000; // 1.000 USDC
export const LOST_ITEM_EXPIRE_TIME = 1000 * 60 * 60 * 24 * 30; // 30 days, delete lost items after this time
export const MIN_STRIPE_PAYOUT_AMOUNT = 50000; // 500 USD
export const MIN_STRIPE_BALANCE = 1000; // 10 USD, keep to cover radar fees and such

// Times
export const HOUR = 1000 * 60 * 60;
export const DAY = 24 * HOUR;
