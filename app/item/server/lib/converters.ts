import { ItemTraits } from "../Item";

/**
 * Shorthand for all traits relevant to its icon representation.
 * @returns [def_index]-a-f-u[effect]-t[texture]-w[wear]
 */
export function itemTraitsToImageShorthand(item_traits: ItemTraits) {
	return `${item_traits.def_index}${item_traits.australium ? "-a" : ""}${item_traits.festivized ? "-f" : ""}${
		item_traits.texture !== undefined ? "-t" + item_traits.texture : ""
	}${item_traits.wear ? "-w" + item_traits.wear : ""}`;
}

// unusual unused for now: ${item_traits.unusual ? "-u" + item_traits.unusual : ""}
