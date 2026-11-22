"use client";

import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import EItemQuality from "@/item/shared/enums/EItemQuality";
import EItemWear from "@/item/shared/enums/EItemWear";
import EKillstreakSheen from "@/item/shared/enums/EKillstreakSheen";
import EKillstreaker from "@/item/shared/enums/EKillstreaker";
import EPaints from "@/item/shared/enums/EPaints";
import ESpells from "@/item/shared/enums/ESpells";
import EStrangeParts from "@/item/shared/enums/EStrangeParts";
import ETextures from "@/item/shared/enums/ETextures.json";
import EUnusualEffects from "@/item/shared/enums/EUnusualEffects.json";
import { ItemType } from "@/item/shared/types";
import Dropdown, { DropdownProps } from "./Dropdown";
import TextInput, { TextInputProps } from "./TextInput";
import EGrades from "@/item/shared/enums/EGrades";
import { cn } from "@/lib/utils";

interface ItemFiltersProps {
	showAll?: boolean;
	showTypes?: boolean;
	showClasses?: boolean;
	showQualities?: boolean;
	showAustralium?: boolean;
	showKillstreaks?: boolean;
	showEffects?: boolean;
	showSpells?: boolean;
	showCraftable?: boolean;
	showTextures?: boolean;
	showWears?: boolean;
	showGrades?: boolean;
	showSheens?: boolean;
	showKillstreaker?: boolean;
	showPaints?: boolean;
	showStrangeParts?: boolean;
	showMinRemainingUses?: boolean;
	showLevel?: boolean;
	initialTypes?: ItemType[];
	initialClasses?: string[];
	initialQualities?: EItemQuality[];
	initialAustralium?: boolean;
	initialKillstreaks?: EItemKillstreak[];
	initialEffects?: number[];
	initialSpells?: ESpells[];
	initialCraftable?: boolean;
	initialTextures?: number[];
	initialWears?: EItemWear[];
	initialGrades?: EGrades[];
	initialSheens?: EKillstreakSheen[];
	initialKillstreakers?: EKillstreaker[];
	initialPaints?: number[];
	initialStrangeParts?: EStrangeParts[];
	initialMinRemainingUses?: number;
	initialLevel?: number;
	onTypeChange?: (s: ItemType[]) => void;
	onClassChange?: (s: string[]) => void;
	onQualityChange?: (s: EItemQuality[]) => void;
	onAustralianChange?: (s: boolean | undefined) => void;
	onKillstreakChange?: (s: EItemKillstreak[]) => void;
	onEffectChange?: (s: number[]) => void;
	onSpellChange?: (s: ESpells[]) => void;
	onCraftableChange?: (s: boolean | undefined) => void;
	onTextureChange?: (s: number[]) => void;
	onWearChange?: (s: EItemWear[]) => void;
	onGradeChange?: (s: EGrades[]) => void;
	onSheenChange?: (s: EKillstreakSheen[]) => void;
	onKillstreakerChange?: (s: EKillstreaker[]) => void;
	onPaintChange?: (s: number[]) => void;
	onStrangePartChange?: (s: EStrangeParts[]) => void;
	onMinRemainingUsesChange?: (s: number | undefined) => void;
	onLevelChange?: (s: number | undefined) => void;
	className?: string;
}

const classes = ["All", "Scout", "Soldier", "Pyro", "Demoman", "Heavy", "Engineer", "Medic", "Sniper", "Spy"];
const types = ["Cosmetics", "Weapons", "Taunts", "Tools", "Crates", "Other"];
const type_keys = [["misc"], ["weapon"], ["taunt"], ["tool", "action", "utility", "bundle"], ["supply_crate"], ["craft_item", "unknown"]];
const qualities = ["Normal", "Genuine", "Vintage", "Unusual", "Unique", "Community", "Self Made", "Strange", "Haunted", "Collector's", "Decorated Weapon"];
const australium_options = ["Australium", "Not Australium"];
const killstreak_options = ["None", "Basic", "Specialized", "Professional"];
const effects = Object.keys(EUnusualEffects)
	.filter(k => isNaN(parseInt(k)) && !k.includes("Particle"))
	.slice(1)
	.sort();
const spells = Object.keys(ESpells)
	.filter(s => isNaN(Number(s)))
	.slice(1)
	.sort();
const craftable = ["Craftable", "Non-Craftable"];
const textures = Object.keys(ETextures)
	.filter(t => isNaN(Number(t)))
	.sort();
