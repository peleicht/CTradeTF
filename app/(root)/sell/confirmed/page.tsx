import { redirectServerToLogin } from "@/lib/client";
import { validateJWTSC } from "@/lib/server/auth";
import { hasBan, hasRole } from "@/lib/shared/user";
import Logs from "@/mongo/Logs";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { Button } from "@/components/ui/button";
import { redirect } from "next/navigation";
import UpdateSellerEmail from "./UpdateSellerEmail";
import ELogLevel from "@/types/enums/ELogLevel";
import sendNotification from "@/lib/server/notifications";
import Link from "next/link";
import { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = {
	title: "Seller Signup Successful",
	description: "Thank you for signing up to the Seller Program! Click below to get started."
};

export default async function ConfirmRegistration(props: { searchParams?: Promise<{ token?: string }> }) {
	const searchParams = await props.searchParams;
	const user = await validateJWTSC();
	if (!user) redirectServerToLogin("/sell/confirmed", searchParams);
	if (hasRole(user, ERoles.SELLER)) redirect("/dashboard");
	if (hasBan(user, EBans.SELLING)) redirect("/");

	const email = await confirmRegistration();
	if (!email)
		return (
			<Card className="mt-8 flex w-full flex-col text-center">
				<CardHeader className="text-brand dark:text-primary-400 text-2xl font-bold">Failed to confirm registration.</CardHeader>
				<CardContent>Failed to confirm registration.</CardContent>
			</Card>
		);

	return (
		<Card className="mt-8 flex w-full flex-col text-center">
			<CardHeader className="text-brand dark:text-primary-400 text-2xl font-bold">Signup Successful</CardHeader>
			<CardContent>
				<p>Thank you for signing up to the Seller Program! Click below to get started.</p>
				<Button asChild className="mt-4">
					<Link href="/dashboard">Go to Seller Dashboard</Link>
				</Button>

				<UpdateSellerEmail email={email} />
			</CardContent>
		</Card>
	);

	async function confirmRegistration() {
		try {
			if (!user) throw "User not found.";
			if (hasBan(user, EBans.SELLING)) throw "User is banned from selling.";

			const email = user.pending_email?.email;
			if (!email) {
				if (user.emails[0] && hasRole(user, ERoles.SELLER)) return user.emails[0];
				throw "No pending seller registration found.";
			}

			if (searchParams?.token != user.pending_email!.token) throw "Invalid token.";

			if (!user.emails.includes(email)) user.emails.push(email);
			if (!hasRole(user, ERoles.SELLER)) user.roles.push(ERoles.SELLER);
			user.pending_email = undefined;
			user.has_not_withdrawn_items = false;

			await user.save();

			Logs.log(user.steam_id, "seller_registration", "Seller registration completed");
			sendNotification({
				steam_id: user.steam_id,
				type: "seller_registration",
				message: "You have been registered as a seller!"
			});

			return email;
		} catch (err) {
			Logs.log("system", "failed_seller_registration", err, ELogLevel.WARN);
		}
	}
}
