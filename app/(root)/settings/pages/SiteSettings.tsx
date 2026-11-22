"use client";

import { useBannerContext, useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import TextLink from "@/(root)/components/TextLink";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { logout, showNotification, showNotificationError } from "@/lib/client";
import { hasRole } from "@/lib/shared/user";
import { validateTradeURL } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { useEffect, useMemo, useState } from "react";
import { changeSellerNameVisibility, kickSessions, sellerNameHidden, updateTradeURL } from "../actions";

export default function SiteSettings() {
	const { user, setUser, removeUser } = useUserContext();
	const { banners, makeUserBanners, clearBanners } = useBannerContext();

	return (
		<Card>
			<CardContent className="flex flex-col gap-6">
				<TradeURL />
				{hasRole(user, ERoles.SELLER) && showSellerName()}
				<KickSessions />
			</CardContent>
		</Card>
	);

	function TradeURL() {
		const [current_trade_url, setCurrentTradeURL] = useState<string | undefined>(user?.trade_url);
		const [new_trade_url, setNewTradeURL] = useState<string>(user?.trade_url || "");

		const isInvalid = useMemo(() => {
			if (!user) return false;
			return !validateTradeURL(new_trade_url, user.steam_id);
		}, [new_trade_url, user]);

		return (
			<div>
				<p className="text-xl font-semibold">Trade URL</p>
				<p className="mt-2 mb-3">Your Trade URL is used to send you your items after you buy or withdraw something.</p>
				<p className="mb-2">
					You can find your Trade URL on your{" "}
					<TextLink href="https://steamcommunity.com/id/me/tradeoffers/privacy#trade_offer_access_url" target="_blank">
						Steam Trade URL page
					</TextLink>
					.
				</p>

				<div className="flex flex-row items-end gap-2">
					<TextInput
						label="Your Trade URL"
						placeholder="https://steamcommunity.com/tradeoffer/new/?partner=xxx&token=xxx"
						className="mt-3 w-full"
						isClearable
						value={new_trade_url}
						isInvalid={isInvalid}
						errorMessage={isInvalid ? "Invalid Trade URL" : undefined}
						onValueChange={setNewTradeURL}
						onClear={() => {
							setNewTradeURL("");
						}}
					/>
					<div className="mt-3 flex flex-row justify-end">
						<Button disabled={current_trade_url == new_trade_url || isInvalid} onClick={changeTradeURL}>
							Save
						</Button>
					</div>
				</div>
			</div>
		);

		async function changeTradeURL() {
			if (current_trade_url == new_trade_url || !validateTradeURL(new_trade_url, user!.steam_id)) return;

			try {
				await updateTradeURL(new_trade_url);
			} catch (err) {
				showNotification("Failed to update TradeURL. Please Try again later.");
				return;
			}

			showNotification("Trade URL updated");

			setCurrentTradeURL(new_trade_url);

			const new_user = { ...user!, trade_url: new_trade_url };
			setUser(new_user);
			makeUserBanners(banners, new_user);
		}
	}

	function showSellerName() {
		const [hidden, setHidden] = useState(false);
		const [loading, setLoading] = useState(true);
		useEffect(() => {
			sellerNameHidden().then(hidden => {
				if (hidden === undefined) {
					showNotificationError("Failed to load Seller name visibility. Please try again later.");
					return;
				}
				setHidden(hidden);
				setLoading(false);
			});
		}, []);

		return (
			<div className="flex flex-col gap-2">
				<p className="text-xl font-semibold">Hide Seller Name</p>
				<p>Prevent users from seeing your name next to the items you sell. Enabling this will reduce visibility of your items.</p>

				{loading ? (
					<Spinner className="mr-auto" size="sm" />
				) : (
					<div className="flex items-center gap-2">
						<Switch id="hide-seller-name" checked={hidden} onCheckedChange={checked => changeVisibility(checked === true)} />
						<Label htmlFor="hide-seller-name">{hidden ? "Show" : "Hide"} seller name</Label>
					</div>
				)}
			</div>
		);

		async function changeVisibility(hidden: boolean) {
			setHidden(hidden);

			try {
				await changeSellerNameVisibility(hidden);
				const notification = hidden ? "Seller name is now hidden" : "Seller name is now visible";
				showNotification(notification);
			} catch (err) {
				showNotificationError("Failed to change seller name visibility. Please try again later.");
				setHidden(!hidden);
			}
		}
	}

	function KickSessions() {
		return (
			<div className="flex flex-col gap-2">
				<p className="text-xl font-semibold">Kick Sessions</p>
				<p>Did someone else gain access to your account? You can kick all active sessions by clicking the button below.</p>
				<p>This will log you out of all devices, including this one.</p>

				<Button variant="destructive" className="w-fit" onClick={kickSession}>
					Kick all active Sessions
				</Button>
			</div>
		);

		async function kickSession() {
			try {
				await kickSessions();
				logout(removeUser, clearBanners);
			} catch (err) {
				console.error(err);
				showNotificationError("An error occured.");
			}
		}
	}
}
