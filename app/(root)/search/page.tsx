import { Metadata } from "next";
import Search from "./Search";
import { prettyType } from "@/item/client";
import EItemQuality from "@/item/shared/enums/EItemQuality";
import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import EUnusualEffects from "@/item/shared/enums/EUnusualEffects";
import ESpells from "@/item/shared/enums/ESpells";
import ETextures from "@/item/shared/enums/ETextures";
import EItemWear from "@/item/shared/enums/EItemWear";
import EKillstreakSheen from "@/item/shared/enums/EKillstreakSheen";
import EPaints from "@/item/shared/enums/EPaints";
import EKillstreaker from "@/item/shared/enums/EKillstreaker";
import EStrangeParts from "@/item/shared/enums/EStrangeParts";
import { Suspense } from "react";

export async function generateMetadata(props: { searchParams: Promise<{ [key: string]: string | undefined }> }): Promise<Metadata> {
	const searchParams = await props.searchParams;
	if (searchParams.query) {
		return {
			title: "Results for " + searchParams.query,
			description: "Browse the best selection of items on CTrade"
		};
	}

	let filters: string[] = [];
	if (searchParams.types) filters.push(...searchParams.types.split(",").map((type: string) => prettyType(type) + "s"));

	if (searchParams.craftable == "false") filters.push("Non-craftable");
	if (searchParams.qualities) filters.push(...searchParams.qualities.split(",").map((quality: string) => EItemQuality[Number(quality)]));
	if (searchParams.effects) filters.push(...searchParams.effects.split(",").map((effect: string) => EUnusualEffects[Number(effect)] as string));
	if (searchParams.killstreaks) filters.push(...searchParams.killstreaks.split(",").map((killstreak: string) => EItemKillstreak[Number(killstreak)]));
	if (searchParams.sheens) filters.push(...searchParams.sheens.split(",").map((sheen: string) => EKillstreakSheen[Number(sheen)]));
	if (searchParams.killstreakers) filters.push(...searchParams.killstreakers.split(",").map((killstreaker: string) => EKillstreaker[Number(killstreaker)]));
	if (searchParams.textures) filters.push(...searchParams.textures.split(",").map((texture: string) => ETextures[Number(texture)] as string));
	if (searchParams.australium == "true") filters.push("Australium");
	if (searchParams.spells) filters.push(...searchParams.spells.split(",").map((spell: string) => ESpells[Number(spell)]));
	if (searchParams.paints) filters.push(...searchParams.paints.split(",").map((paint: string) => EPaints[paint as keyof typeof EPaints] as string));
	if (searchParams.strange_parts) filters.push(...searchParams.strange_parts.split(",").map((strange_part: string) => EStrangeParts[Number(strange_part)]));
	if (searchParams.wears) filters.push(...searchParams.wears.split(",").map((wear: string) => EItemWear[Number(wear)]));
	if (searchParams.classes) filters.push(...searchParams.classes.split(","));

	return {
		title: "Search",
		description: "Browse the best selection of " + filters.join(", ") + " items on CTrade"
	};
}

export default function ServerSearch() {
	return (
		<Suspense>
			<Search />
		</Suspense>
	);
}
