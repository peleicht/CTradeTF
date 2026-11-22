import { DAY } from "@/api/config";
import { Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import "."; // ensure db connection is made

export interface DailyBatchFeeInfo {
	date: string;
	third_party_fees: number;
}

interface IInternalTransfer {
	type: EInternalTransferType; // origin-destination, e.g. mercury-kraken
	cents: number; // in USD cents
	fee_cents?: number; // third-party fees for this batch (e.g. wire fees)
	currency: string;
	status: EInternalTransferStatus;
	sent_at: number; // timestamp of when the transfer was sent
	details?: any;
}
export type EInternalTransferStatus = "pending" | "sent" | "success" | "failed";
export enum EInternalTransferType {
	PAYPAL_BANK = "paypal-bank",
	STRIPE_BANK = "stripe-bank",
	BANK_KRAKEN = "bank-kraken",
	KRAKEN_COINBASE = "kraken-coinbase"
}

export interface InternalTransferDocument extends IInternalTransfer, Document {}
interface InternalTransferModel extends Model<InternalTransferDocument> {
	getDailyBatchFees(days: number): Promise<DailyBatchFeeInfo[]>;
}

const InternalTransferSchema = new Schema<InternalTransferDocument, InternalTransferModel>(
	{
		type: {
			type: String,
			required: true,
			index: true
		},
		cents: {
			type: Number,
			required: true
		},
		fee_cents: {
			type: Number,
			default: 0
		},
		currency: {
			type: String,
			default: "USD"
		},
		status: {
			type: String,
			default: "sent",
			index: true
		},
		sent_at: {
			type: Number,
			default: Date.now()
		},
		details: Schema.Types.Mixed
	},
	{
		timestamps: true,
		versionKey: false
	}
);

InternalTransferSchema.statics.getDailyBatchFees = async function (days: number): Promise<DailyBatchFeeInfo[]> {
	const query: QueryFilter<InternalTransferDocument> = {
		sent_at: { $gte: Date.now() - days * DAY },
		fee_cents: { $gt: 0 },
		type: { $in: [EInternalTransferType.BANK_KRAKEN, EInternalTransferType.KRAKEN_COINBASE] }
	};

	const stages: PipelineStage[] = [
		{ $match: query },
		{
			$group: {
				_id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$sent_at" } } },
				third_party_fees: { $sum: "$fee_cents" }
			}
		},
		{ $sort: { _id: 1 } },
		{
			$project: {
				_id: 0,
				date: "$_id",
				third_party_fees: 1
			}
		}
	];

	return await this.aggregate(stages);
};

let InternalTransfer: InternalTransferModel;
try {
	InternalTransfer = model<InternalTransferDocument, InternalTransferModel>("InternalTransfer");
} catch {
	InternalTransfer = model<InternalTransferDocument, InternalTransferModel>("InternalTransfer", InternalTransferSchema);
}

export default InternalTransfer;
export type InternalTransferType = InferSchemaType<typeof InternalTransferSchema>;
