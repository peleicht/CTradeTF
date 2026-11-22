import { domain } from "@/lib/shared/util";
import SteamSignin from "steam-signin";

const SignIn = new SteamSignin(domain());
if (process.env.NODE_ENV === "development") {
	// @ts-ignore localhost port does not get parsed correctly
	SignIn._realm = domain().toLowerCase();
}

export async function getSteamAuthenticationURL(redirectTo: string | null = "/"): Promise<string> {
	const redirect_segment = redirectTo ? `?redirectTo=${redirectTo}` : "";

	return SignIn.getUrl(`${domain()}/api/private/user/auth/callback${redirect_segment}`);
}

export async function getSteamUserIdentifier(url: string): Promise<string> {
	if (process.env.NODE_ENV === "development" && domain().includes("localhost:")) {
		const parsed_url = new URL(url);
		const claimed_id = parsed_url.searchParams.get("openid.claimed_id");
		const steam_id = claimed_id?.split("/").pop();
		if (steam_id) return steam_id;
	}

	return (await SignIn.verifyLogin(url)).getSteamID64();
}

export function getClaimedSteamID(url: string): string | undefined {
	const parsed_url = new URL(url);
	const id_url = parsed_url.searchParams.get("openid.claimed_id");
	if (!id_url) return undefined;

	return id_url.split("/").pop() || id_url;
}
