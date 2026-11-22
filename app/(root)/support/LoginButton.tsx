"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export default function LoginButton() {
	const [login_url, setLoginURL] = useState("");

	useEffect(() => {
		const currentURL = window.location.pathname + window.location.search;
		const redirect_segment = currentURL && window.location.pathname != "/" ? `?redirectTo=${encodeURIComponent(currentURL)}` : "";
		setLoginURL(`/api/private/user/auth${redirect_segment}`);
	}, []);

	return (
		<a href={login_url}>
			<Image src="/steam_login_button.png" width={180} height={35} alt="Steam Login" />
		</a>
	);
}
