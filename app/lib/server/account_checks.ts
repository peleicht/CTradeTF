import Logs from "@/mongo/Logs";
import User from "@/mongo/User";
import { BadResultStats, GoodResultStats, SteamPlayerData, RiskRating } from "@/types";
import EBans from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";

const sus_name_parts = ["BS #", "BOT DEPOSIT ", "DATABASE"];
const scammer_ban_reasons = ["scam", "alt", "fence"]; // check bp ban for these reasons (scam/alt of scammer)

/**
 * Checks various sources for the trustworthiness of a user.
 * @param user
 * @returns [risk_rating, external_bans] to be assigned to the user
 */
export async function doProfileCheck(steam_id: string): Promise<[RiskRating, EBans[]] | undefined> {
	let risk_level = 0;

	const results = await Promise.all([
		getAliases(steam_id),
		getSteamLevel(steam_id),
		getPlaytime(steam_id),
		getBPUserInfo(steam_id),
		getAchievementCount(steam_id),
		getSteamProfileInfo(steam_id),
		getFriendNumber(steam_id)
	]);

	const [aliases, level, playtimes, bp_info, achievement_count, steam_info, friend_number] = results;

	if (steam_info) {
		const full_info = steam_info[3];
		User.updateOne(
			{ steam_id },
			{ $set: { username: full_info.personaname, avatar_small: full_info.avatarmedium, avatar_large: full_info.avatarfull }, $unset: { is_temp_data: 1 } }
		);
	}

	const check_names = ["aliases", "level", "playtimes", "bp_info", "achievement_count", "steam_info", "friend_number"];
	const failed_checks = check_names.filter((_, i) => results[i] == undefined);
	if (failed_checks.length >= 3) {
		const failed_checks_str = failed_checks.join(", ");
		Logs.log("system", "risk_check_failed", steam_id + ": " + failed_checks_str, ELogLevel.WARN);
		return;
	}

	const bans: EBans[] = [];
	const good: GoodResultStats = {};
	const bad: BadResultStats = {};

	// names commonly used by scammers
	if (aliases != undefined) {
		const sus_names = getSusNames(aliases);
		if (sus_names.length != 0) {
			risk_level += 4;
			bad.profile_names = sus_names;
		}
	}

	// low steam level
	if (level != undefined) {
		if (level <= 1) {
			risk_level += 2;
			bad.level = level;
		} else if (level <= 2) {
			risk_level++;
			bad.level = level;
		} else if (level >= 100) {
			risk_level -= 3;
			good.level = level;
		} else if (level >= 60) {
			risk_level -= 1;
			good.level = level;
		}
	}

	// low playtime
	if (playtimes) {
		const [games_public, tf2_playtime, total_playtime] = playtimes;
		if (games_public) {
			if (tf2_playtime === undefined) {
				risk_level += 2;
				bad.tf2_not_owned = true;
			} else if (tf2_playtime < 1) {
				risk_level += 3;
				bad.tf2_playtime = tf2_playtime;
			} else if (tf2_playtime < 10) {
				risk_level++;
				bad.tf2_playtime = tf2_playtime;
			}

			if (total_playtime < 100) {
				risk_level++;
				bad.total_playtime = total_playtime;
			}
		}
	}

	// normal looking bp profile
	if (bp_info) {
		const [is_automatic, site_ban_reason, site_ban_expires, ref_value, pos_trust, neg_trust] = bp_info;
		if (is_automatic) {
			risk_level -= 4;
			good.is_automatic = is_automatic;
		}

		if (site_ban_reason) {
			bans.push(EBans.BACKPACK);
			risk_level += 4;
			bad.bp_banned = true;
			bad.bp_ban_expires = site_ban_expires;
			if (scammer_ban_reasons.some(reason => site_ban_reason.toLowerCase().includes(reason))) {
				risk_level += 6;
				bad.bp_scammer_banned = true;
			}
		}

		if (ref_value) {
			if (ref_value < 60) {
				risk_level++;
				bad.ref_value = ref_value;
			} else if (ref_value > 500) {
				if (ref_value > 100000) {
					risk_level -= 6; // $3000+
				} else if (ref_value > 50000) {
					risk_level -= 4; // $1500+
				} else if (ref_value > 3000) {
					risk_level -= 2; // $100+
				} else risk_level--; // $15+
				good.ref_value = ref_value;
			}
		}

		if (pos_trust) {
			risk_level -= Math.min(4, pos_trust * 2);
			good.pos_trust = pos_trust;
		}
		if (neg_trust) {
			risk_level += Math.min(4, neg_trust * 2);
			bad.neg_trust = neg_trust;
		}
	}

	// unusual achievement counts
	if (achievement_count != undefined && achievement_count != -1) {
		const tf2_playtime = playtimes?.[1];
		if (achievement_count == 0) {
			risk_level += 4;
			bad.achievement_count = achievement_count;
		} else if (achievement_count == 520) {
			risk_level += 2;
			bad.achievement_count = achievement_count;
		} else if (tf2_playtime && achievement_count > tf2_playtime) {
			// has more achievements than playtime in TF2, likely cheated
			risk_level += 2;
			bad.achievement_playtime_ratio = Math.round((achievement_count / tf2_playtime) * 10) / 10;
		}
	}

	// normal looking steam profile
	if (steam_info != undefined) {
		const [profile_public, profile_created_timestamp, avatar_set] = steam_info;
		if (!profile_public) {
			risk_level += 2;
			bad.profile_public = false;
		}
		if (!avatar_set) {
			risk_level += 3;
			bad.avatar_set = false;
		}
		const profile_created_days_ago = (Date.now() - profile_created_timestamp) / 1000 / 60 / 60 / 24;
		if (profile_created_days_ago < 30) {
			if (profile_created_days_ago < 7) risk_level += 5;
			else if (profile_created_days_ago < 15) risk_level += 3;
			else risk_level += 2;
			bad.profile_created_ago = profile_created_days_ago;
		}
	}

	// normal looking friends list
	if (friend_number != undefined && friend_number != -1) {
		if (friend_number <= 2) {
			risk_level += 2;
			bad.friend_number = friend_number;
		}
	}

	Logs.log("system", "risk_level", steam_id + ": " + risk_level, ELogLevel.INFO);
	Logs.log("system", "risk_check_details", steam_id + ": " + JSON.stringify({ good, bad }, undefined, 4), ELogLevel.VERBOSE);

	const rating: RiskRating = {
		value: risk_level,
		last_check: Date.now()
	};
	rating.good = good;
	rating.bad = bad;

	return [rating, bans];

	function getSusNames(names: string[]) {
		let sus: string[] = [];
		for (let name of names) {
			if (sus_name_parts.find(n => name.includes(n))) sus.push(name);
		}
		return sus;
	}
}

