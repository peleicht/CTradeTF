"use client";

import { getCartItemCount, isMobile, logout } from "@/lib/client";
import { formatCentsToDollar } from "@/lib/shared/util";
import { INotification } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { useMemo, useState } from "react";
import { BiChevronLeft } from "react-icons/bi";
import { MdOutlineNotificationImportant, MdOutlineNotifications } from "react-icons/md";
import { useBannerContext, useCartContext } from "../Providers";
import { useNotificationContext } from "../Providers/NotificationProvider";
import { useUserContext } from "../Providers/UserProvider";
import UserAvatar from "../UserAvatar";
import { BsExclamation } from "react-icons/bs";
import { useClientTheme } from "../hooks/useClientTheme";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { hasRole } from "@/lib/shared/user";

export default function UserDropdown({ img }: { img: string }) {
	const { user, removeUser } = useUserContext();
	const { clearBanners } = useBannerContext();
	const { notifications, setAllRead } = useNotificationContext();
	const { theme, toggleTheme } = useClientTheme();

	const { cart } = useCartContext();
	const item_amount = getCartItemCount(cart);

	const [notifications_open, setNotificationsOpen] = useState(false);
	const [menu_open, setMenuOpen] = useState(false);

	const unread_notifications = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

	const badge_count = unread_notifications + (user?.unread_support_tickets ? 1 : 0);

	return (
		<DropdownMenu
			modal={false}
			open={menu_open}
			onOpenChange={open => {
				setMenuOpen(open);
				if (!open) setNotificationsOpen(false);
			}}
		>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" className="size-11 overflow-visible">
					<NotificationBadge
						content={badge_count}
						variant={user?.unread_support_tickets ? "warning" : "secondary"}
						shape="rectangle"
						invisible={unread_notifications == 0 && !user?.unread_support_tickets}
					>
						<UserAvatar src={img} />
					</NotificationBadge>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-48 min-w-fit">
				<DropdownMenuGroup className="sm:hidden">
					<DropdownMenuItem asChild>
						<Link href="/">Home</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild className="xs:hidden">
						<Link href="/cart" className="flex flex-row items-center">
							Cart
							{item_amount > 0 && <Badge className="ml-auto min-h-6 min-w-6 justify-center bg-[#F26419] text-white">{item_amount}</Badge>}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link href="/fund">{user?.balance ? "Balance: " + formatCentsToDollar(user?.balance, false) : "Add Funds"}</Link>
					</DropdownMenuItem>
				</DropdownMenuGroup>
				<DropdownMenuSeparator className="sm:hidden" />

				<DropdownMenuLabel>Account</DropdownMenuLabel>
				<DropdownMenuGroup>
					{hasRole(user, ERoles.SELLER) ? (
						<DropdownMenuItem asChild>
							<Link href={user?.roles.includes(ERoles.SELLER) ? "/dashboard" : "/sell"}>Seller Dashboard</Link>
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem asChild className="sm:hidden">
							<Link href="/sell">Sell</Link>
						</DropdownMenuItem>
					)}
					{hasRole(user, ERoles.MODERATOR) && (
						<DropdownMenuItem asChild>
							<Link href="/mod">Moderator Panel</Link>
						</DropdownMenuItem>
					)}
					<DropdownMenuItem asChild>
						<Link href="/history">History</Link>
					</DropdownMenuItem>
					<DropdownMenuItem
						className="m-0 p-0"
						onSelect={event => {
							event.preventDefault();
							setNotificationsOpen(!notifications_open);
							if (!notifications_open) setTimeout(() => setAllRead(), 300);
						}}
					>
						<Tooltip
							open={notifications_open}
							onOpenChange={open => {
								setNotificationsOpen(open);
								if (open) setTimeout(() => setAllRead(), 300);
							}}
						>
							<TooltipTrigger asChild>
								<button type="button" id="notifications-tooltip" className="flex w-full flex-row items-center rounded-md px-2 py-1.5 text-left">
									<BiChevronLeft className="mb-0.5 -ml-1 text-xl" />
									Notifications
									{unread_notifications > 0 && (
										<Badge variant="secondary" className="ml-auto">
											{unread_notifications}
										</Badge>
									)}
								</button>
							</TooltipTrigger>
							<TooltipContent
								id="notifications-tooltip-content"
								side={isMobile() ? "bottom" : "left"}
								align={isMobile() ? "end" : "start"}
								className="bg-popover text-popover-foreground max-w-none p-1"
								onPointerDownOutside={event => {
									if ((event.target as HTMLElement).closest("#notifications-tooltip")) event.preventDefault();
								}}
							>
								<div className="flex min-w-60 flex-col gap-1">
									{notifications.length > 0 ? (
										notifications.map((n, i) => (
											<a
												id={"notifications-tooltip-" + i}
												href={notificationLink(n)}
												key={i}
												className={
													"hover:bg-muted mr-2 flex flex-row items-center gap-1 rounded-lg p-1 pr-2 text-sm duration-700 ease-out " +
													(!n.read && "bg-muted-foreground text-background")
												}
												onMouseDown={() => {
													const link = notificationLink(n);
													if (link) {
														if (notificationTarget(n) == "_blank") window.open(link, "_blank")?.focus();
														else window.location.href = link;
													}
												}}
											>
												{isNotificationImportant(n) ? (
													<MdOutlineNotificationImportant className="min-w-fit text-xl" />
												) : (
													<MdOutlineNotifications className="min-w-fit text-xl" />
												)}
												{n.message}
											</a>
										))
									) : (
										<div className="text-muted-foreground mt-0.5 flex min-w-fit flex-row items-center gap-1">
											<MdOutlineNotifications className="text-xl" />
											No Notifications
										</div>
									)}
								</div>
							</TooltipContent>
						</Tooltip>
					</DropdownMenuItem>
				</DropdownMenuGroup>

				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={toggleTheme}>{theme == "dark" ? "Light mode" : "Dark mode"}</DropdownMenuItem>

				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuItem asChild>
						<Link href="/settings">Settings</Link>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<a href="/api/docs" target="_blank">
							API
						</a>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<Link href="/support" className="flex w-full items-center justify-between">
							Support
							{user?.unread_support_tickets ? (
								<Tooltip>
									<TooltipTrigger asChild>
										<Badge className="ml-auto bg-[#F26419]">
											<div className="size-4">
												<BsExclamation />
											</div>
										</Badge>
									</TooltipTrigger>
									<TooltipContent>Unread Support Message</TooltipContent>
								</Tooltip>
							) : null}
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem
						onSelect={() => {
							logout(removeUser, clearBanners);
						}}
					>
						Logout
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);

	function isNotificationImportant(notification: INotification) {
		return notification.type == "error" || notification.type == "promotion" || notification.type == "demotion";
	}
	function notificationLink(notification: INotification) {
		switch (notification.type) {
			case "withdrawal":
			case "withdrawal_declined":
				return "https://steamcommunity.com/my/tradeoffers/";
			case "deposit":
			case "promotion":
			case "demotion":
				return "/dashboard";
			case "buy":
				return "/history";
			case "sale":
				return "/history#sales";
			case "error":
			case "support":
				return "/support";
			default:
				return undefined;
		}
	}
	function notificationTarget(notification: INotification) {
		switch (notification.type) {
			case "withdrawal":
			case "withdrawal_declined":
				return "_blank";
		}
	}
}
