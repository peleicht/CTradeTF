"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { trackVisit } from "./actions";

const TRACKING_PARAMS = ["origin", "referred_by", "cart"] as const;

function getCookieDomainAttribute() {
	if (process.env.NODE_ENV !== "production") return "";
	const domain = process.env.NEXT_PUBLIC_DOMAIN;
	return domain ? `; domain=.${domain}` : "";
}

function VisitTrackingInner() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const handled = useRef(false);

	useEffect(() => {
		if (handled.current) return;

		const origin = searchParams.get("origin") ?? undefined;
		const referred_by = searchParams.get("referred_by") ?? undefined;
		const cart = searchParams.get("cart");

		if (!origin && !referred_by && !cart) return;
		handled.current = true;

		if (referred_by) {
			const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
			document.cookie = `referred_by=${encodeURIComponent(referred_by)}; expires=${expires}; path=/${getCookieDomainAttribute()}; SameSite=Lax`;
		}

		if (origin || referred_by) void trackVisit({ origin, referred_by });

		const params = new URLSearchParams(searchParams.toString());
		for (const param of TRACKING_PARAMS) {
			params.delete(param);
		}

		const query = params.toString();
		const hash = typeof window !== "undefined" ? window.location.hash : "";
		router.replace((query ? `${pathname}?${query}` : pathname) + hash, { scroll: false });
	}, [pathname, router, searchParams]);

	return null;
}

export default function VisitTracking() {
	return (
		<Suspense fallback={null}>
			<VisitTrackingInner />
		</Suspense>
	);
}
