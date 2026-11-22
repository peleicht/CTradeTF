import { redirectServerToLogin } from "@/lib/client";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { Metadata } from "next";
import SettingsTabs from "./SettingsTabs";

export const metadata: Metadata = {
	title: "Settings"
};

export default async function Settings() {
	if (!(await validateJWTUserlessSC())) redirectServerToLogin("/settings");

	return (
		<div className="mt-4 mb-8">
			<p className="mb-3 text-2xl font-bold">Settings</p>

			<SettingsTabs />
		</div>
	);
}
