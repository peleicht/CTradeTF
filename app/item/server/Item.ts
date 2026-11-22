import { ItemTraits, ItemType, NumEnum, ParsedSchema, ParsedSchemaEntry, item_traits } from "../shared/types";
import default_traits from "./data/default_traits";
import { getGrade, getSchema, importJSON, makeSchema, parseSchema } from "./lib";

import EItemKillstreak from "../shared/enums/EItemKillstreak";
import EItemQuality from "../shared/enums/EItemQuality";
import EItemWear from "../shared/enums/EItemWear";
import _ETextures from "../shared/enums/ETextures";
import ETraits from "../shared/enums/ETraits";
import _EUnusualEffects from "../shared/enums/EUnusualEffects";

import { Schema } from "@peleicht/tf2-schema";
import EGrades from "../shared/enums/EGrades";
import Logs from "@/mongo/Logs";
import ELogLevel from "@/types/enums/ELogLevel";
import parseEconItem from "./parsers/EconItem";
import parseName from "./parsers/NameItem";
import parseSKU from "./parsers/SKUItem";
import { EconItemType } from "./types/foreign_items";
const _parsed_schema = importJSON("/server/data/parsed_schema.json") as ParsedSchema;
const _parsed_schema_names = importJSON("/server/data/parsed_schema_names.json") as ParsedSchema;
const _parsed_schema_norm_names = importJSON("/server/data/parsed_schema_norm_names.json") as ParsedSchema;
const _promos = importJSON("/server/data/promos.json") as NumEnum;

export const global_info = {
	ready: false,
	init_started: false,
	parsed_schema: _parsed_schema,
	parsed_schema_names: _parsed_schema_names,
	parsed_schema_norm_names: _parsed_schema_norm_names,
	promos: _promos,
	EUnusualEffects: _EUnusualEffects,
	ETextures: _ETextures,
	schema: undefined as Schema | undefined
};

const usables_uses: NumEnum = {
	241: 5, //dueling minigame
	233: 1, //secret saxton
	5043: 1, //wrapped gift
	5661: 1, //strangifier
	5726: 1, //killstreak kit
	9258: 1, //unusualifier
	9536: 1, //war paint
	20000: 1, //chemistry set
	20002: 1 //fabricator
};
const usables = Object.keys(usables_uses).map(u => Number(u));

export default class Item implements ItemTraits {
	def_index: number;
	quality: number;
	name: string;

	id?: string;
	craftable: boolean;
	killstreak: number;
	killstreak_sheen: number;
	killstreaker: number;
	australium: boolean;
	festivized: boolean;
	unusual: number;
	texture: number | undefined;
	wear: number;
	strange: boolean;

	tradable: boolean;
	paint: number;
	spells: number[];
	strange_parts: number[];
	usable: boolean;
	max_uses?: number;
	remaining_uses?: number;

	level?: number;
	item_number?: number; //meaning depends on this.type
	target_def_index?: number; //def_index of item that this can be used on
	input_items?: string[]; //input items required for this item to become usable
	output_item?: {
		def_index?: number;
		quality?: number;
		item?: Item; //item resulting from the use of this item, either def_index and quality or item is defined
	};

	type: ItemType;
	needs_the: boolean;
	never_tradable: boolean; //some items are untradable now, but may become tradable later (i.e. after buying form the scm)

	grade?: EGrades;
	img?: string;
	inspect_link_d?: string;

