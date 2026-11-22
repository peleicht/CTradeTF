"use server";

import { cookies } from "next/headers";

export async function deleteJWT() {
	const c = await cookies();
	if (c.get("jwt")) {
		const domain = process.env.NODE_ENV == "production" ? ".ctrade.tf" : undefined; // TODO "." + process.env.NEXT_PUBLIC_DOMAIN
		c.delete({ name: "jwt", domain });
	}
}
export async function deleteOTUJWT() {
	const c = await cookies();
	if (c.get("otu-jwt")) {
		c.delete({ name: "otu-jwt" });
	}
}
