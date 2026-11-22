"use client";

import { registerSeller } from "./actions";
import { useEffect, useMemo, useState } from "react";
import { validateEmail } from "@/types";
import { showNotificationError } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useUserContext } from "../components/Providers";
import { hasRole } from "@/lib/shared/user";
import ERoles from "@/types/enums/ERoles";
import TextLink from "../components/TextLink";
import TextInput from "../components/TextInput";
import { isRedirectError } from "next/dist/client/components/redirect-error";

export default function Registration() {
	const { user, setUser } = useUserContext();

	const [email, setEmail] = useState("");
	const [agree_to_terms, setAgreeToTerms] = useState(false);
	const [agree_to_privacy, setAgreeToPrivacy] = useState(false);

	const [is_loading, setIsLoading] = useState(false);
	const [register_failed, setRegisterFailed] = useState(false);

	const [email_valid, setEmailValid] = useState(true);
	useMemo(() => {
		if (!email) setEmailValid(true);
		else setEmailValid(validateEmail(email));
	}, [email]);

	useEffect(() => {
		if (user?.emails.length) setEmail(user.emails[0]);
	}, [user]);

	return (
		<div className="mx-auto flex w-full flex-col gap-4">
			<TextInput
				label="Email"
				type="email"
				className="w-full max-w-full"
				autoComplete="email"
				placeholder="You@example.com"
				isInvalid={!email_valid}
				value={email}
				onValueChange={setEmail}
			/>
			<div className="flex items-start gap-2">
				<Checkbox id="agree-terms" checked={agree_to_terms} onCheckedChange={checked => setAgreeToTerms(checked === true)} />
				<Label htmlFor="agree-terms" className="leading-snug font-normal">
					I have read and agree to the
					<TextLink href="/terms" target="_blank">
						Terms and Conditions
					</TextLink>
				</Label>
			</div>
			<div className="flex items-start gap-2">
				<Checkbox id="agree-privacy" checked={agree_to_privacy} onCheckedChange={checked => setAgreeToPrivacy(checked === true)} />
				<Label htmlFor="agree-privacy" className="leading-snug font-normal">
					I have read and agree to the
					<TextLink href="/privacy" target="_blank">
						Privacy Policy
					</TextLink>
				</Label>
			</div>
			<Button size="lg" className="mt-1 w-full" disabled={!email || !email_valid || !agree_to_terms || !agree_to_privacy || is_loading} onClick={register}>
				{is_loading ? <Spinner data-icon="inline-start" /> : undefined}
				Sign up as a seller
			</Button>
			{register_failed && <p className="text-destructive text-center text-sm">Failed to register. Please check your inputs and try again.</p>}
		</div>
	);

	async function register() {
		setIsLoading(true);

		if (user?.emails.includes(email)) {
			setUser({ ...user, emails: [...user.emails, email] });
			if (!hasRole(user, ERoles.SELLER)) setUser({ ...user, roles: [...user.roles, ERoles.SELLER] });
		}

		try {
			const success = await registerSeller(email, agree_to_terms, agree_to_privacy);
			if (success == register_failed) setRegisterFailed(!success);
			if (!success) setIsLoading(false);
		} catch (err) {
			if (isRedirectError(err)) throw err;
			showNotificationError("An error occured.");
			setIsLoading(false);
		}
	}
}
