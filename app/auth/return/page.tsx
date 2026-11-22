"use client";

import { useUserContext } from "@/(root)/components/Providers";
import { deleteOTUJWT } from "@/lib/client/actions";
import { PersonalUserInfo } from "@/types";
import { useRouter } from "next/navigation";
import { useEffect, use } from "react";

export const dynamic = "force-dynamic";

type QueryParams = {
	redirectTo?: string;
};

export default function AuthReturn(props: { searchParams: Promise<QueryParams> }) {
	const searchParams = use(props.searchParams);
	const { setUser } = useUserContext();
	const router = useRouter();

	useEffect(() => {
		const redirectTo = searchParams.redirectTo || "/";
		const jwt = getCookie("otu-jwt");

		if (jwt) {
			const payload = Buffer.from(jwt.split(".")[1], "base64").toString("utf-8");
			const user = JSON.parse(payload) as PersonalUserInfo;
			setUser(user);

			deleteOTUJWT();
		}

		router.push(redirectTo);
	}, []);

	return <div />;
}

function getCookie(name: string) {
	var re = new RegExp(name + "=([^;]+)");
	var value = re.exec(document.cookie);
	return value != null ? unescape(value[1]) : null;
}
