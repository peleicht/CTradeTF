import { PersonalUserInfo, UserInfo } from "@/types";
import EBans, { ALL_INCLUDED_BANS } from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";

/**
 * Checks if the user has any of the specified roles
 */
export function hasRole(user: PersonalUserInfo | UserInfo | undefined, ...roles: ERoles[]) {
	if (!user) return false;

	if (user.roles?.includes(ERoles.ADMIN)) return true;
	if (process.env.WHITELIST_ENABLED == "1" && (!("is_whitelisted" in user) || !user.is_whitelisted)) return false;

	return roles.some(role => user.roles?.includes(role));
}
export function hasBan(user: PersonalUserInfo | UserInfo | undefined, ...bans: EBans[]) {
	if (!user) return false;
	if (bans.some(ban => user.bans?.includes(ban))) return true;
	if (user.bans?.includes(EBans.ALL) && bans.some(ban => ALL_INCLUDED_BANS.includes(ban))) return true;
}

export function checkPermissions(user?: PersonalUserInfo | UserInfo, roles: ERoles[] = [], bans: EBans[] = []) {
	if (!user) return false;
	if (bans.length > 0 && hasBan(user, ...bans)) return false;
	if (roles.length > 0 && !hasRole(user, ...roles)) return false;

	return true;
}
