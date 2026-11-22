import SchemaManager, { Schema } from "@peleicht/tf2-schema";
import { ParsedSchema, Enum, NumEnum, ItemType } from "../../shared/types";
import { global_info, normalizeName } from "../Item";
import { importJSON, importJSONAsync, saveFile } from "./io";
import EGrades from "@/item/shared/enums/EGrades";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";

const parsed_schema = importJSON("/server/data/parsed_schema.json") as ParsedSchema;
const parsed_schema_names = importJSON("/server/data/parsed_schema_names.json") as ParsedSchema;
const parsed_schema_norm_names = importJSON("/server/data/parsed_schema_norm_names.json") as ParsedSchema;
const promos = importJSON("/server/data/promos.json") as NumEnum;

let schema_listener_set = false;
export async function makeSchema(steam_api_key: string): Promise<Schema> {
	const schemaManager = new SchemaManager({ apiKey: steam_api_key, updateTime: -1 });

	if (!schema_listener_set) {
		schema_listener_set = true;
		schemaManager.on("schema", (schema: Schema) => {
			if (!isSameSchema(parsed_schema, schema)) saveFile(schema, "schema", false);
		});
	}

	try {
		await schemaManager.init();
	} catch (err) {
		Logs.log("system", "fetch_schema_error", err, ELogLevel.ERROR);

		useBackupSchema();
	}

	Logs.log("system", "fetch_schema_success");
	return schemaManager.schema!;

	function useBackupSchema() {
		const schema = importJSON("/server/data/schema.json");
		schemaManager.setSchema(schema, false);
	}
}
export async function getSchema(): Promise<Schema> {
	const schemaManager = new SchemaManager({ apiKey: "-", updateTime: -1 });
	const schema = (await importJSONAsync("/server/data/schema.json")) as Schema;
	if (!schema?.raw?.schema?.items) {
		throw new Error("schema.json is missing or invalid (expected raw.schema.items)");
	}
	schemaManager.setSchema(schema, false);
	return schemaManager.schema!;
}

/**
 * Normalizes the names in the Schema, writes them to item.norm_item_name. Updated promos, then restarts bot if anything changed.
 */
export function parseSchema(schema: Schema): [ParsedSchema, ParsedSchema, ParsedSchema, NumEnum, Enum, Enum] {
	if (!schema?.raw?.schema?.items) {
		throw new Error("Cannot parse schema: raw.schema.items is missing");
	}
	if (isSameSchema(parsed_schema, schema))
		return [parsed_schema, parsed_schema_names, parsed_schema_norm_names, promos, global_info.EUnusualEffects, global_info.ETextures];

	const item_type_mapping: { [key: string]: string } = {
		melee: "weapon",
		primary: "weapon",
		secondary: "weapon",
		pda: "weapon",
		pda2: "weapon",
		building: "weapon",
		upgrade: "action",
		saxxy: "utility",
		class_token: "craft_item"
	};

	const new_parsed_schema: ParsedSchema = {};
	const new_parsed_schema_names: ParsedSchema = {};
	const new_parsed_schema_norm_names: ParsedSchema = {};

	for (let item of schema.raw.schema.items) {
		const parsed = {
			def_index: item.defindex,
			item_name: item.item_name.replace("\n", " "),
			proper_name: item.proper_name,
			type: (item_type_mapping[item.item_slot] || item.item_slot || item.item_class) as ItemType,
			norm_item_name: normalizeName(item.item_name),
			img: item.image_url_large
		};
		new_parsed_schema[parsed.def_index] = parsed;
		if (!new_parsed_schema_names[parsed.item_name]) new_parsed_schema_names[parsed.item_name] = parsed;
		if (!new_parsed_schema_norm_names[parsed.norm_item_name]) new_parsed_schema_norm_names[parsed.norm_item_name] = parsed;
	}

	const new_promos = getPromos(new_parsed_schema);
	saveFile(new_promos, "promos");
	saveFile(new_parsed_schema, "parsed_schema", false);
	saveFile(new_parsed_schema_names, "parsed_schema_names", false);
	saveFile(new_parsed_schema_norm_names, "parsed_schema_norm_names", false);

	const unu = updateUnusuals(schema.raw.schema.attribute_controlled_attached_particles);
	const tex = updateTextures(schema.raw.schema.paintkits);

	return [new_parsed_schema, parsed_schema_names, new_parsed_schema_norm_names, new_promos, unu, tex];
}
function isSameSchema(old_schema: ParsedSchema, new_schema: Schema) {
	if (!new_schema?.raw?.schema?.items) return false;
	return new_schema.raw.schema.items.length == Object.keys(old_schema).length;
}

/**
 * Gets all Promo/Strange/Decorated Items that have multiple different def_index. Use via promos[def_index] || def_index. Watch out for bat promo :)
 */
