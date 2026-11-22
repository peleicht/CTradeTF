"use client";

import { useEffect } from "react";
import { useBannerContext } from "./components/Providers";

export default function FailedLoginBanner({ show }: { show: boolean }) {
	const { banners, addBanner, removeBanner } = useBannerContext();

	useEffect(() => {
		if (show) {
			addBanner(banners, {
				title: process.env.NEXT_PUBLIC_LOGINS_DISABLED == "1" ? "Logins disabled" : "Login failed",
				style: "warning",
				type: "login_failed",
				body: process.env.NEXT_PUBLIC_LOGINS_DISABLED == "1" ? "Logins are temporarily disabled. Check back later!" : "Login failed. Please try again later."
			});
		} else {
			removeBanner(banners, "login_failed");
		}
	}, [show]);

	return undefined;
}
