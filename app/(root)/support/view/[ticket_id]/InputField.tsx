"use client";

import { IoMdSend } from "react-icons/io";
import { addTicketMessage } from "./actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { showNotificationError } from "@/lib/client";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useState, type RefObject } from "react";

export default function InputField({
	ticket_id,
	message,
	setMessage,
	textareaRef
}: {
	ticket_id: string;
	message: string;
	setMessage: (message: string) => void;
	textareaRef?: RefObject<HTMLTextAreaElement | null>;
}) {
	const [sending, setSending] = useState(false);

	async function sendMessage() {
		const to_send = message.trim();
		if (!to_send || sending) return;

		setMessage("");
		setSending(true);
		try {
			const success = await addTicketMessage(ticket_id, to_send);
			if (success === false) {
				setMessage(to_send);
				showNotificationError("Failed to send message. Please try again.");
			}
		} catch (err) {
			if (isRedirectError(err)) throw err;
			setMessage(to_send);
			showNotificationError("Failed to send message. Please try again.");
		} finally {
			setSending(false);
		}
	}

	return (
		<div className="mt-3 flex w-full flex-row items-end gap-2">
			<Textarea
				ref={textareaRef}
				placeholder="New Message"
				name="message"
				rows={2}
				className="min-h-20 flex-1"
				value={message}
				disabled={sending}
				onChange={e => setMessage(e.target.value)}
			/>
			<Button type="submit" disabled={sending || !message.trim()} onClick={sendMessage}>
				{sending ? <Spinner data-icon="inline-start" /> : undefined}
				Send
				<IoMdSend data-icon="inline-end" />
			</Button>
		</div>
	);
}