	/**
	 * Create a new Item Instance with known item traits. Will throw an error when specifing an unknown defindex.
	 */
	constructor(traits: ItemTraits) {
		const def_index = Item.correctDefIndex(traits.def_index);
		if (def_index !== undefined) this.def_index = def_index;
		else this.def_index = -2;
		this.quality = traits.quality !== undefined ? traits.quality : default_traits.quality;
		this.name = traits.name || "";
		//@ts-ignore
		this.type = traits.type;
		//@ts-ignore
		this.needs_the = traits.needs_the;
		this.img = traits.img;
		if (this.def_index === undefined || this.name == undefined || this.type == undefined || this.needs_the == undefined) {
			let schema_item;
			if (this.def_index >= 0) schema_item = Item.getSchemaItem(this.def_index);
			else if (this.name != "") schema_item = Item.getSchemaItem(undefined, this.name);
			else throw new Error("Bad Item!: " + JSON.stringify(traits));
			if (!schema_item) {
				if (this.def_index != -1) throw new Error("Bad Item! " + JSON.stringify(traits)); //dont throw if explicitly wildcard
			} else {
				if (this.def_index == -1) this.def_index = schema_item.def_index;
				if (this.name == "") this.name = schema_item.item_name;
				this.type = schema_item.type;
				this.needs_the = schema_item.proper_name;
				if (!this.img) this.img = schema_item.img;
			}
		}

		this.id = traits.id;
		this.craftable = traits.craftable !== undefined ? traits.craftable : default_traits.craftable;
		this.killstreak = traits.killstreak !== undefined ? traits.killstreak : default_traits.killstreak;
		this.killstreak_sheen = traits.killstreak_sheen !== undefined ? traits.killstreak_sheen : default_traits.killstreak_sheen;
		this.killstreaker = traits.killstreaker !== undefined ? traits.killstreaker : default_traits.killstreaker;
		this.australium = traits.australium !== undefined ? traits.australium : default_traits.australium;
		this.festivized = traits.festivized !== undefined ? traits.festivized : default_traits.festivized;
		this.unusual = traits.unusual !== undefined ? traits.unusual : default_traits.unusual;
		this.texture = traits.texture;
		this.wear = traits.wear !== undefined ? traits.wear : default_traits.wear;
		this.strange = traits.strange !== undefined ? traits.strange : default_traits.strange;
		this.tradable = traits.tradable !== undefined ? traits.tradable : default_traits.tradable;
		this.paint = traits.paint !== undefined ? traits.paint : default_traits.paint;
		this.spells = traits.spells !== undefined ? traits.spells : default_traits.spells;
		this.strange_parts = traits.strange_parts !== undefined ? traits.strange_parts : default_traits.strange_parts;
		this.level = traits.level;
		this.grade = traits.grade;

		if (traits.usable !== undefined) {
			this.usable = traits.usable;
			this.max_uses = traits.max_uses;
			this.remaining_uses = traits.remaining_uses;
		} else {
			const [usable, max_uses, remaining_uses] = Item.identifyUses(this.def_index, this.name, this.type);
			this.usable = usable;
			this.max_uses = max_uses;
			this.remaining_uses = remaining_uses;
		}

		this.item_number = traits.item_number;
		this.target_def_index = Item.correctDefIndex(traits.target_def_index);
		this.input_items = traits.input_items;
		if (traits.output_item) {
			if (traits.output_item.item) this.output_item = { item: new Item(traits.output_item.item) };
			else this.output_item = traits.output_item;
		}

		this.never_tradable = traits.never_tradable !== undefined ? traits.never_tradable : default_traits.never_tradable;

		if (this.australium) this.quality = EItemQuality.Strange;
		if (this.quality == EItemQuality.Strange) this.strange = true;
		if (this.texture !== undefined || this.wear) this.quality = EItemQuality["Decorated Weapon"];
		else if (this.unusual) this.quality = EItemQuality.Unusual;
		if (this.never_tradable) this.tradable = false;
	}

	/**
	 * Starts the initialization process if it has not been started yet. If it has been started, it will wait until it is done.
	 * @param steam_api_key Fetch the schema from the steam api. If not provided, the schema will be fetched from the local file.
	 * @returns
	 */
	static startInitIfNotStarted(steam_api_key?: string) {
		if (global_info.ready) return;
		if (global_info.init_started) return awaitReady();
		return this.init(steam_api_key);
	}

