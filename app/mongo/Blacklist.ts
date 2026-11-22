import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

interface IBlacklist {
	steam_id: string;
}

export interface BlacklistDocument extends IBlacklist, Document {}
interface BlacklistModel extends Model<BlacklistDocument> {
	addBlacklisted(steam_id: string): Promise<BlacklistDocument>;
	getBlacklisted(steam_id: string): Promise<BlacklistDocument | undefined>;
	removeBlacklisted(steam_id: string): Promise<void>;
}

const BlacklistSchema = new Schema<BlacklistDocument, BlacklistModel>(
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

BlacklistSchema.statics.addBlacklisted = function (steam_id: string) {
	// only insert new blacklist if it doesn't already exist
	return Blacklist.findOneAndUpdate({ steam_id }, { steam_id }, { upsert: true, new: true });
};
BlacklistSchema.statics.getBlacklisted = function (steam_id: string) {
	return Blacklist.findOne({ steam_id });
};
BlacklistSchema.statics.removeBlacklisted = function (steam_id: string) {
	return Blacklist.deleteOne({ steam_id });
};

let Blacklist: BlacklistModel;
try {
	Blacklist = model<BlacklistDocument, BlacklistModel>("Blacklist");
} catch {
	Blacklist = model<BlacklistDocument, BlacklistModel>("Blacklist", BlacklistSchema);
}

export default Blacklist;
export type BlacklistType = InferSchemaType<typeof BlacklistSchema>;
