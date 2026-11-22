import { ILog, InitLog } from "@/types";
import { Document, QueryFilter, InferSchemaType, Model, Schema, model } from "mongoose";
import ELogLevel from "@/types/enums/ELogLevel";
import "."; // ensure db connection is made

export interface LogsDocument extends ILog, Document {}
interface LogsModel extends Model<LogsDocument> {
	log(steam_id: string, type: string, value?: any, level?: ELogLevel): Promise<void>;
	logMany(logs: InitLog[]): Promise<void>;
	getRecentLogs(
		page: number,
		limit: number,
		steam_id?: string,
		type?: string,
		levels?: number[],
		show_system_logs?: boolean,
		start_time?: number,
		level?: ELogLevel
	): Promise<ILog[]>;
}

const LogsSchema = new Schema<LogsDocument, LogsModel>(
	{
		user: { type: String, required: true, index: true },
		type: { type: String, required: true },
		value: { type: String },
		timestamp: { type: Number, required: true, index: -1 },
		level: { type: Number, default: ELogLevel.INFO, enum: [ELogLevel.VERBOSE, ELogLevel.INFO, ELogLevel.WARN, ELogLevel.ERROR], required: true, index: true }
	},
	{
		timestamps: false,
		versionKey: false,
		capped: { size: 1e9 }
	}
);

LogsSchema.statics.log = async function (user: string, type: string, value?: any, level = ELogLevel.INFO) {
	const timestamp = Date.now();

	const s = valueToString(value);

	if (process.env.NODE_ENV === "development") console.log(`[${new Date(timestamp).toISOString()}] ${user} ${type} ${s || ""}`);

	await this.create({ user, type, value: s, timestamp, level });
};
LogsSchema.statics.logMany = async function (logs: InitLog[]) {
	const timestamp = Date.now();
	const docs = logs.map(log => ({ ...log, value: valueToString(log.value), timestamp, level: log.level || ELogLevel.INFO }));

	if (process.env.NODE_ENV === "development") {
		for (const log of logs) console.log(`[${new Date(timestamp).toISOString()}] ${log.user} ${log.type} ${log.value}`);
	}

	await this.insertMany(docs);
};
LogsSchema.statics.getRecentLogs = async function (
	page: number,
	limit: number,
	steam_id?: string,
	type?: string,
	levels?: ELogLevel[],
	show_system_logs?: boolean,
	start_time?: number
) {
	const match: QueryFilter<LogsDocument> = {};
	if (steam_id) {
		if (show_system_logs) match.user = { $in: [steam_id, "system", /^bot_/, "bot_system"] };
		else match.user = steam_id;
	} else {
		if (!show_system_logs) match.user = { $nin: ["system", /^bot_/, "bot_system"] };
	}
	if (type) match.type = type;
	if (levels?.length) match.level = { $in: levels };
	if (start_time) match.timestamp = { $lte: start_time };

	if (!steam_id && !type && !start_time && (levels?.includes(ELogLevel.INFO) || levels?.includes(ELogLevel.VERBOSE))) {
		match.timestamp = { $gte: Date.now() - 1000 * 60 * 60 * 12 * (page + 1) }; // optimize for recent logs to reduce scanned docs
	}

	return await this.find(match, { _id: 0 })
		.sort({ timestamp: -1 })
		.skip(page * limit)
		.limit(limit)
		.lean();
};

let Logs: LogsModel;
try {
	Logs = model<LogsDocument, LogsModel>("Logs");
} catch {
	Logs = model<LogsDocument, LogsModel>("Logs", LogsSchema);
}

export default Logs;
export type LogsType = InferSchemaType<typeof LogsSchema>;

function valueToString(value: any) {
	if (value == undefined) return undefined;
	if (value instanceof Error) return value.message;
	if (typeof value === "object") return JSON.stringify(value);
	return String(value);
}
