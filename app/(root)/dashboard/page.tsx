import { Metadata } from "next";
import Tabs from "./Tabs";
import { validateJWTSC } from "@/lib/server/auth";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { redirectServerToLogin } from "@/lib/client";
import ERoles from "@/types/enums/ERoles";
import { checkPermissions } from "@/lib/shared/user";

export const metadata: Metadata = {
	title: "Dashboard",
	description: "Manage your CTrade Shop."
};

export default async function Dashboard() {
	const user = await validateJWTSC();
	if (!user) {
		if ((await cookies()).has("jwt")) redirectServerToLogin("/dashboard");
		redirect("/");
	}
	if (!checkPermissions(user, [ERoles.SELLER])) redirect("/sell");

	return <Tabs />;
}
