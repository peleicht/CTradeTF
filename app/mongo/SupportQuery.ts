import ESupportQueryCategory from "@/types/enums/ESupportQueryCategory";
import { ISupportQuery } from "@/types/support";
import { isSupportQueryCategory } from "@/lib/shared/supportQuery";
import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made

interface SupportQueryFields {
	category: ESupportQueryCategory;
	question: string;
	response: string;
	created_by: string;
	updated_by?: string;
	createdAt: Date;
	updatedAt: Date;
}

export interface SupportQueryDocument extends SupportQueryFields, Document {}

interface SupportQueryModel extends Model<SupportQueryDocument> {
	getAllQueries(): Promise<(SupportQueryFields & { _id: unknown })[]>;
	getQuery(_id: string): Promise<SupportQueryDocument | null>;
	addQuery(category: ESupportQueryCategory, question: string, response: string, created_by: string): Promise<SupportQueryDocument>;
	updateQuery(
		_id: string,
		category: ESupportQueryCategory,
		question: string,
		response: string,
		updated_by: string
	): Promise<SupportQueryDocument | null>;
	deleteQuery(_id: string): Promise<boolean>;
}

const SupportQuerySchema = new Schema<SupportQueryDocument, SupportQueryModel>(
	{
		category: {
			type: String,
			enum: Object.values(ESupportQueryCategory),
			required: true,
			index: true
		},
		question: {
			type: String,
			required: true,
			trim: true
		},
		response: {
			type: String,
			required: true,
			trim: true
		},
		created_by: {
			type: String,
			required: true
		},
		updated_by: {
			type: String
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);

SupportQuerySchema.statics.getAllQueries = function () {
	return this.find().sort({ category: 1, question: 1 }).lean<SupportQueryFields & { _id: unknown }[]>();
};

SupportQuerySchema.statics.getQuery = function (_id: string) {
	return this.findById(_id);
};

SupportQuerySchema.statics.addQuery = function (category: ESupportQueryCategory, question: string, response: string, created_by: string) {
	return this.create({ category, question, response, created_by });
};

SupportQuerySchema.statics.updateQuery = async function (
	_id: string,
	category: ESupportQueryCategory,
	question: string,
	response: string,
	updated_by: string
) {
	return this.findByIdAndUpdate(_id, { category, question, response, updated_by }, { new: true });
};

SupportQuerySchema.statics.deleteQuery = async function (_id: string) {
	const result = await this.deleteOne({ _id });
	return result.deletedCount === 1;
};

let SupportQuery: SupportQueryModel;
try {
	SupportQuery = model<SupportQueryDocument, SupportQueryModel>("SupportQuery");
} catch {
	SupportQuery = model<SupportQueryDocument, SupportQueryModel>("SupportQuery", SupportQuerySchema);
}

export default SupportQuery;
export type SupportQueryType = InferSchemaType<typeof SupportQuerySchema>;

export function serializeSupportQuery(query: SupportQueryDocument | SupportQueryFields & { _id: unknown }): ISupportQuery {
	const doc = "toObject" in query && typeof (query as SupportQueryDocument).toObject === "function" ? (query as SupportQueryDocument).toObject() : query;
	const raw = doc as SupportQueryFields & { _id: unknown };

	return {
		_id: String(raw._id),
		category: isSupportQueryCategory(String(raw.category)) ? raw.category : ESupportQueryCategory.OTHER,
		question: raw.question,
		response: raw.response,
		created_by: raw.created_by,
		updated_by: raw.updated_by,
		createdAt: new Date(raw.createdAt).toISOString(),
		updatedAt: new Date(raw.updatedAt).toISOString()
	};
}