	static async init(steam_api_key?: string) {
		global_info.init_started = true;

		try {
			const schema = steam_api_key ? await makeSchema(steam_api_key) : await getSchema();

			const [bschema, bschema_names, bschema_norm_names, npromos, unu, tex] = parseSchema(schema);

			global_info.EUnusualEffects = unu;
			global_info.ETextures = tex;
			global_info.parsed_schema = bschema;
			global_info.parsed_schema_names = bschema_names;
			global_info.parsed_schema_norm_names = bschema_norm_names;
			global_info.promos = npromos;
			global_info.schema = schema;
		} catch (err) {
			Logs.log("system", "item_init_error", err, ELogLevel.ERROR);
		} finally {
			global_info.ready = true;
		}
	}

	static KEY = new Item({
		def_index: 5021,
		quality: 6,
		name: "Mann Co. Supply Crate Key",
		type: "tool",
		needs_the: false,
		img: "https://steamcommunity-a.akamaihd.net/economy/image/fWFc82js0fmoRAP-qOIPu5THSWqfSmTELLqcUywGkijVjZULUrsm1j-9xgEAaR4uURrwvz0N252yVaDVWrRTno9m4ccG2GNqxlQoZrC2aG9hcVGUWflbX_drrVu5UGki5sAij6tOtQ"
	});
	static REFINED = new Item({
		def_index: 5002,
		quality: 6,
		name: "Refined Metal",
		type: "tool",
		needs_the: false,
		img: "https://steamcommunity-a.akamaihd.net/economy/image/fWFc82js0fmoRAP-qOIPu5THSWqfSmTELLqcUywGkijVjZULUrsm1j-9xgEbZQsUYhTkhzJWhsO1Mv6NGucF1Ygzt8ZQijJukFMiMrbhYDEwI1yRVKNfD6xorQ3qW3Jr6546DNPuou9IOVK4p4kWJaA"
	});
	static RECLAIMED = new Item({
		def_index: 5001,
		quality: 6,
		name: "Reclaimed Metal",
		type: "tool",
		needs_the: false,
		img: "https://community.cloudflare.steamstatic.com/economy/image/fWFc82js0fmoRAP-qOIPu5THSWqfSmTELLqcUywGkijVjZULUrsm1j-9xgEbZQsUYhTkhzJWhsO0Mv6NGucF1YJlscMEgDdvxVYsMLPkMmFjI1OSUvMHDPBp9lu0CnVluZQxA9Gwp-hIOVK4sMMNWF4/330x192"
	});
	static SCRAP = new Item({
		def_index: 5000,
		quality: 6,
		name: "Scrap Metal",
		type: "tool",
		needs_the: false,
		img: "https://steamcommunity-a.akamaihd.net/economy/image/fWFc82js0fmoRAP-qOIPu5THSWqfSmTELLqcUywGkijVjZULUrsm1j-9xgEbZQsUYhTkhzJWhsPZAfOeD-VOn4phtsdQ32ZtxFYoN7PkYmVmIgeaUKNaX_Rjpwy8UHMz6pcxAIfnovUWJ1t9nYFqYw"
	});

	/**
	 * For items from the steam api, node-steam-user and node-steamcommunity (unused, kept for potential mocking)
	 */
	static fromEconItem(item: EconItemType): Item | undefined {
		return Item.makeItem(item, parseEconItem);
	}

	static fromName(name: string, strict = false): Item | undefined {
		return Item.makeItem(name, parseName, strict);
	}

	static fromSKU(sku: string): Item | undefined {
		return Item.makeItem(sku, parseSKU);
	}

	protected static makeItem(input: any, parser: (...input: any) => ItemTraits | undefined, ...args: any[]) {
		try {
			const traits = parser(input, ...args);
			if (traits) return new Item(traits);
		} catch {}
	}

