export type ConfigKey = "offer_key_price" | "sale_key_price" | "logs_last_viewed";
export interface IConfig {
	name: ConfigKey;
	value: any;
	configurable?: boolean;
}
