"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEffect, useState } from "react";
import Overview from "./components/Overview";
import Reviews from "./components/Reviews";
import Support from "./components/Support";
import Database from "./components/(Database)/Database";
import { ILog, IUser, ReviewSale, SupportTicketsResponse } from "@/types";
import "./styles.css";
import { isMobile } from "@/lib/client/util";

export default function ModeratorTabs({
	tickets,
	reviews,
	users,
	logs,
	logs_last_viewed
}: {
	tickets: SupportTicketsResponse;
	reviews: ReviewSale[];
	users: IUser[];
	logs: ILog[];
	logs_last_viewed: number;
}) {
	const [is_client, setIsClient] = useState(false);
	const [is_mobile, setIsMobile] = useState(false);
	const [tab, setTab] = useState("overview");

	useEffect(() => {
		setIsClient(true);
		const updateIsMobile = () => setIsMobile(isMobile(true));
		updateIsMobile();
		const hash = window.location.hash.slice(1);
		if (hash) setTab(hash);
		window.addEventListener("resize", updateIsMobile);
		return () => window.removeEventListener("resize", updateIsMobile);
	}, []);

	if (!is_client) return <div />;

	const href = window.location.href;

	return (
		<Tabs
			value={tab}
			onValueChange={value => {
				setTab(value);
				if (value == "overview") window.history.replaceState(null, "", href.split("#")[0]);
				else window.history.replaceState(null, "", "#" + value);
			}}
			orientation={is_mobile ? "vertical" : "horizontal"}
			className="flex-wrap"
		>
			<TabsList className="mb-3 w-full">
				<TabsTrigger value="overview" className="flex-1">
					Overview
				</TabsTrigger>
				<TabsTrigger value="support" className="flex-1">
					Support Tickets - {tickets.count}
				</TabsTrigger>
				<TabsTrigger value="review" className="flex-1">
					Reviews - {reviews.length}
				</TabsTrigger>
				<TabsTrigger value="database" className="flex-1">
					Database
				</TabsTrigger>
			</TabsList>
			<TabsContent value="overview" className="w-full">
				<Overview initial_users={users} initial_logs={logs} initial_logs_last_viewed={logs_last_viewed} />
			</TabsContent>
			<TabsContent value="support" className="w-full">
				<Support initial_tickets={tickets} />
			</TabsContent>
			<TabsContent value="review" className="w-full">
				<Reviews initial_reviews={reviews} />
			</TabsContent>
			<TabsContent value="database" className="w-full">
				<Database />
			</TabsContent>
		</Tabs>
	);
}