	static fromJSON(json: ItemTraits): Item {
		if (json.output_item?.item) {
			if (!(json.output_item.item instanceof Item)) json.output_item.item = Item.fromJSON(json.output_item.item!);
		}
		return new Item(json);
	}

	/**
	 * Compares two Items.
	 * @param item
	 * @param ignore_traits array of ETraits entries that should be ignored during the equality check.
	 */
	equal(item: Item, ignore_traits: ETraits[] = []): boolean {
		if (ignore_traits.length != 0) return this.conditionalEqual(item, ignore_traits);
		if (item.def_index == -1) return false;

		if (
			this.def_index != item.def_index ||
			this.quality != item.quality ||
			this.craftable != item.craftable ||
			this.killstreak != item.killstreak ||
			this.australium != item.australium ||
			this.festivized != item.festivized ||
			this.unusual != item.unusual ||
			this.strange != item.strange ||
			this.texture != item.texture ||
			this.wear != item.wear ||
			this.tradable != item.tradable ||
			(this.type == "supply_crate" && this.item_number != item.item_number) ||
			this.target_def_index != item.target_def_index
		) {
			return false;
		}

		const this_output = this.output_item;
		const that_output = item.output_item;
		if (Boolean(this_output) != Boolean(that_output)) return false;
		if (this_output != undefined) {
			if (this_output.def_index != that_output!.def_index || this_output.quality != that_output!.quality) return false;
			if (this_output.item && !this_output.item.equal(that_output!.item!)) return false;
		}

		const this_full_uses = !this.usable || this.remaining_uses == this.max_uses;
		const that_full_uses = !item.usable || item.remaining_uses == item.max_uses;
		if (this_full_uses != that_full_uses) {
			if (this.remaining_uses != item.remaining_uses) return false;
		}

		return true;
	}

	/**
	 * Checks if the Item is a key, ref, rec or scrap.
	 */
	isCurrency() {
		if (this.quality != 6 || !this.craftable) return false;
		const def_index = this.def_index;
		return def_index == 5021 || def_index == 5002 || def_index == 5001 || def_index == 5000;
	}

	/**
	 * Converts the Item into an easily readable String.
	 * @param include_uses Include Uses at end when required (ie. "(2/5 uses)"). Default false.
	 */
	toString(include_uses = false) {
		let final_name = this.name || String(this.def_index) || "unknown";

		const start = this.startAttributesToText();
		if (start) final_name = start + " " + final_name;

		const end = this.endAttributesToText(include_uses);
		if (end) final_name += " " + end;

		if (this.needs_the && this.quality == 6 && !this.killstreak && this.tradable) {
			if (this.craftable) final_name = "The " + final_name;
			else if (this.festivized) final_name = final_name.replace("Non-Craftable ", "Non-Craftable The "); //god knows what valve thought here
		}

		return final_name;
	}

	toSKU() {
		if (this.def_index === undefined || this.quality === undefined) return;

		let sku = this.def_index + ";" + this.quality;
		if (this.unusual) sku += ";u" + this.unusual;
		if (this.australium) sku += ";australium";
		if (!this.craftable) sku += ";uncraftable";
		if (this.wear) sku += ";w" + this.wear;
		if (this.texture != undefined) sku += ";pk" + this.texture;
		if (this.strange && this.quality != 11) sku += ";strange";
		if (this.killstreak) sku += ";kt-" + this.killstreak;
		if (this.target_def_index) sku += ";td-" + this.target_def_index;
		if (this.festivized) sku += ";festive";
		if (this.item_number !== undefined) {
			if (this.type == "weapon" || this.type == "misc" || this.type == "tool") sku += ";n" + this.item_number;
			else if (this.type == "supply_crate") sku += ";c" + this.item_number;
		}

		const output = this.output_item;
		if (output && this.def_index != 5661) {
			if (output.item) {
				sku += ";od-" + output.item.def_index;
				sku += ";oq-" + output.item.quality || 6;
			} else {
				sku += ";od-" + output.def_index;
				sku += ";oq-" + output.quality || 6;
			}
		}

		return sku;
	}

