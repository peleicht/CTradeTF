import { formatDate } from "@/lib/client";
import ETicketState from "@/types/enums/ETicketState";
import UserAvatar from "./UserAvatar";
import { UserDocument } from "@/mongo/User";
import { ISupportTicket } from "@/types";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function SupportTicketElement({ ticket, user }: { ticket: ISupportTicket; user?: UserDocument }) {
	const truncated_message = ticket.messages[0].message.length > 100 ? ticket.messages[0].message.slice(0, 100) + "..." : ticket.messages[0].message;

	let ticket_state_color = "text-success";
	if (ticket.state == ETicketState.CLOSED) ticket_state_color = "text-danger";
	else if (ticket.state == ETicketState.ANSWERED) ticket_state_color = "text-warning";

	let state_title = ETicketState[ticket.state];
	if (ticket.state == ETicketState.ANSWERED) state_title = "WAITING FOR USER";

	return (
		<a href={`/support/view/${ticket._id}`}>
			<Card className="hover:bg-muted transition-colors">
				<CardHeader>
					<div className="flex w-full flex-row items-center justify-between">
						<div className="flex flex-col gap-0">
							<p className="text-xl font-semibold">{ticket.title}</p>
							<p className={"text-sm " + ticket_state_color}>{state_title}</p>
						</div>
						<div className="text-muted-foreground text-sm">
							<p>Opened on {formatDate(ticket.createdAt)}</p>
							<p>Last update on {formatDate(ticket.messages[ticket.messages.length - 1].timestamp)}</p>
						</div>
					</div>
				</CardHeader>
				<CardContent className="flex flex-row flex-wrap justify-between gap-2">
					<p className="text-muted-foreground grow italic">{truncated_message}</p>

					{user && (
						<div className="ml-auto flex w-min flex-row items-center gap-1">
							<UserAvatar src={user.avatar_small} width={40} />
							<p className="text-sm font-semibold whitespace-nowrap">{user.username}</p>
						</div>
					)}
				</CardContent>
			</Card>
		</a>
	);
}
