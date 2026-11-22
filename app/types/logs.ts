import ELogLevel from "./enums/ELogLevel";

export interface ILog {
	user: string; // steam_id
	type: string;
	value?: string;
	timestamp: number;
	level: ELogLevel;
}
export interface LogsResponse {
	logs: ILog[];
	last_viewed: number;
}
export type InitLog = Omit<ILog, "timestamp"> & {
	value?: any;
};
