import { DAY } from "@/api/config";
import { RETURN_TRANSACTIONS_COUNT } from "@/lib/shared/config";
import { DailyPayoutInfo, IPayout, PayoutMethod, PayoutStatus, payout_methods } from "@/types/payout";
import { Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import "."; // ensure db connection is made

export interface PayoutDocument extends IPayout, Document<any> {
	toDisplayJSON(): Omit<IPayout, "_id" | "third_party_fee" | "data"> & { id: string };
}
interface PayoutModel extends Model<PayoutDocument> {
	search(
		steam_id?: string,
		methods?: string[],
		status?: PayoutStatus[],
		min_amount?: number,
		max_amount?: number,
		timestamp?: number,
		page?: number,
		limit?: number
	): Promise<IPayout[]>;
	getDailyPayoutInfo(
		days: number,
		steam_id?: string,
		methods?: string[],
		status?: PayoutStatus[],
		min_amount?: number,
		max_amount?: number
	): Promise<DailyPayoutInfo[]>;
}

const PayoutSchema = new Schema<PayoutDocument, PayoutModel>(
	{
		steam_id: { type: String, required: true, index: true },
		email: String,
		amount: { type: Number, required: true },
		currency: { type: String, default: "USD" },
		fee: { type: Number, required: true },
		third_party_fee: { type: Number, required: false },
		method: { type: String, required: true, enum: payout_methods },
		timestamp: { type: Number, required: true },
		status: {
			type: Number,
			default: PayoutStatus.PENDING,
			index: true
		},
		info: {
			type: {
				paypal_email: String,
				crypto_currency: String,
				crypto_network: String,
				crypto_address: String,
				converted_currency_estimate: Number,
				fee_estimate: Number,
				tx_hash: String
			},
			_id: false,
			required: false
		},
		data: { type: Schema.Types.Mixed, default: {} },
		locked: Boolean,
		from_ip_address: String
	},
	{
		timestamps: false,
		versionKey: false
	}
);

PayoutSchema.methods.toDisplayJSON = function () {
	const payout = this.toJSON();
	payout.id = payout._id.toString(); // ensure id is a string for the client
	delete payout._id;
	delete payout.third_party_fee;
	delete payout.data;
	return payout;
};

PayoutSchema.statics.search = async function (
	steam_id?: string,
	methods?: string[],
	status?: PayoutStatus[],
	min_amount?: number,
	max_amount?: number,
	timestamp?: number,
	page = 0,
	limit = RETURN_TRANSACTIONS_COUNT
) {
	const query: QueryFilter<PayoutDocument> = {};
	if (steam_id) query.steam_id = steam_id;
	if (methods) query.method = { $in: methods as PayoutMethod[] };
	if (status) query.status = { $in: status };
	if (min_amount) query.amount = { $gte: min_amount };
	if (max_amount) {
		if (!query.amount) query.amount = {};
		// @ts-ignore
		query.amount.$lte = max_amount;
	}
	if (timestamp) query.timestamp = { $lte: timestamp };

	const skip = page * limit;

	return await this.aggregate([
		{ $match: query },
		{ $sort: { timestamp: -1 } },
		{ $skip: skip },
		{ $limit: limit },
		{
			$project: {
				_id: 0,
				data: 0
			}
		}
	]);
};

PayoutSchema.statics.getDailyPayoutInfo = async function (
	days: number,
	steam_id?: string,
	methods?: string[],
	status?: PayoutStatus[],
	min_amount?: number,
	max_amount?: number
): Promise<DailyPayoutInfo[]> {
	const query: QueryFilter<PayoutDocument> = { timestamp: { $gte: Date.now() - days * DAY } };
	if (steam_id) query.steam_id = steam_id;
	if (methods?.length) query.method = { $in: methods as PayoutMethod[] };
	if (status?.length) query.status = { $in: status };
	if (min_amount) query.amount = { $gte: min_amount };
	if (max_amount) {
		if (!query.amount) query.amount = {};
		// @ts-ignore
		query.amount.$lte = max_amount;
	}

	const stages: PipelineStage[] = [
		{ $match: query },
		{
			$group: {
				_id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$timestamp" } } },
				count: { $sum: 1 },
				amount: { $sum: "$amount" },
				fees: { $sum: "$fee" },
				third_party_fees: { $sum: "$third_party_fee" }
			}
		},
		{ $sort: { _id: 1 } },
		{
			$project: {
				_id: 0,
				date: "$_id",
				count: 1,
				amount: 1,
				fees: 1,
				third_party_fees: 1
			}
		}
	];

	return await this.aggregate(stages);
};

let Payout: PayoutModel;
try {
	Payout = model<PayoutDocument, PayoutModel>("Payout");
} catch {
	Payout = model<PayoutDocument, PayoutModel>("Payout", PayoutSchema);
}

export default Payout;
export type PayoutType = InferSchemaType<typeof PayoutSchema>;
