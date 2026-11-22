"use client";

import { showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { formatCentsToDollar } from "@/lib/shared/util";
import { PersonalUserInfo } from "@/types";
import { INVISIBLE_BANS } from "@/types/enums/EBans";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { ReactNode, createContext, useContext, useEffect, useState } from "react";
import { useUserContext } from ".";
import TextLink from "../TextLink";
import { checkTradeURL, withdrawAllItems } from "./actions";

const update_text = "You will not be able to receive purchased items until you resolve this issue.";

export interface IBanner {
	type: string;
	style: "info" | "warning" | "error";
	title: string;
	body: ReactNode;
}

export interface BannerContextProps {
	banners: IBanner[];
	addBanner: (banners: IBanner[], banner: IBanner) => void;
	removeBanner: (banners: IBanner[], type: string) => void;
	makeUserBanners: (banners: IBanner[], user?: PersonalUserInfo) => void;
	clearBanners: () => void;
}

const BannerContext = createContext<BannerContextProps>(undefined!);
export function BannerProvider({ children }: any) {
	const { user, setUser } = useUserContext();
	const router = useRouter();

	const initial_banners = checkUserBanners([], user);
	const [banners, setBanners] = useState<IBanner[]>(initial_banners);

	useEffect(() => {
		setBanners(checkUserBanners([], user));
	}, [user]);

	return (
		<BannerContext.Provider
			value={{
				banners,
				addBanner,
				removeBanner,
				makeUserBanners,
				clearBanners
			}}
		>
			{children}
		</BannerContext.Provider>
	);

	function addBanner(banners: IBanner[], banner: IBanner) {
		const new_banners = banners.filter(b => b.type !== banner.type); // order these right, also force update
		setBanners([...new_banners, banner]);
	}
	function removeBanner(banners: IBanner[], type: string) {
		setBanners(banners.filter(b => b.type !== type));
	}
	function makeUserBanners(banners: IBanner[], new_user?: PersonalUserInfo) {
		const new_banners = checkUserBanners(banners, new_user || user);
		setBanners(new_banners);
	}
	function clearBanners() {
		setBanners([]);
	}

	function checkUserBanners(banners: IBanner[], current_user?: PersonalUserInfo): IBanner[] {
		if (!current_user) return [];

		const new_banners: IBanner[] = [];
		if (!current_user.trade_url) {
			new_banners.push({
				type: "trade_url",
				style: "warning",
				title: "Trade URL not set",
				body: (
					<p>
						Please set your trade URL in the{" "}
						<TextLink href="/settings#site-settings" target="_blank">
							Settings
						</TextLink>{" "}
						page to be able to receive items.
					</p>
				)
			});
		}
		if (current_user.has_not_withdrawn_items) {
			new_banners.push({
				type: "not_withdrawn",
				style: "warning",
				title: "You have items to withdraw",
				body: (
					<div className="flex w-full flex-row items-center justify-between">
						<p>Some of the items you have bought have not been withdrawn. Withdraw them now by clicking on the buttom to the right.</p>
						<Button className="-mt-1 min-w-fit" size="sm" onClick={async () => {
								try {
									const error = await withdrawAllItems();
									if (error) showNotificationError(error);
									else {
										// remove withdraw banner
										setUser({ ...current_user, has_not_withdrawn_items: false });
										removeBanner(banners, "not_withdrawn");
									}
								} catch (err) {
									showNotificationError("An error occurred while withdrawing items. Please try again later.");
									console.error(err);
								}
							}}
						>
							Withdraw Items
						</Button>
					</div>
				)
			});
		}
		if (current_user.warnings?.length) {
			for (let warning of current_user.warnings) {
				new_banners.push(bannerFromWarning(warning, current_user));
			}
		}

		const kyc_banner = makeKYCBanner(current_user);
		if (kyc_banner) new_banners.push(kyc_banner);

		const filtered_bans = (current_user.bans ?? []).filter(ban => !INVISIBLE_BANS.includes(ban));
		if (filtered_bans.length > 0) {
			new_banners.push({
				type: "banned",
				style: "error",
				title: "You have been banned",
				body: (
					<p>
						You have been banned from accessing the following site features: {filtered_bans.join(", ").toLocaleUpperCase()}.
						{current_user.ban_reason && (
							<>
								<br />
								Reason: {current_user.ban_reason}
							</>
						)}
						{current_user.ban_expires && (
							<>
								<br />
								Expires: {new Date(current_user.ban_expires).toLocaleDateString()}
							</>
						)}
					</p>
				)
			});
		}

		return new_banners;
	}

	function bannerFromWarning(warning: string, current_user: PersonalUserInfo): IBanner {
		let body: ReactNode;
		switch (warning) {
			case "Invalid trade URL":
				body = (
					<span>
						The trade url you entered seems to be invalid. Please set your correct trade URL in the{" "}
						<TextLink href="/settings#site-settings" target="_blank">
							Settings page
						</TextLink>
						.
					</span>
				);
				break;
			case "Private inventory":
				body = (
					<span>
						Your inventory is private. Please make it public in the{" "}
						<TextLink href="https://steamcommunity.com/id/Brom127/edit/settings" target="_blank">
							Steam profile settings
						</TextLink>
						.
					</span>
				);
				break;
			case "Trade banned":
				body = "You are trade banned. Please resolve this with Steam support.";
				break;
			default:
				body = (
					<span>
						You are currently unable to trade. You may find more information on this page:{" "}
						<TextLink href="https://help.steampowered.com/en/wizard/HelpWhyCantITrade" target="_blank" />
					</span>
				);
				break;
		}

		return {
			type: "trade_url_warning",
			style: "warning",
			title: "You cannot trade!",
			body: (
				<div className="flex w-full flex-row items-center justify-between">
					<div>
						{body}
						<br />
						{update_text}
					</div>
					<Button
						className="min-w-fit"
						size="sm"
						onClick={async () => {
							try {
								const error = await checkTradeURL();
								if (error) showNotificationError(error);
								else {
									// remove withdraw banner
									removeBanner(banners, "trade_url_warning");
									if (current_user) setUser({ ...current_user, warnings: [] });
								}
							} catch (err) {
								showNotificationError("An error occurred. Please try again later.");
								console.error(err);
							}
						}}
					>
						Issue resolved
					</Button>
				</div>
			)
		};
	}

	function makeKYCBanner(current_user: PersonalUserInfo): IBanner | undefined {
		if (!["required", "pending", "failed"].includes(current_user.kyc?.status || "")) return undefined;

		return {
			type: `kyc_required`,
			style: "warning",
			title: "Verification Required",
			body: (
				<div className="flex w-full flex-col gap-2">
					<p>
						Your order {current_user.kyc!.order_cents ? `over ${formatCentsToDollar(current_user.kyc!.order_cents)}` : ""} requires verification to proceed.
						This is a security measure to prevent fraud.
					</p>
					<p>If you do not want to verify your identity, you can cancel the order to receive a full refund.</p>
					<div className="flex w-full flex-row gap-2">
						<Button className="flex-1" size="sm" onClick={async () => {
								try {
									const response: any = await makeFetch(`/api/private/user/kyc/start`, {
										method: "POST"
									});

									router.push(response.redirect_url);
								} catch (error) {
									showNotificationError("Failed to start verification");
									console.error(error);
								}
							}}
						>
							Verify Identity
						</Button>
						<Button className="flex-1" variant="destructive" size="sm" onClick={async () => {
								try {
									await makeFetch(`/api/private/user/kyc/cancel`, {
										method: "POST"
									});

									setUser({ ...current_user, kyc: undefined });
								} catch (error) {
									showNotificationError("Failed to cancel order");
									console.error(error);
								}
							}}
						>
							Cancel Order
						</Button>
					</div>
				</div>
			)
		};
	}
}

export function useBannerContext(): BannerContextProps {
	const context = useContext(BannerContext);

	if (typeof context === "undefined") {
		throw "useBannerContext should be used within the BannerContext provider!";
	}

	return context;
}
