import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import EItemWear from "@/item/shared/enums/EItemWear";
import EKillstreakSheen from "@/item/shared/enums/EKillstreakSheen";
import EKillstreaker from "@/item/shared/enums/EKillstreaker";
import ESpells from "@/item/shared/enums/ESpells";
import EStrangeParts from "@/item/shared/enums/EStrangeParts";
import { ItemDisplay } from "./items";
import { array, boolean, number, object, optional, string } from "valibot";
import EGrades from "@/item/shared/enums/EGrades";

export interface UserListings {
	listings: ItemDisplay[];
	more: boolean;
	last_group?: string;
}

export const AllFiltersQuerySchema = object({
	filter_text: string(),
	filtered_types: array(string()),
	filtered_qualities: array(number()),
	filtered_killstreaks: array(number()),
	filtered_effects: array(number()),
	filtered_craftable: optional(boolean()),
	filtered_textures: array(number()),
	filtered_wears: array(number()),
	filtered_spells: array(number()),
	filtered_sheens: array(number()),
	filtered_killstreakers: array(number()),
	filtered_paints: array(number()),
	filtered_strange_parts: array(number()),
	filtered_min_remaining_uses: optional(number()),
	filtered_level: optional(number()),
	min_price: optional(number()),
	max_price: optional(number()),
	limit: optional(number()),
	page: number(),
	sort: string()
});

export interface AllFilters {
	filter_text: string;
	filtered_types: string[];
	filtered_qualities: number[];
	filtered_australium?: boolean;
	filtered_killstreaks: EItemKillstreak[];
	filtered_effects: number[];
	filtered_craftable?: boolean;
	filtered_festivized?: boolean;
	filtered_textures: number[];
	filtered_wears: EItemWear[];
	filtered_grades?: EGrades[];
	filtered_spells: ESpells[];
	filtered_sheens: EKillstreakSheen[];
	filtered_killstreakers: EKillstreaker[];
	filtered_paints: number[];
	filtered_strange_parts: EStrangeParts[];
	filtered_min_remaining_uses?: number;
	filtered_level?: number;
	filtered_classes?: string[];
}
export type AllFiltersQuery = AllFilters & {
	min_price?: number;
	max_price?: number;
	page: number;
	limit?: number;
	sort: "relevant" | "price_ascending" | "price_descending" | "new";
};
export interface AllFiltersQueryResponse {
	items: ItemDisplay[];
	total: number;
}
