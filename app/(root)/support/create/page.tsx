"use client";

import { useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import TextLink from "@/(root)/components/TextLink";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { showNotificationError } from "@/lib/client";
import { hasRole } from "@/lib/shared/user";
import ERoles from "@/types/enums/ERoles";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { createNewTicket } from "./actions";

const title_options = [
	{
		title: "I cannot withdraw my items",
		faq: <TextLink href="/faq#withdraw_fail" target="_blank" children="I am trying to withdraw my items, but it is not working." />
	},
	{ title: "My order is under review", faq: <TextLink href="/faq#review" target="_blank" children="My order is under review." /> },
	{ title: "Payment issue" },
	{ title: "Ban appeal" },
	{ title: "Report a bug" },
	{ title: "Suggest a feature" },
	{ title: "Delete my account" },
	{ title: "Other" }
];

export default function NewTicket() {
	return (
		<Suspense fallback={<Spinner className="mx-4" />}>
			<NewTicketForm />
		</Suspense>
	);
}

function NewTicketForm() {
	const { user } = useUserContext();
	const searchParams = useSearchParams();

	const [title_i, setTitle] = useState<number | undefined>(undefined);
	const [message, setMessage] = useState("");
	const [message_steam_id, setMessageSteamID] = useState("");
	const [show_message_steam_id, setShowMessageSteamID] = useState(false);

	const router = useRouter();
	const [is_loading, setIsLoading] = useState(false);

	useEffect(() => {
		if (hasRole(user, ERoles.MODERATOR)) setShowMessageSteamID(true);
	}, [user]);
	useEffect(() => {
		setMessageSteamID(searchParams.get("steam_id") || "");
	}, [searchParams]);

	return (
		<Card className="mx-4">
			<CardHeader>
				<CardTitle className="text-3xl">New Ticket</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="mt-2 flex flex-col gap-6">
					{show_message_steam_id && (
						<TextInput
							label="SteamID to Message (Empty for support message)"
							placeholder="7656119XXXXXXXXXX"
							value={message_steam_id}
							onValueChange={setMessageSteamID}
						/>
					)}

					<div className="flex flex-col gap-1">
						<Label>Title</Label>
						<Select
							value={title_i !== undefined ? String(title_i) : ""}
							onValueChange={value => setTitle(value === "" ? undefined : Number(value))}
							disabled={is_loading}
						>
							<SelectTrigger className="w-full">
								<SelectValue placeholder="Select your issue" />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									{title_options.map((title, i) => (
										<SelectItem key={i} value={String(i)}>
											{title.title}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>

						{title_i !== undefined && title_options[title_i].faq && (
							<p className="text-muted-foreground mt-1">The FAQ has possible solutions for this issue: {title_options[title_i].faq}</p>
						)}
					</div>

					<div className="flex flex-col gap-1">
						<Label className="text-muted-foreground">Message</Label>
						<Textarea
							placeholder="Describe your issue with as much detail as possible."
							className="min-h-64"
							value={message}
							onChange={e => setMessage(e.target.value)}
							disabled={is_loading}
						/>
					</div>

					<Button className="w-full" disabled={title_i === undefined || !message || is_loading} onClick={submitTicket}>
						{is_loading ? <Spinner data-icon="inline-start" /> : undefined}
						Create Ticket
					</Button>
				</div>
			</CardContent>
		</Card>
	);

	async function submitTicket() {
		if (title_i === undefined) return;

		setIsLoading(true);

		try {
			const title = title_options[title_i];
			const new_ticket_id = await createNewTicket(title.title, message, message_steam_id || undefined);

			if (new_ticket_id) router.push(`/support/view/${new_ticket_id}`);
		} catch (e) {
			if (typeof e == "string") showNotificationError(e);
			else showNotificationError("An error occurred while creating the ticket.");
		} finally {
			setIsLoading(false);
		}
	}
}
