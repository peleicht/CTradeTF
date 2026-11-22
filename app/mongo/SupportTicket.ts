import { MAX_TICKETS_RETURN } from "@/api/config";
import ETicketState from "@/types/enums/ETicketState";
import { ISupportTicket, SupportTicketsResponse } from "@/types/support";
import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

export interface SupportTicketDocument extends ISupportTicket, Document<any> {}
interface SupportTicketModel extends Model<SupportTicketDocument> {
	getSupportTicket(_id: string): Promise<SupportTicketDocument | undefined>;
	getSupportTickets(steam_id: string): Promise<SupportTicketDocument[]>;
	getStateSupportTickets(state: ETicketState, page: number, limit: number): Promise<SupportTicketsResponse>;
	getOpenTicketsCount(): Promise<number>;
	addSupportTicket(steam_id: string, title: string, message: string): Promise<SupportTicketDocument>;
	addMessage(_id: string, steam_id: string, message: string): Promise<void>;
	updateState(_id: string, status: ETicketState): Promise<void>;
	assignTo(steam_id: string, assigned_to: string): Promise<void>;
}

const SupportTicketSchema = new Schema<SupportTicketDocument, SupportTicketModel>(
	{
		steam_id: {
			type: String,
			required: true
		},
		messages: [
			{
				steam_id: {
					type: String,
					required: true
				},
				message: {
					type: String,
					required: true
				},
				timestamp: {
					type: Number,
					required: true
				},
				_id: false
			}
		],
		title: {
			type: String,
			required: true
		},
		state: {
			type: Number,
			default: ETicketState.OPEN
		},
		assigned_to: {
			type: String
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

SupportTicketSchema.statics.getSupportTicket = async function (_id: string) {
	return this.findOne({ _id });
};
SupportTicketSchema.statics.getSupportTickets = async function (steam_id: string) {
	return this.find({ steam_id }).limit(MAX_TICKETS_RETURN).lean();
};
SupportTicketSchema.statics.getStateSupportTickets = async function (state: ETicketState, page: number, limit: number) {
	const tickets = await this.aggregate([
		{ $match: { state } },
		{
			$group: {
				_id: null,
				count: { $sum: 1 },
				tickets: { $push: "$$ROOT" }
			}
		},
		{
			$project: {
				count: 1,
				tickets: { $reverseArray: "$tickets" }
			}
		},
		{
			$project: {
				count: 1,
				tickets: { $slice: ["$tickets", page * limit, limit] }
			}
		},
		{
			$lookup: {
				from: "users",
				localField: "tickets.steam_id",
				foreignField: "steam_id",
				as: "users"
			}
		}
	]);

	if (!tickets[0]) return { tickets: [], count: 0 };

	const mapped_tickets = tickets[0].tickets.map((ticket: any) => {
		const user = tickets[0].users.find((user: any) => user.steam_id == ticket.steam_id);
		delete user._id;
		ticket._id = ticket._id.toString();
		return { ticket, user };
	});

	return {
		tickets: mapped_tickets,
		count: tickets[0].count
	};
};
SupportTicketSchema.statics.getOpenTicketsCount = async function () {
	return this.countDocuments({ state: ETicketState.OPEN });
};
SupportTicketSchema.statics.addSupportTicket = async function (steam_id: string, title: string, message: string) {
	const ticket = new SupportTicket({
		steam_id,
		messages: [{ steam_id, message, timestamp: Date.now() }],
		title
	});
	await ticket.save();

	return ticket;
};
SupportTicketSchema.statics.addMessage = async function (_id: string, steam_id: string, message: string) {
	const ticket = await this.getSupportTicket(_id);
	if (!ticket) throw "Ticket not found";
	if (ticket.state == ETicketState.CLOSED) throw "Ticket is closed";

	ticket.messages.push({ steam_id, message, timestamp: Date.now() });
	await ticket.save();
};
SupportTicketSchema.statics.updateState = async function (_id: string, state: ETicketState) {
	const ticket = await this.getSupportTicket(_id);
	if (!ticket) throw "Ticket not found";

	ticket.state = state;
	await ticket.save();
};
SupportTicketSchema.statics.assignTo = async function (_id: string, assign_to: string) {
	const ticket = await this.getSupportTicket(_id);
	if (!ticket) throw "Ticket not found";

	ticket.assigned_to = assign_to;
	await ticket.save();
};

let SupportTicket: SupportTicketModel;
try {
	SupportTicket = model<SupportTicketDocument, SupportTicketModel>("SupportTicket");
} catch {
	SupportTicket = model<SupportTicketDocument, SupportTicketModel>("SupportTicket", SupportTicketSchema);
}

export default SupportTicket;
export type SupportTicketType = InferSchemaType<typeof SupportTicketSchema>;
