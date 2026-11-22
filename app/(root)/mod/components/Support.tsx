"use client";

import Dropdown from "@/(root)/components/Dropdown";
import SupportTicketElement from "@/(root)/components/SupportTicketElement";
import { MAX_TICKETS_RETURN } from "@/api/config";
import { makeFetch } from "@/lib/client/requests";
import { ItemPagination } from "@/components/ui/item-pagination";
import ETicketState from "@/types/enums/ETicketState";
import { SupportTicketsResponse } from "@/types/support";
import { useEffect, useState } from "react";

function getSupportTickets(state: ETicketState, page: number) {
	return makeFetch<SupportTicketsResponse>(`/api/private/mods/tickets?state=${state}&page=${page - 1}`);
}

export default function Support({ initial_tickets }: { initial_tickets: SupportTicketsResponse }) {
	const [state, setState] = useState<ETicketState>(ETicketState.OPEN);
	const [page, setPage] = useState(1);

	const [tickets, setTickets] = useState<SupportTicketsResponse | undefined>(initial_tickets);

	useEffect(() => {
		getSupportTickets(state, page).then(setTickets);
	}, [page, state]);

	return (
		<div>
			<p className="text-2xl">Support Tickets</p>
			<Dropdown
				aria-label="Filter by state"
				defaultSelectedKeys={["0"]}
				disallowEmptySelection
				className="mb-4 ml-auto"
				options={[
					{ key: "0", name: "Open" },
					{ key: "1", name: "Closed" },
					{ key: "2", name: "Answered" }
				]}
				onDropdownChange={value => setState(parseInt(value[0]))}
			/>

			{tickets?.tickets.length == 0 ? (
				<p className="w-full text-center text-lg text-gray-600 italic dark:text-gray-300">No tickets to show.</p>
			) : (
				<div className="flex flex-col gap-4">
					{tickets?.tickets.map(ticket => (
						<SupportTicketElement ticket={ticket.ticket} user={ticket.user} key={ticket.ticket._id} />
					))}
				</div>
			)}
			{(page > 1 || (tickets && tickets.count > MAX_TICKETS_RETURN)) && (
				<div className="mt-4 flex justify-center">
					<ItemPagination page={page} max_pages={Math.ceil(tickets!.count / MAX_TICKETS_RETURN)} onChange={setPage} />
				</div>
			)}
		</div>
	);
}
