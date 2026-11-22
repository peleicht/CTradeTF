import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import { IItem } from "./MongoItem";
import "."; // ensure db connection is made

export interface LostItemDocument extends IItem, Document {}
interface LostItemModel extends Model<LostItemDocument> {
	addLostItems(items: IItem[]): Promise<void>;
}

const lostItemSchema: Schema<LostItemDocument> = new Schema(
	{
		full_name: {
			type: String,
			required: true
		},
		steam_id: {
			type: String,
			required: true
		},
		bot_id: {
			type: Number,
			required: true
		},
		sku: {
			type: String,
			required: true
		},
		item: {
			type: Object,
			required: true
		},
		cents: {
			type: Number,
			default: 0
		},
		pricing_group: Number,
		pending: {
			type: new Schema(
				{
					type: { type: String, required: true },
					previous_cents: { type: Number, required: true }
				},
				{ _id: false }
			)
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

lostItemSchema.statics.addLostItems = async function (items: IItem[]) {
	await this.insertMany(items);
};

let LostItem: LostItemModel;
try {
	LostItem = model("LostItem") as unknown as LostItemModel; //nextjs hot reload might already have created the model
} catch (e) {
	LostItem = model<LostItemDocument, LostItemModel>("LostItem", lostItemSchema);
}
export default LostItem;
export type LostItemsType = InferSchemaType<typeof lostItemSchema>;
