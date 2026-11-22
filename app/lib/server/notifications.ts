import { OutgoingNotification } from "@/types";
import { notificationDomain } from "../shared/util";
import Logs from "@/mongo/Logs";
import Notification from "@/mongo/Notification";
import ELogLevel from "@/types/enums/ELogLevel";

export default async function sendNotification(data: OutgoingNotification) {
	try {
		if (data.type != "event") Notification.addNotification(data).catch();

		const resp = await fetch(`${notificationDomain(false)}/notify`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.WEBSOCKET_SECRET}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify(data)
		});

		if (!resp.ok) {
			if (resp.status != 404 && resp.status != 500) Logs.log("system", "notification_fail", data.steam_id + " " + data.type + " " + resp.status, ELogLevel.WARN);
			return false;
		}
	} catch (err) {
		// Logs.log("system", "notification_fail_send", data.steam_id + " " + data.type + " " + err, ELogLevel.VERBOSE);
		return false;
	}

	return true;
}
