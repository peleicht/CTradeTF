"use client";

import { isClient, parseNotification, showNotification } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { notificationDomain } from "@/lib/shared/util";
import { DisplayNotification, INotification, PersonalUserInfo } from "@/types";
import { MutableRefObject, createContext, useContext, useEffect, useRef, useState } from "react";
import { Toaster } from "react-hot-toast";
import { useBannerContext, useUserContext } from ".";
import ERoles from "@/types/enums/ERoles";
import { MAX_NOTIFICATIONS } from "@/lib/shared/config";
import { hasRole } from "@/lib/shared/user";

let is_socket_open = false;

export interface NotificationContextProps {
	notifications: INotification[];
	addNotification: (notification: INotification) => void;
	updateNotifications: () => Promise<void>;
	setAllRead: () => Promise<void>;
	onEvent: (notification: (notification: DisplayNotification) => void) => number;
	removeEvent: (id: number) => void;
}

const NotificationContext = createContext<NotificationContextProps>(undefined!);
export function NotificationProvider({ children }: any) {
	const { user, updateUser } = useUserContext();
	const { banners, makeUserBanners } = useBannerContext();

	const prev_notifications = useRef<INotification[]>([]); // preserve notifications between renders
	const [notifications, setNotifications] = useState<INotification[]>([]);

	const notification_actions_ref = useRef<{ id: number; action: (notification: DisplayNotification) => void }[]>([]);

	useEffect(() => {
		prev_notifications.current = notifications;
	}, [notifications]);

	useEffect(() => {
		updateNotifications();
		openSocket();
	}, []);

	return (
		<NotificationContext.Provider value={{ notifications, addNotification, updateNotifications, onEvent, removeEvent, setAllRead }}>
			<Toaster position="bottom-right" />
			{children}
		</NotificationContext.Provider>
	);

	function addNotification(notification: INotification) {
		const new_notifications = [notification, ...prev_notifications.current].slice(0, MAX_NOTIFICATIONS);
		setNotifications(new_notifications);
	}
	async function updateNotifications() {
		if (!user || process.env.MAINTENANCE == "1") return;

		const nots = await makeFetch<INotification[]>(`/api/private/user/notifications`, { next: { revalidate: 60 } });
		if (nots) {
			const different = nots.length != prev_notifications.current.length || nots.some((n, i) => n.message != prev_notifications.current[i].message);
			if (different) setNotifications(nots);
		}
	}
	async function setAllRead() {
		if (notifications.some(n => !n.read)) {
			const updated = notifications.map(n => ({ ...n, read: true }));
			setNotifications(updated);

			await makeFetch(`/api/private/user/notifications`, { method: "POST" });
		}
	}
	function onEvent(action: (notification: DisplayNotification) => void) {
		let id = 0;
		if (notification_actions_ref.current.length > 0) id = notification_actions_ref.current[notification_actions_ref.current.length - 1].id + 1;

		notification_actions_ref.current.push({
			id,
			action
		});

		return id;
	}
	function removeEvent(id: number) {
		const index = notification_actions_ref.current.findIndex(a => a.id == id);
		if (index != -1) notification_actions_ref.current.splice(index, 1);
	}

	function openSocket() {
		if (isClient() && user && !is_socket_open && process.env.MAINTENANCE != "1") {
			const socket = new WebSocket(notificationDomain(true)); //TODO add auto reconnect
			onSocketOpen(socket, updateUser, addNotification, notification_actions_ref);
			is_socket_open = true;
		}
	}

	function onSocketOpen(
		socket: WebSocket,
		updateUser: () => Promise<PersonalUserInfo | undefined>,
		addNotification: (notification: any) => void,
		notification_actions: MutableRefObject<
			{
				id: number;
				action: (notification: DisplayNotification) => void;
			}[]
		>
	) {
		socket.addEventListener("message", onSocketMessage);
		socket.addEventListener("close", onSocketClose);
		socket.addEventListener("error", onSocketError);

		const pings = setInterval(() => {
			// ping
			if (socket.readyState === socket.OPEN) {
				socket.send("");
			}
		}, 29000);

		function onSocketMessage(event: MessageEvent) {
			const notification = parseNotification(event.data);

			if (notification.type == "event") {
				for (let action of notification_actions.current) {
					action.action(notification);
				}
				return;
			}

			showNotification(event.data);

			addNotification(notification);
			if (notification.type == "buy" || notification.type == "sale" || notification.type == "promotion" || notification.type == "demotion") {
				updateUser();
			}
			if (!hasRole(user, ERoles.SELLER) && notification.type == "withdrawal_declined") {
				// show banner for withdrawing items if necessary
				(async () => {
					const new_user = await updateUser();
					makeUserBanners(banners, new_user);
				})();
			}
		}
		function onSocketClose() {
			console.log("Websocket closed");
			onCloseSocket(socket);
		}
		function onSocketError(err: Event) {
			console.log("Websocket error");
			console.log(err);
			//showNotificationError("Websocket error");
			onCloseSocket(socket);
			clearInterval(pings);
		}
		function onCloseSocket(socket: WebSocket) {
			socket.removeEventListener("message", onSocketMessage);
			socket.removeEventListener("close", onSocketClose);
			socket.removeEventListener("error", onSocketError);
			is_socket_open = false;
		}
	}
}

export function useNotificationContext(): NotificationContextProps {
	const context = useContext(NotificationContext);

	if (typeof context === "undefined") {
		throw "useNotificationContext should be used within the NotificationContext provider!";
	}

	return context;
}
