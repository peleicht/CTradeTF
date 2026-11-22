"use client";

import { useUserContext } from "@/(root)/components/Providers/UserProvider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { checkRole } from "@/lib/client";
import ERoles from "@/types/enums/ERoles";
import { useEffect, useState } from "react";
import AllListings from "./AllListings";
import Dashboard from "./Dashboard";

export default function DashboardMain() {
	const { user } = useUserContext();
	const [is_client, setIsClient] = useState(false);
	const [tab, setTab] = useState("dashboard");

	useEffect(() => {
		checkRole(user, ERoles.SELLER);
		setIsClient(true);

		const hash = window.location.hash.slice(1);
		if (hash) setTab(hash);
	}, [user]);

	if (!is_client) return <div />;

	const href = window.location.href;

	return (
		<div className="mb-10">
			<Tabs
				value={tab}
				onValueChange={value => {
					setTab(value);
					if (value == "dashboard") window.history.replaceState(null, "", href.split("#")[0]);
					else window.history.replaceState(null, "", "#" + value);
				}}
			>
				<TabsList className="w-full">
					<TabsTrigger value="dashboard" className="flex-1">
						Dashboard
					</TabsTrigger>
					<TabsTrigger value="items" className="flex-1">
						Your Items
					</TabsTrigger>
				</TabsList>
				<TabsContent value="dashboard">
					<Dashboard />
				</TabsContent>
				<TabsContent value="items">
					<AllListings />
				</TabsContent>
			</Tabs>
		</div>
	);
}
