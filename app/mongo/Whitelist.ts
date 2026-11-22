import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

interface IWhitelist {
	steam_id: string;
}

export interface WhitelistDocument extends IWhitelist, Document {}
interface WhitelistModel extends Model<WhitelistDocument> {
	getWhitelisted(steam_id: string): Promise<WhitelistDocument | undefined>;
}

const WhitelistSchema = new Schema<WhitelistDocument, WhitelistModel>(
	{
		steam_id: {
			type: String,
			required: true,
			index: true
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

WhitelistSchema.statics.getWhitelisted = function (steam_id: string) {
	return Whitelist.findOne({ steam_id });
};

let Whitelist: WhitelistModel;
try {
	Whitelist = model<WhitelistDocument, WhitelistModel>("Whitelist");
} catch {
	Whitelist = model<WhitelistDocument, WhitelistModel>("Whitelist", WhitelistSchema);
}

export default Whitelist;
export type WhitelistType = InferSchemaType<typeof WhitelistSchema>;
