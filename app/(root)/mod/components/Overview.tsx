"use client";

import UserAvatar from "@/(root)/components/UserAvatar";
import { RETURN_LOGS_COUNT } from "@/api/config";
import { makeFetch } from "@/lib/client/requests";
import { ILog, IUser, LogsResponse } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TbRefresh } from "react-icons/tb";
import UserInfoBox from "./UserInfoBox";
import ELogLevel from "@/types/enums/ELogLevel";
import Dropdown from "@/(root)/components/Dropdown";
import TextInput from "@/(root)/components/TextInput";
import { cn } from "@/lib/utils";
const BottomOverview = dynamic(() => import("@/(root)/mod/components/BottomOverview"), { ssr: false });

export default function Overview({
	initial_users,
	initial_logs,
	initial_logs_last_viewed
}: {
	initial_users: IUser[];
	initial_logs: ILog[];
	initial_logs_last_viewed: number;
}) {
	return (
		<div className="flex flex-col gap-4">
			<div className="flex w-full flex-row flex-wrap gap-4 lg:flex-nowrap">
				<Logs initial_logs={initial_logs} initial_last_viewed={initial_logs_last_viewed} />

				<Users initial_users={initial_users} />
			</div>

			<BottomOverview />
		</div>
	);
}

const levels: { name: keyof typeof ELogLevel; key: string }[] = [
	{
		name: "VERBOSE",
		key: String(ELogLevel.VERBOSE)
	},
	{
		name: "INFO",
		key: String(ELogLevel.INFO)
	},
	{
		name: "WARN",
		key: String(ELogLevel.WARN)
	},
	{
		name: "ERROR",
		key: String(ELogLevel.ERROR)
	}
];

