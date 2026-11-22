import ETicketState from "./enums/ETicketState";
import ESupportQueryCategory from "./enums/ESupportQueryCategory";
import { UserDocument } from "@/mongo/User";

export interface SupportMessage {
	steam_id: string;
	message: string;
	timestamp: number;
}
export interface ISupportTicket {
	_id: any;
	steam_id: string;
	messages: SupportMessage[];
	title: string;
	state: ETicketState;
	assigned_to?: string;
	createdAt: Date;
	updatedAt: Date;
}
export interface SupportTicketsResponse {
	tickets: {
		ticket: ISupportTicket;
		user: UserDocument;
	}[];
	count: number;
}

export interface ISupportQuery {
	_id: string;
	category: ESupportQueryCategory;
	question: string;
	response: string;
	created_by: string;
	updated_by?: string;
	createdAt: string;
	updatedAt: string;
}
