import { redirect } from "next/navigation";
import { getSteamAuthenticationURL } from "@/lib/server/auth/steam_auth";
import { NextRequest } from "next/server";

/**
 * Redirects to Steam authentication.
 */
export async function GET(request: NextRequest) {
	const redirectTo = request.nextUrl.searchParams.get("redirectTo");

	const authenticationURL = await getSteamAuthenticationURL(redirectTo);

	redirect(authenticationURL);
}
