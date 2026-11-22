"use client";

import { useBannerContext, useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { showNotification, showNotificationError } from "@/lib/client";
import { validateEmail } from "@/types";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { addEmail, confirmUpdateEmail, makeEmailPrimary, removeEmail } from "../actions";

/**
 * Email, Phone, Address?, etc.
 */
export default function PersonalInfo() {
	const { user, setUser } = useUserContext();
	const { banners, addBanner } = useBannerContext();

	const params = useSearchParams();
	const token = params.get("token");
	const [confirm_called, setConfirmCalled] = useState(false);
	if (token) confirmEmail(token);

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-xl font-semibold">Personal Info</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<div>
					<p>You can manage your email addresses here.</p>
					<p className="mt-1">Your primary email address is used to send you important notifications about your account.</p>
				</div>

				{user?.emails.map((email, i) => (
					<div key={i} className="flex flex-col gap-2">
						<Email email={email} is_primary={i == 0} />
					</div>
				))}

				<NewEmail />
			</CardContent>
		</Card>
	);

	function Email({ email, is_primary }: { email: string; is_primary?: boolean }) {
		const [primary_loading, setPrimaryLoading] = useState(false);
		const [remove_loading, setRemoveLoading] = useState(false);

		return (
			<div className="flex w-full flex-row flex-wrap items-center gap-x-3 gap-y-1">
				<p className="bg-primary/10 w-80 rounded-md px-3 py-2">{email}</p>
				{is_primary ? (
					<Badge variant="ghost" className="h-full">
						Primary
					</Badge>
				) : (
					<div className="flex flex-row gap-2">
						<Button disabled={primary_loading} onClick={() => makeEmailPrimaryLocal(email)}>
							{primary_loading ? <Spinner data-icon="inline-start" /> : undefined}
							Make Primary
						</Button>
						<Button variant="destructive" disabled={remove_loading} onClick={() => removeEmailLocal(email)}>
							{remove_loading ? <Spinner data-icon="inline-start" /> : undefined}
							Remove
						</Button>
					</div>
				)}
			</div>
		);

		async function removeEmailLocal(email: string) {
			setRemoveLoading(true);

			try {
				const err = await removeEmail(email);
				if (err) showNotificationError(err);
				else {
					setRemoveLoading(false);
					showNotification("Email removed successfully");

					if (!user) return;
					const new_user = { ...user, emails: user.emails.filter(e => e != email) };
					setUser(new_user);
				}
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}
		}
		async function makeEmailPrimaryLocal(email: string) {
			setPrimaryLoading(true);

			try {
				const err = await makeEmailPrimary(email);
				if (err) showNotificationError(err);
				else {
					setPrimaryLoading(false);
					showNotification("Email set as primary");

					if (!user) return;
					const new_user = { ...user, emails: user.emails.filter(e => e != email) };
					new_user.emails.unshift(email);
					setUser(new_user);
				}
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}
		}
	}

	function NewEmail() {
		const [new_email, setNewEmail] = useState<string>("");
		const [email_loading, setEmailLoading] = useState(false);
		const isInvalid = useMemo(() => {
			return !validateEmail(new_email);
		}, [new_email]);

		return (
			<div>
				<p className="text-muted-foreground">New Email</p>
				<div className="mt-1 flex flex-row gap-3">
					<TextInput
						placeholder="You@example.com"
						value={new_email}
						isInvalid={isInvalid}
						errorMessage={isInvalid ? "Invalid Email" : undefined}
						onValueChange={value => {
							setNewEmail(value);
						}}
						className="w-80"
					/>
					<Button disabled={user?.emails.includes(new_email) || !new_email || email_loading || isInvalid} onClick={() => addEmailLocal(new_email)}>
						{email_loading ? <Spinner data-icon="inline-start" /> : undefined}
						Save
					</Button>
				</div>
			</div>
		);

		async function addEmailLocal(email: string) {
			setEmailLoading(true);

			try {
				const err = await addEmail(email);
				if (err) showNotificationError(err);
				else {
					setEmailLoading(false);
					showNotification("Confirmation email sent");
					addBanner(banners, {
						style: "info",
						type: "confirm-email",
						title: "Confirm Email",
						body: (
							<p>
								We have sent a confirmation email to <strong>{email}</strong>. Please check your inbox and click the link to confirm your email.
							</p>
						)
					});
				}
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}
		}
	}

	async function confirmEmail(token: string) {
		if (confirm_called) return;
		setConfirmCalled(true);

		try {
			const updated_email = await confirmUpdateEmail(token);
			if (updated_email) {
				showNotification("Email updated successfully");

				window.history.replaceState(null, "", window.location.pathname + "#personal-data");

				if (!user) return;
				const new_user = { ...user, emails: [...user.emails, updated_email] };
				setUser(new_user);
			} else showNotificationError("Failed to update email");
		} catch (err) {
			console.error(err);
			showNotificationError("An error occured.");
		}
	}
}
