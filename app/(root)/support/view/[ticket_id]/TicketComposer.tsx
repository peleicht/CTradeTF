"use client";

import { ISupportQuery } from "@/types/support";
import { createContext, useContext, useRef, useState, type ReactNode, type RefObject } from "react";
import { CardFooter } from "@/components/ui/card";
import InputField from "./InputField";
import SupportAgentFAQ from "./components/SupportAgentFAQ";

type TicketComposerContextValue = {
	message: string;
	setMessage: (message: string) => void;
	textarea_ref: RefObject<HTMLTextAreaElement | null>;
};

const TicketComposerContext = createContext<TicketComposerContextValue | null>(null);

export function useTicketComposer() {
	const context = useContext(TicketComposerContext);
	if (!context) throw new Error("useTicketComposer must be used within TicketComposerProvider");
	return context;
}

export function TicketComposerProvider({ children }: { children: ReactNode }) {
	const [message, setMessage] = useState("");
	const textarea_ref = useRef<HTMLTextAreaElement | null>(null);
	return <TicketComposerContext.Provider value={{ message, setMessage, textarea_ref }}>{children}</TicketComposerContext.Provider>;
}

export function TicketReplyFooter({ ticket_id }: { ticket_id: string }) {
	const { message, setMessage, textarea_ref } = useTicketComposer();

	return (
		<CardFooter className="flex flex-col bg-transparent pt-0">
			<InputField ticket_id={ticket_id} message={message} setMessage={setMessage} textareaRef={textarea_ref} />
		</CardFooter>
	);
}

export function TicketAgentFaq({ queries }: { queries: ISupportQuery[] }) {
	const { setMessage, textarea_ref } = useTicketComposer();

	function insertAnswer(answer: string) {
		setMessage(answer);
		requestAnimationFrame(() => {
			textarea_ref.current?.focus();
			textarea_ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
		});
	}

	return (
		<div className="mt-8">
			<SupportAgentFAQ initial_queries={queries} onInsertAnswer={insertAnswer} />
		</div>
	);
}
