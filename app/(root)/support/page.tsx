import { validateJWTUserlessSC } from "@/lib/server/auth";
import ETicketState from "@/types/enums/ETicketState";
import { Button } from "@/components/ui/button";
import { Metadata } from "next";
import Link from "next/link";
import SupportTicketElement from "../components/SupportTicketElement";
import SupportTicket from "@/mongo/SupportTicket";
import LoginButton from "./LoginButton";
import TextLink from "../components/TextLink";

export const metadata: Metadata = {
	title: "Support"
};

export default async function Support() {
	const user = await validateJWTUserlessSC();

	return (
		<div className="my-4 mt-4">
			<p className="mb-4 text-3xl">Support</p>
			Many questions are already answered in our <strong>FAQ</strong>. Check it out for a fast solution!
			<Link href="/faq">
				<Button className="mt-2 w-full">Frequently Asked Questions</Button>
			</Link>
			{user ? TicketSection() : notLoggedInSection()}
		</div>
	);

	async function TicketSection() {
		const tickets = await SupportTicket.getSupportTickets(user!.steam_id);

		const open_tickets = tickets.filter(ticket => ticket.state != ETicketState.CLOSED);
		const closed_tickets = tickets.filter(ticket => ticket.state == ETicketState.CLOSED);

		return (
			<div>
				<Button asChild variant="secondary" className="mt-6 w-full">
					<Link href="/support/create">Open new Support Ticket</Link>
				</Button>
				{tickets.length == 0 ? (
					<p className="text-muted-foreground mt-10 w-full text-center text-lg italic">No tickets. Create one with the button above if you need support.</p>
				) : (
					<div className="my-10">
						{open_tickets.length > 0 && (
							<div className="mb-10 flex flex-col gap-4">
								{open_tickets.map(ticket => (
									<SupportTicketElement key={ticket._id} ticket={ticket} />
								))}
							</div>
						)}

						{closed_tickets.length > 0 && (
							<div className="flex flex-col gap-4">
								<p className="text-2xl">Closed Tickets</p>
								{closed_tickets.map(ticket => (
									<SupportTicketElement key={ticket._id} ticket={ticket} />
								))}
							</div>
						)}
					</div>
				)}
			</div>
		);
	}

	function notLoggedInSection() {
		return (
			<div className="mt-16">
				<div className="flex flex-col gap-4 text-center">
					<div className="mx-auto flex flex-row items-center gap-2">
						<p>You need to be logged in to create a support ticket. Click here to log in with your Steam account:</p>
						<LoginButton />
					</div>

					<p>
						Alternatively, you can also join our{" "}
						<TextLink href="https://discord.gg/U3qxnFXHa4" target="_blank">
							Discord
						</TextLink>{" "}
						and ask for help there.
					</p>
					<p>
						Or, send us an email at{" "}
						<TextLink href="mailto:support@ctrade.tf" target="_blank">
							support@ctrade.tf
						</TextLink>{" "}
						and we will get back to you as soon as possible.
					</p>
				</div>
			</div>
		);
	}
}
