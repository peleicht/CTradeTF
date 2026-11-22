import { SaleStatus } from ".";

export interface DisplayNotification {
	type:
		| "withdrawal"
		| "withdrawal_declined"
		| "offer_declined"
		| "deposit"
		| "buy"
		| "sale"
		| "review"
		| "promotion"
		| "demotion"
		| "error"
		| "event"
		| "support"
		| string;
	message: string;
	event_type?: SaleStatus;
}
export interface OutgoingNotification extends DisplayNotification {
	steam_id: string;
}
export interface INotification extends OutgoingNotification {
	read: boolean;
	createdAt: Date;
}
