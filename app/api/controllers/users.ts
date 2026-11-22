import { validate } from "@/lib/server";
import User from "@/mongo/User";
import { string } from "valibot";

/**
 * Gets info about a user.
 * @returns UserInfo object
 */
export async function getUserInfo(steam_id: string, include_personal = false) {
	validate(string(), steam_id);

	const requestedUser = await User.getUserBySteamId(steam_id);
	if (requestedUser) {
		if (include_personal) return requestedUser.toPersonalUserInfo();
		else return requestedUser.toUserInfo();
	}
}
