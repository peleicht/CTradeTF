"use client";

import { useUserContext } from "@/(root)/components/Providers";
import { showNotification } from "@/lib/client";
import { hasRole } from "@/lib/shared/user";
import ERoles from "@/types/enums/ERoles";
import { useEffect } from "react";

export default function UpdateSellerEmail({ email }: { email: string }) {
	const { user, setUser } = useUserContext();
	if (!user) return <div />;

	useEffect(() => {
		if (!user.emails.includes(email)) setUser({ ...user, emails: [...user.emails, email] });
		if (!hasRole(user, ERoles.SELLER)) setUser({ ...user, roles: [...user.roles, ERoles.SELLER] });

		showNotification("You have been registered as a seller!");
	}, []);

	return <div />;
}