	toJSON(include_defaults = false): ItemTraits {
		const json = {} as any;

		for (let k of item_traits) {
			const key = k as keyof ItemTraits;
			let value = this[key] as any;
			//@ts-ignore
			if (include_defaults || (value != undefined && default_traits[key] != value)) {
				if (key == "output_item" && this.output_item?.item) {
					value = { item: this.output_item.item.toJSON() };
				}
				json[key] = value;
			}
		}

		return json;
	}

	/**
	 * no recipes except unusualifiers and strangifiers
	 */
	toBPURL() {
		let quality = EItemQuality[this.quality!];
		if (this.strange && this.quality != EItemQuality.Strange) quality = "Strange " + quality;
		let url = "https://backpack.tf/stats/" + quality + "/" + this.toBPName();
		const t = this.tradable ? "/Tradable" : "/Non-Tradable";
		const c = this.craftable ? "/Craftable" : "/Non-Craftable";
		url += t + c + "/" + (this.getBPPriceIndex(false) || "");

		return encodeURI(url);
	}
	private toBPName() {
		let final_name = this.name;
		if (this.australium) final_name = "Australium " + final_name;
		if (this.texture !== undefined) final_name = global_info.ETextures[this.texture] + " " + final_name;
		if (this.killstreak) final_name = EItemKillstreak[this.killstreak] + " " + final_name;
		if (this.festivized) final_name = "Festivized " + final_name;
		if (this.wear) final_name += " (" + EItemWear[this.wear] + ")";
		return final_name;
	}
	private getBPPriceIndex(use_item_number = true) {
		let index: number | string | undefined = this.unusual || this.target_def_index || (use_item_number ? this.item_number : undefined);
		if (this.def_index == 20000) {
			const out = this.output_item;
			let out_it = out!.item!.target_def_index;
			let out_q = 11;
			if (this.quality == 14) {
				out_it = out!.item!.def_index;
				out_q = 14;
			}
			index = out_it! + "-" + out_q!;
		}

		if (index) return String(index);
		else return undefined;
	}

	/**
	 * Compare all item traits, even those one would rarely check like killstreak sheen, paints and strange parts. Recommend using .equal instead.
	 */
	equalExact(item: Item, ignore_traits: ETraits[] = []) {
		if (!this.equal(item, ignore_traits)) return false;
		if (
			(this.killstreak_sheen != item.killstreak_sheen && !ignore_traits.includes(ETraits.killstreak_sheen)) ||
			(this.killstreaker != item.killstreaker && !ignore_traits.includes(ETraits.killstreaker)) ||
			(this.paint != item.paint && !ignore_traits.includes(ETraits.paint)) ||
			(this.never_tradable != item.never_tradable && !ignore_traits.includes(ETraits.never_tradable))
		) {
			return false;
		}

		if (!ignore_traits.includes(ETraits.strange_parts)) {
			const this_parts = this.strange_parts;
			const that_parts = item.strange_parts;
			if (this_parts.length != that_parts.length) return false;
			for (let part of this_parts) {
				if (!that_parts.includes(part)) return false;
			}
		}

		if (!ignore_traits.includes(ETraits.spells)) {
			const this_spells = this.spells;
			const that_spells = item.spells;
			if (this_spells.length != that_spells.length) return false;
			for (let spell of this_spells) {
				if (!that_spells.includes(spell)) return false;
			}
		}

		return true;
	}

