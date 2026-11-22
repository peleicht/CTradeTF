import { ItemTraits } from "@/item/server/Item";

export function itemTraitsToSKU(traits: ItemTraits): string | undefined {
	const quality = traits.quality || 6;

	if (traits.def_index === undefined) return;

	let sku = traits.def_index + ";" + quality;
	if (traits.unusual) sku += ";u" + traits.unusual;
	if (traits.australium) sku += ";australium";
	if (traits.craftable === false) sku += ";uncraftable";
	if (traits.wear) sku += ";w" + traits.wear;
	if (traits.texture !== undefined) sku += ";pk" + traits.texture;
	if (traits.strange && quality != 11) sku += ";strange";
	if (traits.killstreak) sku += ";kt-" + traits.killstreak;
	if (traits.target_def_index) sku += ";td-" + traits.target_def_index;
	if (traits.festivized) sku += ";festive";
	if (traits.item_number !== undefined) {
		if (traits.type == "weapon" || traits.type == "misc" || traits.type == "tool") sku += ";n" + traits.item_number;
		else if (traits.type == "supply_crate") sku += ";c" + traits.item_number;
	}

	const output = traits.output_item;
	if (output && traits.def_index != 5661) {
		if (output.def_index) sku += ";od-" + output.def_index;
		else if (output.item) sku += ";od-" + output.item.def_index;
		if (output.quality) sku += ";oq-" + (output.quality || 6);
		else if (output.item) sku += ";oq-" + (output.item.quality || 6);
	}
	return sku;
}

export function getQualityFromSKU(sku: string) {
	return Number(sku.split(";")[1]);
}
export function getEffectFromSKU(sku: string) {
	const parts = sku.split(";").slice(2);
	const effect = parts.find(part => part.startsWith("u"));
	if (effect) {
		return Number(effect.slice(1));
	}
}

export function prettyType(type?: string) {
	if (!type) return;
	if (type == "misc") return "Cosmetic";

	return prettyText(type);
}
export function prettyText(text: string) {
	const words = text.split("_");
	return words.map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
}
