"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isMobile } from "@/lib/client";
import { useEffect, useState } from "react";
import APISettings from "./pages/APISettings";
import PersonalInfo from "./pages/PersonalData";
import Referrals from "./pages/Referrals";
import SiteSettings from "./pages/SiteSettings";

export default function SettingsTabs() {
	const [is_client, setIsClient] = useState(false);
	const [vertical_tabs, setVerticalTabs] = useState(true);
	const [tab, setTab] = useState("site-settings");

	useEffect(() => {
		setIsClient(true);
		setVerticalTabs(!isMobile());

		const hash = window.location.hash.slice(1);
		if (hash) setTab(hash);
	}, []);

	if (!is_client) return null;

	return (
		<Tabs
			value={tab}
			orientation={vertical_tabs ? "vertical" : "horizontal"}
			onValueChange={value => {
				setTab(value);
				window.history.replaceState(null, "", "#" + value);
			}}
		>
			<TabsList className="bg-card flex-wrap">
				<TabsTrigger value="site-settings" className="md:min-w-48">
					Site Settings
				</TabsTrigger>
				<TabsTrigger value="personal-data" className="md:min-w-48">
					Personal Data
				</TabsTrigger>
				<TabsTrigger value="referral" className="md:min-w-48">
					Referrals
				</TabsTrigger>
				<TabsTrigger value="api" className="md:min-w-48">
					API
				</TabsTrigger>
			</TabsList>
			<TabsContent value="site-settings" className="w-full">
				<SiteSettings />
			</TabsContent>
			<TabsContent value="personal-data" className="w-full">
				<PersonalInfo />
			</TabsContent>
			<TabsContent value="referral" className="w-full">
				<Referrals />
			</TabsContent>
			<TabsContent value="api" className="w-full">
				<APISettings />
			</TabsContent>
		</Tabs>
	);
}
