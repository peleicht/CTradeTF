import { PersonalUserInfo } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { redirect } from "next/navigation";
import { deleteJWT } from "./actions";

export function isClient() {
	return typeof window !== "undefined";
}
export function isMobile(xs = false) {
	if (!isClient()) return false;
	if (xs) return window.innerWidth < 576;
	return window.innerWidth < 768;
}

export function checkLoggedIn(user?: PersonalUserInfo): never | void {
	if (!isClient()) return;

	if (!user) redirectClientToLogin();
}
export function checkRole(user: PersonalUserInfo | undefined, ...roles: ERoles[]): never | void {
	if (!isClient()) return;

	if (!user || !roles.some(role => user.roles.includes(role))) {
		redirect("/");
	}
}

export function redirectServerToLogin(pathname: string, searchParams?: { [key: string]: string }) {
	const params = searchParams ? new URLSearchParams(searchParams).toString() : "";
	const path = pathname + (params ? "?" + new URLSearchParams(searchParams).toString() : "");
	const redirect_segment = path != "/" ? `?redirectTo=${encodeURIComponent(path)}` : "";
	return redirect(`/api/private/user/auth${redirect_segment}`);
}

/**
 * Redirects to the login page, with a redirect back to the current page. Provide router for better client-side routing.
 */
export function redirectClientToLogin(router?: AppRouterInstance) {
	const current_url = window.location.pathname + window.location.search;
	const redirect_segment = current_url && window.location.pathname != "/" ? `?redirectTo=${encodeURIComponent(current_url)}` : "";
	const url = `/api/private/user/auth${redirect_segment}`;
	if (router) router.push(url);
	window.location.href = url;
}

export async function logout(removeUser?: () => void, clearBanners?: () => void) {
	if (removeUser) removeUser();
	else localStorage.removeItem("user");
	if (clearBanners) clearBanners();
	await deleteJWT();
	window.location.href = window.location.pathname + window.location.search;
}

export function formatDate(date: Date | number) {
	if (typeof date == "number" || typeof date == "string") date = new Date(date);
	return date.toLocaleDateString() + " " + date.toLocaleTimeString();
}
export function timestampToTimeDifference(timestamp: number) {
	const minutes_ago = (Date.now() - timestamp) / 1000 / 60;
	let time_ago;
	if (minutes_ago < 60) time_ago = Math.floor(minutes_ago) + " minutes ago";
	else if (minutes_ago < 60 * 24) time_ago = Math.floor(minutes_ago / 60) + " hours ago";
	else if (minutes_ago < 60 * 24 * 30) time_ago = Math.floor(minutes_ago / 60 / 24) + " days ago";
	else if (minutes_ago < 60 * 24 * 30 * 12) time_ago = Math.floor(minutes_ago / 60 / 24 / 30) + " months ago";
	else time_ago = Math.floor(minutes_ago / 60 / 24 / 30 / 12) + " years ago";

	return time_ago;
}

export function JSONToText(json: any) {
	// delete all null/undefined values
	json = JSON.parse(
		JSON.stringify(json, (key, value) => {
			if (value === null || value === undefined) return undefined;
			return value;
		})
	);

	// prettify
	let text = JSON.stringify(json, null, 2);
	text = text.replaceAll('"', "");
	text = text.substring(2, text.length - 2);

	return <pre>{text}</pre>;
}
