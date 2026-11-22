import { isRedirectError } from "next/dist/client/components/redirect-error";
import { logout, redirectClientToLogin } from ".";
import { domain } from "../shared/util";

export async function makeFetch<T>(url: string, options?: RequestInit | undefined) {
	try {
		const info = await fetch(domain() + url, options);
		if (!info.ok) {
			if (info.status == 401) {
				if (localStorage.getItem("user")) await logout();
				else redirectClientToLogin();
			} else if (info.status == 403) window.location.href = "/";
			throw info.statusText;
		}

		return (await info.json()) as T;
	} catch (err) {
		if (isRedirectError(err)) throw err;
		if (err instanceof DOMException && err.name === "AbortError") return;
		console.error(err);
	}
}