const wears = ["Factory New", "Minimal Wear", "Field-Tested", "Well-Worn", "Battle Scarred"];
const grades = ["Civilian", "Freelance", "Mercenary", "Commando", "Assassin", "Elite"];
const killstreak_sheens = Object.keys(EKillstreakSheen)
	.filter(k => isNaN(Number(k)))
	.slice(1)
	.sort();
const killstreakers = Object.keys(EKillstreaker)
	.filter(k => isNaN(Number(k)))
	.slice(1)
	.sort();
const paints = Object.values(EPaints)
	.filter(p => typeof p === "string")
	.sort() as string[];
const strange_parts = Object.values(EStrangeParts)
	.filter(p => typeof p === "string")
	.sort() as string[];

export default function ItemFilters(props: ItemFiltersProps) {
	return (
		<div className={cn("flex flex-row flex-wrap items-center justify-around gap-4", props.className)}>
			{(props.showAll && props.showTypes !== false) || props.showTypes ? (
				<FilterDropdown
					label="Type"
					defaultSelectedKeys={props.initialTypes?.map(t => types[type_keys.findIndex(k => k.includes(t))])}
					onDropdownChange={c => props.onTypeChange?.(c.map(t => t.split(",")).flat() as ItemType[])}
					options={types.map((t, i) => ({ key: type_keys[i].join(","), name: t }))}
				/>
			) : undefined}
			{(props.showAll && props.showClasses !== false) || props.showClasses ? (
				<FilterDropdown
					label="Class"
					defaultSelectedKeys={props.initialClasses}
					onDropdownChange={c => props.onClassChange?.(c)}
					options={classes.map(c => ({ key: c, name: c }))}
				/>
			) : undefined}
			{(props.showAll && props.showQualities !== false) || props.showQualities ? (
				<FilterDropdown
					label="Quality"
					defaultSelectedKeys={props.initialQualities?.map(q => EItemQuality[q])}
					onDropdownChange={c => props.onQualityChange?.(c.map(q => EItemQuality[q as keyof typeof EItemQuality]))}
					options={qualities.map(q => ({ key: q, name: q }))}
				/>
			) : undefined}
			{(props.showAll && props.showAustralium !== false) || props.showAustralium ? (
				<FilterDropdown
					label="Australium"
					selectionMode="single"
					defaultSelectedKeys={props.initialAustralium ? ["Australium"] : []}
					onDropdownChange={c => {
						if (props.onAustralianChange) {
							if (c.length === 0) props.onAustralianChange(undefined);
							else props.onAustralianChange(c[0] === "Australium");
						}
					}}
					options={australium_options.map(q => ({ key: q, name: q }))}
				/>
			) : undefined}
			{(props.showAll && props.showKillstreaks !== false) || props.showKillstreaks ? (
				<FilterDropdown
					label="Killstreak"
					defaultSelectedKeys={props.initialKillstreaks}
					onDropdownChange={c => props.onKillstreakChange?.(c.map(k => Number(k) as EItemKillstreak))}
					options={killstreak_options.map((k, i) => ({ key: String(i), name: k }))}
				/>
			) : undefined}
			{(props.showAll && props.showEffects !== false) || props.showEffects ? (
				<FilterDropdown
					label="Effect"
					defaultSelectedKeys={props.initialEffects}
					onDropdownChange={c => props.onEffectChange?.(c.map(e => Number(e)))}
					options={effects.map(e => ({ key: String(EUnusualEffects[e as keyof typeof EUnusualEffects]), name: e }))}
				/>
			) : undefined}
			{(props.showAll && props.showSpells !== false) || props.showSpells ? (
				<FilterDropdown
					label="Spells"
					defaultSelectedKeys={props.initialSpells}
					onDropdownChange={c => props.onSpellChange?.(c.map(s => Number(s) as ESpells))}
					options={spells.map(s => ({ key: String(ESpells[s as keyof typeof ESpells]), name: s }))}
				/>
			) : undefined}
			{(props.showAll && props.showCraftable !== false) || props.showCraftable ? (
				<FilterDropdown
					label="Craftable"
					defaultSelectedKeys={initialCraftable()}
					onDropdownChange={c => {
						if (props.onCraftableChange) {
							if (c.length === 0) props.onCraftableChange(undefined);
							else props.onCraftableChange(c[0] === "Craftable");
						}
					}}
					options={craftable.map(c => ({ key: c, name: c }))}
				/>
			) : undefined}
			{(props.showAll && props.showTextures !== false) || props.showTextures ? (
				<FilterDropdown
					label="Texture"
					defaultSelectedKeys={props.initialTextures}
					onDropdownChange={c => props.onTextureChange?.(c.map(t => Number(t)))}
					options={textures.map(t => ({ key: String(ETextures[t as keyof typeof ETextures]), name: t }))}
					popoverProps={{
						className: "w-64" // Virtualization prevents auto adjust width, so do it manually here
					}}
				/>
			) : undefined}
			{(props.showAll && props.showWears !== false) || props.showWears ? (
				<FilterDropdown
					label="Wear"
					defaultSelectedKeys={props.initialWears}
					onDropdownChange={c => props.onWearChange?.(c.map(w => Number(w)))}
					options={wears.map(w => ({ key: String(EItemWear[w as keyof typeof EItemWear]), name: w }))}
				/>
			) : undefined}
			{(props.showAll && props.showGrades !== false) || props.showGrades ? (
				<FilterDropdown
					label="Grade"
					defaultSelectedKeys={props.initialGrades}
					onDropdownChange={c => props.onGradeChange?.(c.map(g => Number(g)))}
					options={grades.map(g => ({ key: String(EGrades[g as keyof typeof EGrades]), name: g }))}
				/>
			) : undefined}
			{(props.showAll && props.showSheens !== false) || props.showSheens ? (
				<FilterDropdown
					label="Killstreak Sheen"
					defaultSelectedKeys={props.initialSheens}
					onDropdownChange={c => props.onSheenChange?.(c.map(s => Number(s)))}
					options={killstreak_sheens.map(s => ({ key: String(EKillstreakSheen[s as keyof typeof EKillstreakSheen]), name: s }))}
				/>
			) : undefined}
			{(props.showAll && props.showKillstreaker !== false) || props.showKillstreaker ? (
				<FilterDropdown
					label="Killstreaker"
					defaultSelectedKeys={props.initialKillstreakers}
					onDropdownChange={c => props.onKillstreakerChange?.(c.map(k => Number(k)))}
					options={killstreakers.map(k => ({ key: String(EKillstreaker[k as keyof typeof EKillstreaker]), name: k }))}
				/>
			) : undefined}
			{(props.showAll && props.showPaints !== false) || props.showPaints ? (
				<FilterDropdown
					label="Paint"
					defaultSelectedKeys={props.initialPaints}
					onDropdownChange={c => props.onPaintChange?.(c.map(p => Number(p)))}
					options={paints.map(p => ({ key: String(EPaints[p as keyof typeof EPaints]), name: p }))}
				/>
			) : undefined}
			{(props.showAll && props.showStrangeParts !== false) || props.showStrangeParts ? (
				<FilterDropdown
					label="Strange Parts"
					defaultSelectedKeys={props.initialStrangeParts}
					onDropdownChange={c => props.onStrangePartChange?.(c.map(p => Number(p)))}
					options={strange_parts.map(p => ({ key: String(EStrangeParts[p as keyof typeof EStrangeParts]), name: p }))}
				/>
			) : undefined}
			{(props.showAll && props.showMinRemainingUses !== false) || props.showMinRemainingUses ? (
				<FilterInput
					placeholder="Minimum uses"
					defaultValue={props.initialMinRemainingUses?.toString()}
					onNumberChange={e => props.onMinRemainingUsesChange?.(e)}
				/>
			) : undefined}
			{(props.showAll && props.showLevel !== false) || props.showLevel ? (
				<FilterInput placeholder="Level" defaultValue={props.initialLevel?.toString()} onNumberChange={e => props.onLevelChange?.(e)} />
			) : undefined}
		</div>
	);

	function initialCraftable() {
		if (!props.initialCraftable) return [];
		if (props.initialCraftable) return ["Craftable"];
		return ["Non-Craftable"];
	}
}

function FilterDropdown({ ...props }: DropdownProps) {
	return <Dropdown selectionMode={props.selectionMode || "multiple"} labelPlacement="inside" className="xs:max-w-40 max-w-28 md:max-w-52" {...props} />;
}

interface FilterTextInputProps extends TextInputProps {
	onNumberChange: (value: number | undefined) => void;
}
function FilterInput({ ...props }: FilterTextInputProps) {
	return (
		<TextInput
			placeholder={props.placeholder}
			defaultValue={props.defaultValue}
			type="number"
			min={1}
			className="xs:max-w-40 max-w-28 md:max-w-52"
			classNames={{
				input: "placeholder:text-foreground"
			}}
			onValueChange={e => {
				const uses = parseInt(e);
				if (isNaN(uses)) props.onNumberChange(undefined);
				else props.onNumberChange(uses);
			}}
		/>
	);
}
