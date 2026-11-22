import TextLink from "@/(root)/components/TextLink";
import UserAvatar from "@/(root)/components/UserAvatar";
import { formatDate, timestampToTimeDifference } from "@/lib/client";
import { validateJWTSC } from "@/lib/server/auth";
import { hasRole } from "@/lib/shared/user";
import SupportQuery, { serializeSupportQuery } from "@/mongo/SupportQuery";
import SupportTicket from "@/mongo/SupportTicket";
import User, { UserDocument } from "@/mongo/User";
import { IUser } from "@/types";
import ERoles from "@/types/enums/ERoles";
import ETicketState from "@/types/enums/ETicketState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TbArrowBigLeftLines } from "react-icons/tb";
import { TicketAgentFaq, TicketComposerProvider, TicketReplyFooter } from "./TicketComposer";
import CloseButton from "./components/CloseButton";
import UserInfo from "./components/UserInfo";

export const metadata: Metadata = {
	title: "View Ticket"
};

export const dynamic = "force-dynamic";

const user_map = new Map<string, IUser>();

export default async function ViewTicket(props: { params: Promise<{ ticket_id: string }> }) {
	const params = await props.params;
	const user = await validateJWTSC();
	if (!user) return redirect("/support");

	const ticket = await SupportTicket.getSupportTicket(params.ticket_id);
	if (!ticket) return redirect("/support");
	if (ticket.steam_id != user.steam_id && !hasRole(user, ERoles.MODERATOR)) return redirect("/support");

	if (user.unread_support_tickets == ticket._id.toString()) {
		user.unread_support_tickets = "";
		user.save().catch();
	}

	const show_user_info = showUserInfo();
	const is_ticket_open = ticket.state != ETicketState.CLOSED;
	const show_agent_faq = show_user_info && is_ticket_open;
	const [support_queries] = await Promise.all([show_agent_faq ? (await SupportQuery.getAllQueries()).map(query => serializeSupportQuery(query)) : [], fillUserInfo()]);

	let ticket_state_color = "text-success";
	if (ticket.state == ETicketState.CLOSED) ticket_state_color = "text-danger";
	else if (ticket.state == ETicketState.ANSWERED) ticket_state_color = "text-warning";

	let state_title = ETicketState[ticket.state];
	if (ticket.state == ETicketState.ANSWERED) state_title = "WAITING FOR USER";

	const ticket_card = (
		<Card className="mt-6">
			<CardHeader>
				<div className="flex w-full flex-col justify-start gap-0">
					<div className="flex w-full flex-row justify-between gap-0">
						<div>
							<p className="text-xl font-semibold">{ticket.title}</p>
							<p className={ticket_state_color}>{state_title}</p>
						</div>
						<div className="float-right">{is_ticket_open && <CloseButton ticket_id={ticket._id.toString()} />}</div>
					</div>
				</div>
			</CardHeader>
			<CardContent>
				<div className="flex flex-col gap-3">
					{ticket.messages.map((message, i) => (
						<div key={i}>
							<Message message={message} />
						</div>
					))}
				</div>
			</CardContent>

			{is_ticket_open && <TicketReplyFooter ticket_id={ticket._id.toString()} />}
		</Card>
	);

	return (
		<div className="m-4">
			<Button asChild>
				<Link href={hasRole(user, ERoles.MODERATOR) && ticket.steam_id != user.steam_id ? "/mod#support" : "/support"}>
					<TbArrowBigLeftLines data-icon="inline-start" />
					Back to Support Page
				</Link>
			</Button>

			<p className="mt-6 text-3xl">Ticket No. {ticket._id.toString()}</p>
			<p className="text-md">Opened on {formatDate(ticket.createdAt)}</p>

			{show_user_info && <UserInfo user={user_map.get(ticket.steam_id)} />}

			{is_ticket_open ? (
				<TicketComposerProvider>
					{ticket_card}
					{show_agent_faq && <TicketAgentFaq queries={support_queries} />}
				</TicketComposerProvider>
			) : (
				ticket_card
			)}
		</div>
	);

	function Message({ message }: { message: { steam_id: string; message: string; timestamp: number } }) {
		const is_mod_message = user?.steam_id != message.steam_id;

		return (
			<div className={"flex w-4/5 flex-row gap-2 " + (is_mod_message ? "float-right" : "")}>
				{!is_mod_message && <UserAvatar src={user_map.get(message.steam_id)?.avatar_small} width={40} />}
				<div className={"flex w-full flex-col rounded-md border p-2 " + (is_mod_message ? "text-right" : "")}>
					<p className="font-semibold">{user_map.get(message.steam_id)?.username}</p>
					<p className="text-muted-foreground text-sm italic">{timestampToTimeDifference(message.timestamp)}</p>
					<div className="whitespace-pre-wrap">{addClickableLinks(message.message)}</div>
				</div>
				{is_mod_message && <UserAvatar src={user_map.get(message.steam_id)?.avatar_small} width={40} />}
			</div>
		);

		function addClickableLinks(message: string) {
			const urlRegex = /(https?:\/\/(?:www\.)?[^\s/$.?#].[^\s]*)/gi;
			// splice message into parts of text and links
			const parts = message.split(urlRegex);
			if (parts.length === 1) return message;

			// loop through parts and add <a> tags to links
			const elements = parts.map((part, i) => {
				if (urlRegex.test(part)) {
					return (
						<TextLink key={i} href={part} target="_blank" rel="noreferrer">
							{part}
						</TextLink>
					);
				}
				return part;
			});

			return elements;
		}
	}
	async function fillUserInfo() {
		const users = new Set<string>();
		for (const message of ticket!.messages) {
			users.add(message.steam_id);
		}
		if (show_user_info) users.add(ticket!.steam_id);

		await Promise.all(
			Array.from(users).map(async steam_id => {
				if (steam_id == user?.steam_id) {
					user_map.set(steam_id, serializeUser(user));
					return;
				}

				const info = await User.getUserBySteamId(steam_id);
				if (info) user_map.set(steam_id, serializeUser(info));
			})
		);
	}

	function showUserInfo() {
		return hasRole(user, ERoles.MODERATOR) && user!.steam_id != ticket!.steam_id;
	}
}
function serializeUser(user: UserDocument): IUser {
	return JSON.parse(JSON.stringify(user.toObject())) as IUser;
}
