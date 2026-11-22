import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import { writeFile, readFile, readFileSync } from "fs";

const cache = {} as any;

const item_dir = process.cwd() + "/app/item";

/**
 * Imports a json file from /data
 */
export function importJSON(file: string) {
	try {
		if (cache[file]) return cache[file];
		const data = readFileSync(item_dir + file);
		const parsed_data = JSON.parse(data.toString());
		cache[file] = parsed_data;
		return parsed_data;
	} catch (err) {
		return {};
	}
}
export async function importJSONAsync(file: string): Promise<any> {
	return new Promise(res => {
		readFile(item_dir + file, (err, data) => {
			if (err) res({});
			else {
				const parsed_data = JSON.parse(data.toString());
				cache[file] = parsed_data;
				res(parsed_data);
			}
		});
	});
}

/**
 * Safely writes files to /data (or /enums if target starts with E).
 * @param data
 * @param target File Name before the .
 * @param fancy Makes the file more readable, but bigger. Default true.
 * @returns success
 */
export async function saveFile(data: string | any, target: string, fancy = true): Promise<boolean> {
	if (!(data instanceof String)) {
		if (fancy) data = JSON.stringify(data, null, 4);
		else data = JSON.stringify(data);
	}

	const target_dir = target.startsWith("E") ? "/shared/enums/" : "/server/data/";
	const path = item_dir + target_dir + target + ".json";

	return new Promise(res => {
		writeFile(path, data, err => {
			if (err) {
				Logs.log("system", "save_file_error", target + ": " + err, ELogLevel.ERROR);
				res(false);
			}

			res(true);
		});
	});
}
