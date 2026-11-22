"use client";

import ETicketState from "@/types/enums/ETicketState";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { updateTicketState } from "../actions";
import { BiLockAlt } from "react-icons/bi";
import { useState } from "react";
import { showNotificationError } from "@/lib/client";

export default function CloseButton({ ticket_id }: { ticket_id: string }) {
	const [clicked, setClicked] = useState(false);

	return (
		<Button disabled={clicked} onClick={doClose}>
			{clicked ? <Spinner data-icon="inline-start" /> : undefined}
			Close
			<BiLockAlt data-icon="inline-end" />
		</Button>
	);

	async function doClose() {
		setClicked(true);

		try {
			await updateTicketState(ticket_id, ETicketState.CLOSED);
		} catch (err) {
			console.error(err);
			showNotificationError("An error occured.");
		}

		setClicked(false);
	}
}
