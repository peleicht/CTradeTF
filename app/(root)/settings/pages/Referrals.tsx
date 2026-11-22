"use client";

import TextInput from "@/(root)/components/TextInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { showNotification } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { ReferralInfo } from "@/types";
import { CopyIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { generateNewReferralCode } from "../actions";

export default function Referrals() {
	const [referral_data, setReferralData] = useState<ReferralInfo | null>(null);
	const [referral_url, setReferralUrl] = useState<string | null>(null);

	const [referral_code_loading, setReferralCodeLoading] = useState(false);
	const [referral_code_modal_open, setReferralCodeModalOpen] = useState(false);

	useEffect(() => {
		makeFetch<ReferralInfo>("/api/private/user/referral").then(data => {
			if (data) {
				setReferralData(data);
				setReferralUrl(`${domain()}?referred_by=${data.referral_code}`);
			}
		});
	}, []);

	return (
		<>
			<Card>
				<CardHeader>
					<CardTitle className="text-xl font-semibold">Referral Program</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="mb-3">
						Refer new users to CTrade to earn bonuses! When you refer a user, you will receive 1% of money spent during their first three months.
					</p>

					{referral_data && referral_data.referred_by && (
						<div className="mb-2 flex flex-col items-center">
							<span className="text-muted-foreground italic">You were referred by {referral_data.referred_by}!</span>
						</div>
					)}

					<p className="mt-6 font-semibold">Referral Link</p>
					<p>Let your Referral Link run free in the wild! Spread this to people who have never used CTrade before.</p>
					<p className="mt-0.5 mb-3 underline">
						You will only earn a commission if someone clicks your link before signing up (Has no effect if they already have an account).
					</p>

					<TextInput
						label="Your Referral Link"
						className="mt-2 w-full"
						value={referral_url || ""}
						readOnly
						endContent={
							<Button
								size="icon-sm"
								onClick={() => {
									navigator.clipboard.writeText(referral_url || "");
									showNotification("Referral link copied to clipboard!");
								}}
							>
								<CopyIcon />
							</Button>
						}
					/>

					<p className="mt-6 font-semibold">Referral Code</p>
					<p>You can also share your Referral Code with people who already signed up, but have not yet bought anything.</p>
					<p className="mt-0.5 mb-3">Ask them to enter your Referral Code during their first checkout.</p>

					<TextInput
						label="Your Referral Code"
						className="mt-2 w-full"
						value={referral_data?.referral_code || ""}
						readOnly
						endContent={
							<div className="flex items-center gap-2">
								<Tooltip>
									<TooltipTrigger asChild>
										<Button size="icon-sm" disabled={referral_code_loading} onClick={() => setReferralCodeModalOpen(true)}>
											{referral_code_loading ? <Spinner /> : <RotateCwIcon />}
										</Button>
									</TooltipTrigger>
									<TooltipContent>Generate new referral code</TooltipContent>
								</Tooltip>
								<Button
									size="icon-sm"
									onClick={() => {
										navigator.clipboard.writeText(referral_data?.referral_code || "");
										showNotification("Referral code copied to clipboard!");
									}}
								>
									<CopyIcon />
								</Button>
							</div>
						}
					/>

					{referral_data && referral_data.cents_earned > 0 && (
						<div className="mt-6">
							<p className="text-lg font-semibold">Referral Stats</p>
							<p className="mt-2">
								Total earned from referrals: <span className="font-bold">{formatCentsToDollar(referral_data.cents_earned)}</span>
							</p>
							<p>
								Total users referred: <span className="font-bold">{referral_data.user_count}</span>
							</p>
						</div>
					)}
				</CardContent>
			</Card>

			<Dialog open={referral_code_modal_open} onOpenChange={setReferralCodeModalOpen}>
				<DialogContent showCloseButton={false}>
					<DialogHeader className="text-center">
						<DialogTitle>Generate new Referral Code</DialogTitle>
						<DialogDescription asChild>
							<div className="mt-1 flex flex-col gap-2">
								<p>This will invalidate your current referral code!</p>
								<p>Recommended only after you changed your username.</p>
							</div>
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-row justify-end gap-2">
						<Button variant="destructive" onClick={() => setReferralCodeModalOpen(false)}>
							Cancel
						</Button>
						<Button
							disabled={referral_code_loading}
							onClick={() => {
								setReferralCodeModalOpen(false);
								generateReferralCode();
							}}
						>
							{referral_code_loading ? <Spinner data-icon="inline-start" /> : undefined}
							Continue
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</>
	);

	async function generateReferralCode() {
		try {
			setReferralCodeLoading(true);
			const code = await generateNewReferralCode();
			if (!code) return;

			setReferralCodeLoading(false);
			setReferralData(prev => (prev ? { ...prev, referral_code: code } : null));
			setReferralUrl(`${domain()}?referred_by=${code}`);

			showNotification("Your new referral code is " + code);
		} catch (err) {
			showNotification("Failed to generate referral code, please try again later.");

			setReferralCodeLoading(false);
		}
	}
}
