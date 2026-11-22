import { cssVar } from "@/lib/client/css-vars";
import { DisplayNotification } from "@/types";
import toast from "react-hot-toast";

const error_notifications: DisplayNotification["type"][] = ["error", "withdrawal_declined", "offer_declined"];

export function parseNotification(text: string): DisplayNotification {
	return JSON.parse(text);
}
export function showNotification(input: string | DisplayNotification): void {
	let text = typeof input == "string" ? input : input.message;
	if (text.startsWith("{")) {
		const notification = parseNotification(text);
		text = notification.message;

		if (error_notifications.includes(notification.type)) {
			showNotificationError(text);
			return;
		}
	}

	console.log(`[NOTIFICATION] ${text}`);

	toast.success(text, {
		style: {
			border: "2px solid " + cssVar("primary"),
			padding: "6px"
		},
		iconTheme: {
			primary: cssVar("primary"),
			secondary: cssVar("secondary")
		},
		position: "bottom-right",
		duration: 6000
	});
}
export function showNotificationError(text: string) {
	console.log(`[NOTIFICATION] ${text}`);

	toast.error(text, {
		style: {
			border: "2px solid " + cssVar("primary"),
			padding: "6px"
		},
		iconTheme: {
			primary: cssVar("primary"),
			secondary: cssVar("secondary")
		},
		position: "bottom-right",
		duration: 8000
	});
}
