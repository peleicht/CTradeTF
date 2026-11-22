import { Document, InferSchemaType, Model, Schema, model } from "mongoose";
import "."; // ensure db connection is made
import { ConfigKey, IConfig } from "@/types";

export interface ConfigDocument extends IConfig, Document {}
interface ConfigModel extends Model<ConfigDocument> {
	getAllConfigs(): Promise<IConfig[]>;
	getAllNonSensitiveConfigs(): Promise<IConfig[]>;
	getConfig<T>(name: ConfigKey): Promise<T>;
	setConfig(name: ConfigKey, value: any): Promise<void>;
}

const ConfigSchema = new Schema<ConfigDocument, ConfigModel>(
	{
		name: { type: String, required: true, index: true, unique: true },
		value: { type: Schema.Types.Mixed, required: true },
		configurable: { type: Boolean, default: true }
	},
	{
		timestamps: true,
		versionKey: false
	}
);

ConfigSchema.statics.getAllConfigs = async function (): Promise<IConfig[]> {
	return await Config.find();
};
ConfigSchema.statics.getAllNonSensitiveConfigs = async function (): Promise<IConfig[]> {
	return await Config.find({ configurable: { $ne: false } });
};
ConfigSchema.statics.getConfig = async function <T>(name: ConfigKey): Promise<T> {
	const config = await Config.findOne({ name });
	if (!config && required_configs.find(c => c.name === name)) {
		await init();
		return Config.getConfig(name);
	}
	return config?.value as T;
};
ConfigSchema.statics.setConfig = async function (name: ConfigKey, value: any): Promise<void> {
	await Config.updateOne({ name }, { $set: { value } }, { upsert: true });
};

let Config: ConfigModel;
try {
	Config = model<ConfigDocument, ConfigModel>("Config");
} catch {
	Config = model<ConfigDocument, ConfigModel>("Config", ConfigSchema);
}

export default Config;
export type ConfigType = InferSchemaType<typeof ConfigSchema>;

// init configs with default values if they don't exist
const required_configs: IConfig[] = [
	{ name: "offer_key_price", value: 150 },
	{ name: "sale_key_price", value: 160 },
	{ name: "logs_last_viewed", value: 0, configurable: false }
];
async function init() {
	const configs = await Config.getAllConfigs();
	for (let config of required_configs) {
		const val = configs.find(c => c.name === config.name);
		if (!val) await Config.updateOne({ name: config.name }, { $setOnInsert: config }, { upsert: true });
	}
}