	/**
	 * Effectively same as this.equal, but used for handling the ignore_traits parameter (this.equal does not check this parameter to avoid the overhead when using the default empty setting).
	 */
	protected conditionalEqual(item: Item, ignore_traits: ETraits[] = []) {
		if (item.def_index == -1) return false;

		if (
			(this.def_index != item.def_index && !ignore_traits.includes(ETraits.def_index)) ||
			(this.quality != item.quality && !ignore_traits.includes(ETraits.quality)) ||
			(this.craftable != item.craftable && !ignore_traits.includes(ETraits.craftable)) ||
			(this.killstreak != item.killstreak && !ignore_traits.includes(ETraits.killstreak)) ||
			(this.australium != item.australium && !ignore_traits.includes(ETraits.australium)) ||
			(this.festivized != item.festivized && !ignore_traits.includes(ETraits.festivized)) ||
			(this.unusual != item.unusual && !ignore_traits.includes(ETraits.unusual)) ||
			(this.strange != item.strange && !ignore_traits.includes(ETraits.strange)) ||
			(this.texture != item.texture && !ignore_traits.includes(ETraits.texture)) ||
			(this.wear != item.wear && !ignore_traits.includes(ETraits.wear)) ||
			(this.tradable != item.tradable && !ignore_traits.includes(ETraits.tradable)) ||
			(this.type == "supply_crate" && this.item_number != item.item_number && !ignore_traits.includes(ETraits.item_number)) ||
			(this.target_def_index != item.target_def_index && !ignore_traits.includes(ETraits.target_def_index))
		) {
			return false;
		}

		if (!ignore_traits.includes(ETraits.output_item)) {
			const this_output = this.output_item;
			const that_output = item.output_item;
			if (Boolean(this_output) != Boolean(that_output)) return false;
			if (this_output != undefined) {
				if (this_output.def_index != that_output!.def_index || this_output.quality != that_output!.quality) return false;
				if (this_output.item && !this_output.item.equal(that_output!.item!)) return false;
			}
		}

		if (!ignore_traits.includes(ETraits.usable)) {
			if (ignore_traits.includes(ETraits.remaining_uses)) {
				if (this.usable != item.usable) return false;
			} else {
				const this_full_uses = !this.usable || this.remaining_uses == this.max_uses;
				const that_full_uses = !item.usable || item.remaining_uses == item.max_uses;
				if (this_full_uses != that_full_uses) {
					if (this.remaining_uses != item.remaining_uses) return false;
				}
			}
		}

		return true;
	}

	duplicate() {
		return new Item(this.toJSON());
	}

	/**
	 * Converts the Item into an easily readable String without Name. Does not includes wear, item number or uses.
	 */
	private startAttributesToText() {
		let final_name = "";
		if (!this.tradable) final_name += "Non-Tradable ";
		if (!this.craftable) final_name += "Non-Craftable ";
		if (this.strange) final_name += "Strange ";
		if (this.quality !== undefined && ![6, 11, 15].includes(this.quality!) && (this.quality != 5 || !this.unusual)) final_name += EItemQuality[this.quality!] + " ";
		if (this.unusual) final_name += global_info.EUnusualEffects[String(this.unusual)] + " ";
		if (this.festivized) final_name += "Festivized ";
		if (this.killstreak) final_name += EItemKillstreak[this.killstreak] + " ";
		if (this.texture !== undefined) final_name += global_info.ETextures[this.texture] + " ";
		if (this.australium) final_name += "Australium ";
		const out = this.output_item;
		if (out) {
			if (out.quality && out.def_index) {
				const out_item = global_info.parsed_schema[out.def_index]; //cache name in output?
				final_name += out_item?.item_name;
			} else {
				if (out.item?.def_index == 5726) {
					let output_name = "";
					if (out.item.target_def_index) {
						const out_target_item = global_info.parsed_schema[out.item.target_def_index];
						if (out_target_item) output_name = out_target_item.item_name; //can be unknown in tf2 items, gliched fabricators
					}
					if (output_name != "")
						final_name += output_name + " " + out.item.name; //dont show ks or uncraftable in kit fabricator
					else final_name += out.item.name;
				} else final_name += out.item!.toString();
			}
		} else if (this.target_def_index) {
			const target_def_index = this.target_def_index;
			const target_item = global_info.parsed_schema[target_def_index!];
			final_name += target_item?.item_name;
		}
		return final_name.trim();
	}

