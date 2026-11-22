enum EBans {
	ALL = "all", // only covers buying, selling, api
	LOGIN = "login",
	BUYING = "buying",
	SELLING = "selling",
	API = "api",
	SUPPORT = "support",
	WITHDRAW = "withdraw",
	PAYOUT = "payout",
	// below are external bans
	BACKPACK = "backpack"
}

export const INTERNAL_BANS = [EBans.ALL, EBans.LOGIN, EBans.BUYING, EBans.SELLING, EBans.API, EBans.SUPPORT, EBans.WITHDRAW, EBans.PAYOUT];
export const EXTERNAL_BANS = [EBans.BACKPACK];

export const ALL_INCLUDED_BANS = [EBans.BUYING, EBans.SELLING, EBans.API];

export const INVISIBLE_BANS = [EBans.LOGIN, EBans.WITHDRAW];

export default EBans;
