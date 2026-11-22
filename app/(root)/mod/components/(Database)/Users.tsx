"use client";

import Dropdown from "@/(root)/components/Dropdown";
import { useUserContext } from "@/(root)/components/Providers";
import TextInput from "@/(root)/components/TextInput";
import UserAvatar from "@/(root)/components/UserAvatar";
import { showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { hasRole } from "@/lib/shared/user";
import { DBUserInfo, IUser } from "@/types";
import { INTERNAL_BANS } from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";
import { FaSortDown, FaSortUp } from "react-icons/fa6";
import {
	applyUserBans,
	blacklistUser,
	kickUserSessions,
	revokeUserAPIKey,
	updateFixedRiskRating,
	updateModNote,
	updateUserFee,
	withdrawAllUserItems
} from "../../actions";
import UserInfoBox from "../UserInfoBox";

const user_sorts = ["balance", "createdAt", "item_count"];

function toDateInputValue(date: Date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

export default function Users() {
	const { user } = useUserContext();
	const [is_admin, setIsAdmin] = useState(false);

	const [user_info, setUserInfo] = useState<DBUserInfo>({ user_amount: 0, seller_amount: 0 });

	const [users, setUsers] = useState<IUser[]>([]);
	const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

	const [user_filter, setUserFilter] = useState("");
	const [user_sort, setUserSort] = useState<string[]>([]);
	const [reverted, setReverted] = useState(false);
	const [page, setPage] = useState(0);

	const [blacklist_input, setBlacklistInput] = useState("");

	useEffect(() => {
		updateUserSearch();
	}, [user_filter, user_sort, reverted, page]);
	useEffect(() => {
		getDBUserInfo().then(info => {
			if (info) setUserInfo(info);
		});

		if (hasRole(user, ERoles.ADMIN)) setIsAdmin(true);
	}, []);

	return (
		<div>
			<p className="my-2 text-lg">
				{user_info.user_amount} Users, {user_info.seller_amount} Sellers total
			</p>

			<Card>
				<CardHeader className="flex w-full flex-row flex-wrap items-center gap-x-2 gap-y-1 md:flex-nowrap">
					<TextInput placeholder="Search" value={user_filter} onValueChange={setUserFilter} />

					<div className="flex w-full flex-row items-center gap-2">
						<Dropdown label="Sort" labelPlacement="inside" onDropdownChange={setUserSort} options={user_sorts.map(sort => ({ key: sort, name: sort }))} />
						<Button size="icon-sm" variant="ghost" onClick={() => setReverted(!reverted)}>
							{reverted ? <FaSortUp className="text-xl" /> : <FaSortDown className="text-xl" />}
						</Button>
					</div>
				</CardHeader>
				<CardContent>
					{users.length == 0 && <div className="w-full text-center text-lg text-gray-600 dark:text-gray-300">No users found</div>}
					<Accordion type="multiple" value={selectedUsers} onValueChange={setSelectedUsers} className="w-full">
						{users.map((user, i) => (
							<AccordionItem key={i} value={String(i)}>
								<AccordionTrigger className="items-center gap-2">
									<UserAvatar src={user.avatar_small} width={40} />
									<span>{user.username}</span>
								</AccordionTrigger>
								<AccordionContent className="md:px-1">
									<UserAccordion user={user} />
								</AccordionContent>
							</AccordionItem>
						))}
					</Accordion>
				</CardContent>
			</Card>

			<Card className="float-right mt-4 w-fit">
				<CardHeader className="flex flex-row items-center gap-2">Blacklist unknown users</CardHeader>
				<CardContent>
					<div className="flex flex-row items-center gap-2">
						<Input placeholder="Steam ID" className="md:w-52" value={blacklist_input} onChange={e => setBlacklistInput(e.target.value)} />
						<Button
							variant="ghost"
							disabled={!blacklist_input}
							onClick={() => {
								blacklistUser(blacklist_input);
								showNotification(blacklist_input + " blacklisted");
								setBlacklistInput("");
							}}
						>
							Blacklist
						</Button>
					</div>
				</CardContent>
			</Card>
		</div>
	);

	function UserAccordion({ user }: { user: IUser }) {
		const initial_bans = user.bans.map(ban => String(INTERNAL_BANS.indexOf(ban)));

		const [internal_bans, setInternalBans] = useState<string[]>(initial_bans);
		const [ban_reason, setBanReason] = useState(user.ban_reason || "");
		const [ban_expiry, setBanExpiry] = useState<Date | undefined>(user.ban_expires ? new Date(user.ban_expires) : undefined);

		const [fixed_risk_rating, setFixedSusRating] = useState<string>("");
		const [fixed_fee, setFixedFee] = useState<string>("");

		const [mod_note, setModNote] = useState(user.mod_note || "");

		const tomorrow = new Date();
		tomorrow.setDate(tomorrow.getDate() + 1);

		return (
			<div className="mb-4">
				<UserInfoBox user={user} show_referral_code show_referred_by />

				{user.trade_url ? user.trade_url : undefined}

				<div className="mt-4 mb-2 flex w-full flex-row flex-wrap justify-between gap-2 lg:flex-nowrap">
					{/* Bans */}
					<div className="flex w-full flex-col gap-2">
						<div className="flex flex-row flex-wrap gap-2 lg:flex-nowrap">
							<Dropdown
								label="Site Bans"
								selectionMode="multiple"
								className="w-full max-w-52"
								selectedKeys={internal_bans}
								onDropdownChange={setInternalBans}
								options={INTERNAL_BANS.map((ban, i) => ({ key: String(i), name: ban.toUpperCase() }))}
							/>
							<div className="flex w-full flex-col gap-1">
								<Label htmlFor={`ban-reason-${user.steam_id}`}>Ban Reason</Label>
								<Textarea
									id={`ban-reason-${user.steam_id}`}
									className="min-h-10"
									rows={1}
									value={ban_reason}
									onChange={e => setBanReason(e.target.value)}
								/>
							</div>
							<div className="flex max-w-40 flex-col gap-1">
								<Label htmlFor={`ban-expiry-${user.steam_id}`}>Expires</Label>
								<Input
									id={`ban-expiry-${user.steam_id}`}
									type="date"
									min={toDateInputValue(tomorrow)}
									value={ban_expiry ? toDateInputValue(ban_expiry) : ""}
									onChange={e => setBanExpiry(e.target.value ? new Date(e.target.value + "T00:00:00") : undefined)}
								/>
							</div>
						</div>

						<Button variant="destructive" disabled={updateDisabled()} onClick={updateBans}>
							{initial_bans.length > 0 ? "Update Ban" : "Apply Ban"}
						</Button>
					</div>

					{/* One time actions */}
					<div className="w-full">
						<div className="flex flex-row flex-wrap gap-3">
							<div className="flex w-48 flex-col gap-2 sm:ml-auto">
								<Button className="w-full" disabled={!user.api_key} onClick={() => revokeUserAPIKey(user.steam_id)}>
									Revoke API Key
								</Button>
								<Button onClick={() => kickUserSessions(user.steam_id)}>Kick Sessions</Button>
								<a href={"/support/create?steam_id=" + user.steam_id} target="_blank">
									<Button className="w-full">Send Message</Button>
								</a>
								<Button onClick={() => withdrawAllUserItems(user.steam_id)}>Withdraw All Items</Button>
							</div>

							<div className="flex w-48 flex-col gap-2">
								<div className="flex flex-row items-center gap-1">
									<div>
										<Button className="w-full" disabled={isNaN(parseInt(fixed_risk_rating))} onClick={() => updateSusRating()}>
											Update Sus Value
										</Button>
									</div>
									<Input className="min-w-10" value={fixed_risk_rating} onChange={e => setFixedSusRating(e.target.value)} />
								</div>
								{user.risk_rating?.fixed_value !== undefined && <Button onClick={() => updateSusRating(true)}>Unset Sus Value</Button>}
								{is_admin && (
									<div className="flex w-full flex-row items-center gap-1">
										<div>
											<Button className="w-full" disabled={isNaN(parseFloat(fixed_fee))} onClick={() => updateFee()}>
												Update Fee
											</Button>
										</div>
										<Input className="min-w-10" value={fixed_fee} onChange={e => setFixedFee(e.target.value)} />
									</div>
								)}
								{is_admin && user.fixed_fee !== undefined && <Button onClick={() => updateFee(true)}>Reset Fee</Button>}
							</div>
						</div>
					</div>
				</div>

				{/* mod note */}
				<div className="flex flex-row flex-wrap items-end gap-x-2 md:flex-nowrap">
					<div className="flex w-full flex-col gap-1">
						<Label htmlFor={`mod-note-${user.steam_id}`}>Mod Note</Label>
						<Textarea id={`mod-note-${user.steam_id}`} className="min-h-10" rows={1} value={mod_note} onChange={e => setModNote(e.target.value)} />
					</div>
					<Button className="mt-2 ml-auto md:ml-0" onClick={updateUserModNote}>
						Update
					</Button>
				</div>
			</div>
		);

		async function updateBans() {
			if (updateDisabled()) return;

			const bans = internal_bans.map(i => INTERNAL_BANS[Number(i)]);

			try {
				const success = await applyUserBans(user.steam_id, bans, ban_reason, ban_expiry?.getTime());
				if (success) {
					showNotification("Update applied");
					return;
				}
			} catch {}

			showNotificationError("Failed to apply update");
		}

		function updateDisabled() {
			return (
				user.ban_reason == ban_reason &&
				user.ban_expires == ban_expiry?.getTime() &&
				!initial_bans.some(ban => !internal_bans.includes(ban)) &&
				!internal_bans.some(ban => !initial_bans.includes(ban))
			);
		}

		async function updateSusRating(unset = false) {
			const new_fixed_risk_rating = !unset ? parseInt(fixed_risk_rating) : undefined;
			if (new_fixed_risk_rating !== undefined && isNaN(new_fixed_risk_rating)) return;

			try {
				const success = await updateFixedRiskRating(user.steam_id, new_fixed_risk_rating);
				if (success) {
					showNotification("Update applied");
					return;
				}
			} catch {}

			showNotificationError("Failed to apply update");
		}
		async function updateFee(unset = false) {
			const new_fixed_fee = !unset ? parseFloat(fixed_fee) : undefined;
			if (new_fixed_fee !== undefined && isNaN(new_fixed_fee)) return;

			try {
				const success = await updateUserFee(user.steam_id, new_fixed_fee);
				if (success) {
					showNotification("Update applied");
					return;
				}
			} catch {}

			showNotificationError("Failed to apply update");
		}
		async function updateUserModNote() {
			try {
				const success = await updateModNote(user.steam_id, mod_note);
				if (success) {
					showNotification("Update applied");
					return;
				}
			} catch {}

			showNotificationError("Failed to apply update");
		}
	}

	async function updateUserSearch() {
		const sort = user_sort[0]?.toString();

		const users = await searchUsers(user_filter, sort, reverted, page);
		setSelectedUsers([]);
		setUsers(users || []);
	}
}

async function searchUsers(name: string, sort: string, revert: boolean, page: number) {
	const params = new URLSearchParams({ count: "50" });
	if (name) params.set("name", name);
	if (sort) params.set("sort", sort);
	if (revert) params.set("reversed", "true");
	if (page) params.set("page", String(page));
	return await makeFetch<IUser[]>(`/api/private/mods/user/search?${params.toString()}`);
}
async function getDBUserInfo() {
	return await makeFetch<DBUserInfo>("/api/private/mods/user/info");
}