	private endAttributesToText(include_uses: boolean) {
		let final_name = "";
		if (this.wear) final_name += " (" + EItemWear[this.wear] + ")";
		if (this.type == "supply_crate" && this.item_number !== undefined) {
			final_name += " #" + this.item_number;
		}
		if (include_uses && this.usable) {
			if (this.remaining_uses! < this.max_uses!) final_name += " (" + this.remaining_uses + "/" + this.max_uses + " uses)";
		}
		return final_name.trim();
	}

	static correctDefIndex(def_index?: number) {
		if (def_index && global_info.promos[def_index] !== undefined) return global_info.promos[def_index];
		return def_index;
	}

	static identifyUses(def_index: number, name: string, type: string): [boolean, number | undefined, number | undefined] {
		let usable = false;
		let max_uses: number | undefined = undefined;
		let remaining_uses: number | undefined = undefined;

		if (usables.includes(def_index)) {
			usable = true;
			max_uses = usables_uses[def_index]!;
		} else if (type == "supply_crate") {
			if (name.includes("Keyless")) usable = true;
		} else if (type == "tool") {
			usable = true;
		} else if (type == "action") {
			usable = true;
			if (name.includes("Noise Maker") && ![536, 673, 2006].includes(def_index)) max_uses = 25;
		}

		if (usable) {
			if (max_uses == undefined) max_uses = 1;
			if (remaining_uses == undefined) remaining_uses = max_uses;
		}

		if (usable === undefined) usable = false;

		return [usable, max_uses, remaining_uses];
	}
	static getSchemaItem(def_index?: number, name?: string): ParsedSchemaEntry | undefined {
		let schema_item;
		if (def_index != undefined) schema_item = global_info.parsed_schema[def_index];
		else if (name != undefined) schema_item = global_info.parsed_schema_names[name];
		else return;
		if (!schema_item) return;

		return schema_item;
	}
}

export function normalizeName(name: string) {
	name = name.normalize("NFKD");
	name = name.toLowerCase();
	name = replaceSpecialCharacters(name);

	if (name.includes("mk")) {
		name = name.replace("mk i", "mki");
		name = name.replace("mk1", "mki");
		name = name.replace("mk 1", "mki");
		name = name.replace("mk2", "mkii");
		name = name.replace("mk 2", "mkii");
	}
	return name;
}

export function replaceSpecialCharacters(text: string) {
	text = text.normalize("NFKD");
	if (text.startsWith("taunt") || (text.startsWith("Taunt") && text.length != 5)) {
		text = text.substring(6);
		text = text.trim();
	}
	if (text.startsWith("the ") || text.startsWith("The ")) text = text.substring(4);
	text = text.trim();

	let new_text = "";
	for (let i = 0; i < text.length; i++) {
		switch (text[i]) {
			case "!":
			case "?":
			case "'":
			case ".":
			case ",":
			case "(":
			case ")":
				break;
			case "-":
			case ":":
				new_text += " ";
				break;
			default:
				new_text += text[i];
		}
	}

	new_text = new_text.replace(/\n/g, " ");
	while (new_text.includes("  ")) new_text = new_text.replace(/  /g, " "); //remove double spaces
	return new_text.trim();
}

const { parsed_schema, parsed_schema_names, parsed_schema_norm_names, promos, ETextures, EUnusualEffects } = global_info;
export * from "../shared/types";
export { ETextures, EUnusualEffects, parsed_schema, parsed_schema_names, parsed_schema_norm_names, promos };

async function awaitReady() {
	while (!global_info.ready) {
		await new Promise(r => setTimeout(r, 100));
	}
}
export function isReady() {
	return global_info.ready;
}