export function getPromos(mod_schema: ParsedSchema): NumEnum {
	const doubles: { [key: number]: number } = {
		294: 160 //lugermorph (Vintage / Unique)
	};

	const found = [294];

	const def_indexes = Object.keys(mod_schema);
	for (let i = 0; i < def_indexes.length; i++) {
		const item0 = mod_schema[def_indexes[i]];

		if (ignore(item0.def_index, item0.norm_item_name)) continue;

		const promo_name = "promo " + item0.norm_item_name;
		const upgradeable_name = "upgradeable " + item0.norm_item_name;
		for (let j = i + 1; j < def_indexes.length; j++) {
			const item1 = mod_schema[def_indexes[j]];
			if (ignore(item1.def_index, item1.norm_item_name)) continue;

			if (item0.norm_item_name == item1.norm_item_name || promo_name == item1.norm_item_name || upgradeable_name == item1.norm_item_name) {
				doubles[item1.def_index] = item0.def_index;
				found.push(item1.def_index);
			}
		}
	}

	return doubles;

	function ignore(def_index: number, name: string) {
		return found.includes(def_index) || (def_index >= 8000 && def_index < 15000 && def_index != 9536) || name == "";
	}
}

/**
 * Gets all Unusual Effects and their corresponding IDs. Writes the results to EUnusualEffects.json.
 */
export function updateUnusuals(unus: any[]): Enum {
	const parsed_unus: Enum = { NoEffect: 0, 0: "NoEffect" };
	for (let i = 0; i < unus.length; i++) {
		const entry = unus[i];
		parsed_unus[entry.id] = entry.name;
		if (!parsed_unus[entry.name]) parsed_unus[entry.name] = entry.id;
	}

	saveFile(parsed_unus, "EUnusualEffects");
	return parsed_unus;
}

/**
 * Gets all Textures and their corresponding IDs. Writes the result to ETextures.json.
 * @returns An Object with name and id attributes
 */
export function updateTextures(schema_textures: Enum): Enum {
	const ids = Object.keys(schema_textures);
	const textures: Enum = {};
	for (let id of ids) {
		textures[id] = schema_textures[id];
		textures[schema_textures[id]] = Number(id);
	}

	saveFile(textures, "ETextures");
	return textures;
}

export function getSlot(def_index: number) {
	if (!global_info.schema) return;

	const item = global_info.schema.raw.schema.items.find(item => item.defindex == def_index);

	const slot = item?.item_slot || item?.item_class;
	if (slot == "misc") return item?.item_type_name || slot;
	return slot || item?.item_type_name;
}

let grade_map: Map<string, EGrades> | undefined = undefined; // maps name/texture to grade
export function getGrade(item: { name?: string; texture?: number }) {
	if (!grade_map) {
		if (!global_info.schema) return;
		grade_map = makeGradeMap(global_info.schema);
	}

	if (item.texture) return grade_map!.get(String(item.texture));
	else return grade_map!.get(item.name!);
}
function makeGradeMap(schema: Schema) {
	const collections = schema.raw.items_game.item_collections;

	// get lowercase texture names to map later
	const lowercase_texture_map = new Map<string, string>();
	for (const key in global_info.ETextures) {
		if (typeof global_info.ETextures[key] == "string") {
			const norm_texture = global_info.ETextures[key]
				.replace("Mk.II", "")
				.toLowerCase()
				.replace(/[^a-z]/g, "");
			lowercase_texture_map.set(norm_texture, key);
		}
	}

	// map textures to grades
	const new_grades_map: Map<string, EGrades> = new Map();
	for (const key in collections) {
		const items = collections[key].items;
		for (const grade in items) {
			for (const item in items[grade]) {
				const split = item.split("_");
				const enum_grade = EGrades[grade as keyof typeof EGrades];

				if (split.length == 3) {
					new_grades_map.set(lowercase_texture_map.get(split[2])!, enum_grade); // textures have format collection_item_texture
				} else if (item.startsWith("Paintkit ")) {
					const texture_id = parseInt(item.split(" ")[1]); // or Paintkit xxx
					new_grades_map.set(String(texture_id), enum_grade);
				} else new_grades_map.set(item.replace("The ", ""), enum_grade);
			}
		}
	}

	return new_grades_map;
}

export function getItemSetOf(def_index: number) {
	if (!global_info.schema) return;

	const item = global_info.schema.raw.schema.items.find(item => item.defindex == def_index);
	const set_name = item?.item_set;
	if (!set_name) return;

	const sets = global_info.schema!.raw.schema.item_sets;
	const set = sets.find(set => set.item_set == set_name);
	if (!set) return;

	return {
		name: set.name,
		items: set.items.map(item => item.replace("The ", ""))
	};
}

export { importJSON, saveFile };
export * from "./converters";
