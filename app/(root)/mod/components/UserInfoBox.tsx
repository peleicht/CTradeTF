"use client";

import { JSONToText, showNotification } from "@/lib/client";
import { hasRole } from "@/lib/shared/user";
import { domain, formatCentsToDollar } from "@/lib/shared/util";
import { IUser } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { Button } from "@/components/ui/button";
import { CopyIcon } from "lucide-react";
import Link from "next/link";
import { FaSteam } from "react-icons/fa6";
import { LuBackpack } from "react-icons/lu";
import TextLink from "@/(root)/components/TextLink";

export default function UserInfoBox({ user, show_referral_code, show_referred_by }: { user: IUser; show_referral_code?: boolean; show_referred_by?: boolean }) {
	return (
		<div>
			<div className="grid grid-cols-1 gap-1 sm:grid-cols-2 sm:gap-4">
				<span className="my-auto flex flex-row">{user.roles.join(", ")}</span>
				<div className="flex flex-row items-center justify-end gap-1">
					<TextLink href={`${domain()}/user/${user.steam_id}`} target="_blank" className="text-brand ml-auto w-min text-right hover:underline">
						{user.steam_id}
					</TextLink>
					<div className="flex w-min flex-row gap-1">
						<Button
							size="icon-sm"
							onClick={() => {
								navigator.clipboard.writeText(user.steam_id);
								showNotification("SteamID copied");
							}}
						>
							<CopyIcon />
						</Button>
						<Button size="icon-sm" asChild>
							<Link href={`https://backpack.tf/profiles/${user.steam_id}`} target="_blank">
								<LuBackpack />
							</Link>
						</Button>
						<Button size="icon-sm" asChild>
							<Link href={`https://steamcommunity.com/profiles/${user.steam_id}`} target="_blank">
								<FaSteam />
							</Link>
						</Button>
					</div>
				</div>
			</div>
			<div className="grid grid-cols-1 gap-1 sm:grid-cols-2 sm:gap-4">
				<p>Joined {new Date(user.createdAt!).toLocaleDateString()}</p>
				<p className="sm:text-right">Balance: {formatCentsToDollar(user.balance, false)}</p>
			</div>

			{hasRole(user, ERoles.SELLER) && user.fixed_fee && <p>Fixed fee: {user.fixed_fee}</p>}
			{user.api_key && <p>Has API key</p>}
			{show_referral_code && user.referral_code && <p>Referral code: {user.referral_code}</p>}
			{show_referred_by && user.referred_by && <p>Referred by: {user.referred_by}</p>}

			<div className="my-2 flex w-full flex-row flex-wrap items-center justify-between">
				<p className="whitespace-nowrap">
					Sus rating: {user.risk_rating?.value + (user.risk_rating?.fixed_value != undefined ? " (fixed: " + user.risk_rating.fixed_value + ")" : "")}
				</p>

				<div className="text-sm">
					{user.risk_rating?.good && <span>Good: {JSONToText(user.risk_rating.good)}</span>}
					{user.risk_rating?.bad && <span>Bad: {JSONToText(user.risk_rating.bad)}</span>}
				</div>
			</div>

			{user.bans.length > 0 && <p className="text-destructive">Bans: {user.bans.join(", ").toUpperCase()}</p>}
			{user.ban_reason && <p>Ban reason: {user.ban_reason}</p>}

			{user.mod_note && (
				<div className="flex flex-row flex-wrap gap-1 lg:flex-nowrap">
					<p className="whitespace-nowrap">Mod note: </p>
					<div className="whitespace-pre-wrap italic">{user.mod_note}</div>
				</div>
			)}
		</div>
	);
}