function toDateInputValue(date: Date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function Logs({ initial_logs, initial_last_viewed }: { initial_logs: ILog[]; initial_last_viewed: number }) {
	const [logs, setLogs] = useState(initial_logs);
	const [last_viewed, setLastViewed] = useState(initial_last_viewed);

	const [log_user_filter, setLogUserFilter] = useState("");
	const [log_type_filter, setLogTypeFilter] = useState("");
	const [log_level_filter, setLogLevelFilter] = useState([ELogLevel.INFO, ELogLevel.WARN, ELogLevel.ERROR]);
	const [log_page, setLogPage] = useState(0);
	const [show_system_logs, setShowSystemLogs] = useState(true);
	const [start_date, setStartDate] = useState<Date | undefined>();
	const [start_time, setStartTime] = useState<string>("");

	const [can_scroll_up, setCanScrollUp] = useState(false);
	const [has_more, setHasMore] = useState(initial_logs.length >= RETURN_LOGS_COUNT);

	const viewport_ref = useRef<HTMLDivElement>(null);
	const scroll_restore_ref = useRef<"bottom" | number | null>("bottom");
	const pinned_to_bottom_ref = useRef(true);
	const is_loading_ref = useRef(false);
	const has_more_ref = useRef(has_more);
	has_more_ref.current = has_more;
	const log_page_ref = useRef(log_page);
	log_page_ref.current = log_page;

	const [is_loading, setIsLoading] = useState(false);
	const [is_refreshing, setIsRefreshing] = useState(false);

	useLayoutEffect(() => {
		const viewport = viewport_ref.current;
		if (!viewport) return;

		if (scroll_restore_ref.current === "bottom") {
			viewport.scrollTop = viewport.scrollHeight;
			pinned_to_bottom_ref.current = true;
			scroll_restore_ref.current = null;
		} else if (typeof scroll_restore_ref.current === "number") {
			viewport.scrollTop = viewport.scrollHeight - scroll_restore_ref.current;
			scroll_restore_ref.current = null;
		} else if (pinned_to_bottom_ref.current) {
			viewport.scrollTop = viewport.scrollHeight;
		}

		setCanScrollUp(viewport.scrollTop > 4);
		is_loading_ref.current = false;
		setIsLoading(false);
	}, [logs]);

	useEffect(() => {
		setHasMore(true);
		if (log_page != 0) setLogPage(0);
		else updateLogs();
	}, [log_user_filter, log_type_filter, log_level_filter, show_system_logs, start_date, start_time]);
	useEffect(() => {
		updateLogs();
	}, [log_page]);

	useEffect(() => {
		const viewport = viewport_ref.current;
		if (!viewport) return;

		const on_scroll = () => {
			const distance_from_bottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
			pinned_to_bottom_ref.current = distance_from_bottom <= 32;
			setCanScrollUp(viewport.scrollTop > 4);

			if (viewport.scrollTop <= 8 && !is_loading_ref.current && has_more_ref.current) {
				is_loading_ref.current = true;
				setIsLoading(true);
				scroll_restore_ref.current = viewport.scrollHeight - viewport.scrollTop;
				setLogPage(page => page + 1);
			}
		};

		viewport.addEventListener("scroll", on_scroll, { passive: true });
		return () => viewport.removeEventListener("scroll", on_scroll);
	}, []);

	const display_logs = [...logs].reverse();

	return (
		<Card className="w-full">
			<CardHeader className="flex w-full flex-row flex-wrap justify-between">
				<span className="w-min">Logs</span>
				<div className="flex flex-row flex-wrap gap-1">
					<div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
						<div />
						<div className="flex flex-col gap-1">
							<Label htmlFor="log-start-date">Start date</Label>
							<Input
								id="log-start-date"
								type="date"
								size={10}
								max={toDateInputValue(new Date())}
								value={start_date ? toDateInputValue(start_date) : ""}
								onChange={e => setStartDate(e.target.value ? new Date(e.target.value + "T00:00:00") : undefined)}
							/>
						</div>
						<div className="flex flex-col gap-1">
							<Label htmlFor="log-start-time">Start time</Label>
							<Input id="log-start-time" type="time" value={start_time} onChange={e => setStartTime(e.target.value)} />
						</div>
						<Dropdown
							label="Levels"
							labelPlacement="inside"
							selectionMode="multiple"
							selectedKeys={log_level_filter.map(l => String(l))}
							onDropdownChange={l => setLogLevelFilter(l.map(l => Number(l)))}
							options={levels.map(level => ({ key: level.key, name: level.name }))}
						/>
						<TextInput placeholder="Filter by Type" className="w-52" value={log_type_filter} onValueChange={e => setLogTypeFilter(e)} />
						<div className="flex flex-col gap-1">
							<TextInput placeholder="Filter by SteamID" className="w-52" value={log_user_filter} onValueChange={e => setLogUserFilter(e)} />
							<div className="ml-0.5 flex items-center gap-2">
								<Checkbox id="show-system-logs" checked={show_system_logs} onCheckedChange={checked => setShowSystemLogs(checked === true)} />
								<Label htmlFor="show-system-logs">Show System Logs</Label>
							</div>
						</div>
					</div>

					<Button
						size="icon"
						className="ml-auto size-12 rounded-full"
						disabled={is_refreshing}
						onClick={() => {
							setLastViewed(logs.reduce((latest, log) => Math.max(latest, log.timestamp), last_viewed));
							if (log_page != 0) setLogPage(0);
							else updateLogs();
						}}
					>
						{is_refreshing ? <Spinner /> : <TbRefresh className="size-6" />}
					</Button>
				</div>
			</CardHeader>
			<CardContent>
				<div className="relative">
					{can_scroll_up && <div aria-hidden className="from-card pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-linear-to-b to-transparent" />}
					<div ref={viewport_ref} className="h-200 scrollbar-thin overflow-auto overscroll-contain [overflow-anchor:none]">
						<div className="flex w-full flex-col md:w-max md:min-w-full">
							{display_logs.map((log, i) => (
								<div
									key={`${log.timestamp}-${log.user}-${log.type}-${logs.length - 1 - i}`}
									className={cn("py-2 md:py-0", log.timestamp > last_viewed ? "bg-primary/15" : i % 2 !== 0 && "bg-muted/50")}
								>
									<pre className="flex flex-col gap-1 md:min-w-max md:flex-row md:flex-nowrap md:gap-x-3">
										<p className="shrink-0 font-semibold md:font-normal">
											{new Date(log.timestamp).toLocaleDateString() + " " + new Date(log.timestamp).toLocaleTimeString()}
										</p>
										<p className="shrink-0 md:w-36">{log.user}</p>
										<p className="shrink-0 md:w-52">{log.type}</p>
										<span className="md:whitespace-pre">{log.value}</span>
									</pre>
								</div>
							))}
						</div>
					</div>
					{is_loading && (
						<div
							aria-live="polite"
							aria-busy="true"
							className="bg-card/80 pointer-events-none absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-center"
						>
							<Spinner size="sm" />
						</div>
					)}
				</div>
			</CardContent>
		</Card>
	);

	async function updateLogs() {
		const page = log_page_ref.current;

		if (page === 0) setIsRefreshing(true);

		const response = await getLogs(page, log_user_filter, log_type_filter, show_system_logs, start_date, start_time, log_level_filter);
		const new_logs = response?.logs;

		if (page !== 0) {
			if (new_logs?.length) {
				setLogs(previous => [...previous, ...new_logs]);
				setHasMore(new_logs.length >= RETURN_LOGS_COUNT);
			} else {
				setHasMore(false);
				scroll_restore_ref.current = null;
				is_loading_ref.current = false;
				setIsLoading(false);
			}
		} else {
			setLogs(new_logs || []);
			setHasMore((new_logs?.length ?? 0) >= RETURN_LOGS_COUNT);
			scroll_restore_ref.current = "bottom";
			setIsRefreshing(false);
		}
	}
}

function Users({ initial_users }: { initial_users: IUser[] }) {
	const [users, setUsers] = useState(initial_users);
	const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

	const [user_filter, setUserFilter] = useState("");

	useEffect(() => {
		updateUserSearch();
	}, [user_filter]);

	return (
		<Card className="w-full lg:w-2/3">
			<CardHeader className="flex flex-row items-center justify-between">
				Users
				<TextInput placeholder="Search" value={user_filter} onValueChange={e => setUserFilter(e)} />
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
							<AccordionContent>
								<UserInfoBox user={user} show_referred_by />
							</AccordionContent>
						</AccordionItem>
					))}
				</Accordion>
			</CardContent>
		</Card>
	);

	async function updateUserSearch() {
		const users = await searchUsers(user_filter);
		setSelectedUsers([]);
		setUsers(users || []);
	}
}

async function getLogs(
	page: number,
	steam_id?: string,
	type?: string,
	show_system_logs?: boolean,
	start_date?: Date,
	start_time?: string,
	log_level_filter?: ELogLevel[]
) {
	const params = new URLSearchParams();
	params.set("page", page.toString());
	if (steam_id) params.set("steam_id", steam_id);
	if (type) params.set("type", type);
	if (log_level_filter) params.set("level", log_level_filter.join(","));
	if (show_system_logs) params.set("show_system_logs", "true");
	if (start_time || start_date) {
		if (!start_date) start_date = new Date();
		if (!start_time) {
			start_date = new Date(start_date.getTime() + 24 * 60 * 60 * 1000);
		} else {
			const [hours, minutes] = start_time.split(":").map(Number);
			start_date.setHours(hours);
			start_date.setMinutes(minutes);
		}
		params.set("start_time", start_date.getTime().toString());
	}
	return await makeFetch<LogsResponse>(`/api/private/mods/log?${params.toString()}`);
}
async function searchUsers(name?: string) {
	const params = new URLSearchParams();
	if (name) params.set("name", name);
	return await makeFetch<IUser[]>(`/api/private/mods/user/search?${params.toString()}`);
}
