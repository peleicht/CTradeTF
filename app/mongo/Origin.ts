import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

interface IOrigin {
	origin: string;
	amount: number;
}

export interface OriginDocument extends IOrigin, Document {}
interface OriginModel extends Model<OriginDocument> {
	incrementOrigin(origin: string): Promise<void>;
}

const OriginSchema = new Schema<OriginDocument, OriginModel>(
	{
		origin: {
			type: String,
			required: true,
			index: true
		},
		amount: {
			type: Number,
			required: true,
			default: 0
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

OriginSchema.statics.incrementOrigin = async function (origin: string) {
	await this.updateOne({ origin }, { $inc: { amount: 1 } }, { upsert: true });
};

let Origin: OriginModel;
try {
	Origin = model<OriginDocument, OriginModel>("Origin");
} catch {
	Origin = model<OriginDocument, OriginModel>("Origin", OriginSchema);
}

export default Origin;
export type OriginType = InferSchemaType<typeof OriginSchema>;