type SteamAliasesResponse = {
	newname: string;
	timechanged: number;
}[];
/**
 * Gets the aliases (current user name + past user names) used by a user
 * @param steam_id
 * @returns A list of aliases used by the user
 */
async function getAliases(steam_id: string): Promise<string[] | undefined> {
	try {
		const result = await fetch(`https://steamcommunity.com/profiles/${steam_id}/ajaxaliases`);
		if (!result.ok) return;

		const data: SteamAliasesResponse = await result.json();
		return data.map(a => a.newname);
	} catch (err) {
		Logs.log("system", "steam_alias_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

async function getSteamLevel(steam_id: string): Promise<number | undefined> {
	try {
		const result = await fetch(`https://api.steampowered.com/IPlayerService/GetSteamLevel/v1/?key=${process.env.STEAM_API_KEY}&steamid=${steam_id}`);
		if (!result.ok) return;

		const data = await result.json();
		return data.response.player_level;
	} catch (err) {
		Logs.log("system", "steam_level_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

interface SteamGamesResponse {
	response: {
		game_count: number;
		games?: {
			appid: number;
			playtime_forever: number;
		}[];
	};
}
/**
 * Gets the playtime of a user in TF2 and total playtime in hours
 * @param steam_id
 * @returns [TF2 playtime, total playtime] or undefined if an error occurred
 */
async function getPlaytime(steam_id: string): Promise<[boolean, number | undefined, number] | undefined> {
	try {
		const result = await fetch(
			`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${process.env.STEAM_API_KEY}&steamid=${steam_id}&include_played_free_games=true`
		);
		if (!result.ok) return undefined;

		const games: SteamGamesResponse = await result.json();
		if (!games.response.games) return [false, 0, 0];

		const tf2_playtime_minutes = games.response.games.find((g: { appid: number }) => g.appid == 440)?.playtime_forever;
		const total_playtime_minutes = games.response.games.reduce((acc: number, g) => acc + g.playtime_forever, 0) || 0;

		return [true, tf2_playtime_minutes ? tf2_playtime_minutes / 60 : undefined, total_playtime_minutes / 60];
	} catch (err) {
		Logs.log("system", "steam_playtime_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

interface BPUserInfoResponse {
	users: {
		[key: string]: {
			name: string;
			avatar: string;
			last_online?: number;
			donated?: number;
			premium?: number;
			integrations?: {
				automatic?: number;
			};
			voting: {
				reputation: number;
				votes: {
					positive: number;
					negative: number;
					accepted: number;
				};
			};
			bans?: {
				// "all features"
				[key: string]: {
					end: number; // -1 if permanent
					reason: string;
				};
			};
			inventory?: {
				[key: string]: {
					ranking?: number;
					value: number;
					updated: number;
				};
			};
			trust?: {
				positive?: number;
				negative?: number;
			};
		};
	};
}
/**
 * Gets various information about a user from backpack.tf
 * @param steam_id
 * @returns [is automatic, site ban reason, site ban expiry (milliseconds), inventory value (refined metal), positive trust, negative trust]
 */
async function getBPUserInfo(steam_id: string): Promise<[boolean, string | undefined, number | undefined, number | undefined, number, number] | undefined> {
	try {
		const result = await fetch(`https://backpack.tf/api/users/info/v1?steamids=${steam_id}&key=${process.env.BP_API_KEY}`);
		if (!result.ok) throw result.status;
		const data: BPUserInfoResponse = await result.json();
		const user = data.users[steam_id];

		const is_automatic = Boolean(user.integrations?.automatic);
		const site_ban = user.bans?.["all features"] ?? user.bans?.all;
		const site_ban_active = Boolean(site_ban && (site_ban.end === -1 || site_ban.end * 1000 > Date.now()));
		const site_ban_reason = site_ban_active ? site_ban!.reason : undefined;
		const site_ban_expires = site_ban_active && site_ban!.end !== -1 ? site_ban!.end * 1000 : undefined;
		const inv = user.inventory?.[440];

		return [is_automatic, site_ban_reason, site_ban_expires, inv?.value, user.trust?.positive || 0, user.trust?.negative || 0];
	} catch (err) {
		Logs.log("system", "bp_user_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

interface AchievementsResponse {
	playerstats: {
		achievements: {
			apiname: string;
			achieved: number;
			unlocktime: number;
		}[];
	};
}
/**
 * Gets the number of achievements a user has in TF2
 * @param steam_id
 * @returns The number of achievements the user has in TF2
 */
async function getAchievementCount(steam_id: string): Promise<number | undefined> {
	try {
		const result = await fetch(
			`https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${process.env.STEAM_API_KEY}&steamid=${steam_id}&appid=440`
		);
		if (!result.ok) {
			if (result.status == 403) return -1; // Achievements are private
			throw result.status;
		}

		const achievements: AchievementsResponse = await result.json();
		return achievements.playerstats.achievements.filter(a => a.achieved).length;
	} catch (err) {
		Logs.log("system", "steam_achievements_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

async function getSteamProfileInfo(steam_id: string): Promise<[boolean, number, boolean, SteamPlayerData] | undefined> {
	try {
		const info = await getProfileInfo(steam_id);
		if (!info) return undefined;

		const profile_public = info.communityvisibilitystate == 3;
		const avatar_set = info.avatar != "https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb.jpg";
		return [profile_public, info.timecreated * 1000, avatar_set, info];
	} catch (err) {
		Logs.log("system", "steam_profile_info_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

interface FriendsListResponse {
	friendslist: {
		friends: {
			steamid: string;
			relationship: string;
			friend_since: number;
		}[];
	};
}
/**
 * Gets the number of friends a user has
 * @param steam_id
 * @returns -1 friends list is private, number of friends otherwise
 */
async function getFriendNumber(steam_id: string): Promise<number | undefined> {
	try {
		const resp = await fetch(`https://api.steampowered.com/ISteamUser/GetFriendList/v1/?key=${process.env.STEAM_API_KEY}&steamid=${steam_id}`);
		if (!resp.ok) {
			if (resp.status == 401) return -1; // Friends list is private
			throw resp.status;
		}
		const list: FriendsListResponse = await resp.json();

		if (!list.friendslist) return -1;
		else return list.friendslist.friends.length;
	} catch (err) {
		Logs.log("system", "steam_friends_error", steam_id + ": " + err, ELogLevel.WARN);
	}
}

/**
 * Gets the steam profile info of a user
 * @param steam_id
 * @returns [if profile is public, created timestamp, avatar set]
 */
export async function getProfileInfo(steam_id: string): Promise<SteamPlayerData | undefined> {
	let attempt = 0;
	const max_attempts = 3;
	while (attempt < max_attempts) {
		try {
			const data = await getProfileInfoFetch(steam_id);
			if (data) return data;
		} catch (err) {
			const level = attempt == max_attempts - 1 ? ELogLevel.WARN : ELogLevel.VERBOSE;
			Logs.log("system", "steam_profile_error", `Failed to get profile info for ${steam_id}: ${err}`, level);
		}
		attempt++;
	}
}
async function getProfileInfoFetch(steam_id: string): Promise<SteamPlayerData | undefined> {
	const response = await fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steam_id}`, {
		next: {
			revalidate: 3600
		}
	});
	if (!response.ok) throw response.status;

	const data = await response.json();
	return data.response.players[0];
}

/**
 * Checks if two names match at least partially. Ignores missing middle names and such.
 */
export function namesMatch(name1: string, name2: string): boolean {
	if (!name1?.trim() || !name2?.trim()) return false;

	const split1 = name1.trim().toLowerCase().split(" ");
	const split2 = name2.trim().toLowerCase().split(" ");

	const min_matching_part_amount = Math.max(1, Math.min(split1.length, split2.length) * 0.75);
	return nameIncludes(name1, split2, min_matching_part_amount) || nameIncludes(name2, split1, min_matching_part_amount);
}
function nameIncludes(name: string, parts: string[], min_matching_part_amount: number): boolean {
	const matching_part_amount = parts.filter(part => name.toLowerCase().includes(part.toLowerCase())).length;
	return matching_part_amount >= min_matching_part_amount;
}
