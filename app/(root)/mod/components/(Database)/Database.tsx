"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Users from "./Users";
import Transactions from "./Transactions";
import Payouts from "./Payouts";

export default function Database() {
	return (
		<Tabs defaultValue="users" className="flex w-full flex-col">
			<TabsList className="w-full">
				<TabsTrigger value="users">Users</TabsTrigger>
				<TabsTrigger value="transactions">Transactions</TabsTrigger>
				<TabsTrigger value="payouts">Payouts</TabsTrigger>
			</TabsList>
			<TabsContent value="users">
				<Users />
			</TabsContent>
			<TabsContent value="transactions">
				<Transactions />
			</TabsContent>
			<TabsContent value="payouts">
				<Payouts />
			</TabsContent>
		</Tabs>
	);
}
