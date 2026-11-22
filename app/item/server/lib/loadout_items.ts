export type LoadoutItemOptions = string[][];

/**
 * Returns the most commonly used items for the other item slots in a loadout.
 * @param name
 * @param classs
 * @param slot
 * @returns
 */
export default function getCommonLoadoutWeapons(name: string, classs: string, slot: string): LoadoutItemOptions | undefined {
	// return per name
	switch (name) {
		case "Flying Guillotine":
			return [common_scout_primary, ["Sandman"]];
	}

	// generically return per class + slot
	switch (classs) {
		case "Scout":
			switch (slot) {
				case "primary":
					return [common_scout_secondary, common_scout_melee];
				case "secondary":
					return [common_scout_primary, common_scout_melee];
				case "melee":
					return [common_scout_primary, common_scout_secondary];
			}
		case "Soldier":
			switch (slot) {
				case "primary":
					return [common_soldier_secondary, common_soldier_melee];
				case "secondary":
					return [common_soldier_primary, common_soldier_melee];
				case "melee":
					return [common_soldier_primary, common_soldier_secondary];
			}
		case "Pyro":
			switch (slot) {
				case "primary":
					return [common_pyro_secondary, common_pyro_melee];
				case "secondary":
					return [common_pyro_primary, common_pyro_melee];
				case "melee":
					return [common_pyro_primary, common_pyro_secondary];
			}
		case "Demoman":
			switch (slot) {
				case "primary":
					return [common_demoman_secondary, common_demoman_melee];
				case "secondary":
					return [common_demoman_primary, common_demoman_melee];
				case "melee":
					return [common_demoman_primary, common_demoman_secondary];
			}
		case "Heavy":
			switch (slot) {
				case "primary":
					return [common_heavy_secondary, common_heavy_melee];
				case "secondary":
					return [common_heavy_primary, common_heavy_melee];
				case "melee":
					return [common_heavy_primary, common_heavy_secondary];
			}
			return;
		case "Engineer":
			switch (slot) {
				case "primary":
					return [common_engineer_secondary, common_engineer_melee];
				case "secondary":
					return [common_engineer_primary, common_engineer_melee];
				case "melee":
					return [common_engineer_primary, common_engineer_secondary];
				default: // pda2, building
					return [common_engineer_primary, common_engineer_secondary, common_engineer_melee];
			}
		case "Medic":
			switch (slot) {
				case "primary":
					return [common_medic_secondary, common_medic_melee];
				case "secondary":
					return [common_medic_primary, common_medic_melee];
				case "melee":
					return [common_medic_primary, common_medic_secondary];
			}
		case "Sniper":
			switch (slot) {
				case "primary":
					return [common_sniper_secondary, common_sniper_melee];
				case "secondary":
					return [common_sniper_primary, common_sniper_melee];
				case "melee":
					return [common_sniper_primary, common_sniper_secondary];
			}
			return;
		case "Spy":
			switch (slot) {
				case "secondary":
					return [common_spy_melee, common_spy_watch, common_spy_sapper];
				case "melee":
					return [common_spy_secondary, common_spy_watch, common_spy_sapper];
				case "pda2":
					return [common_spy_secondary, common_spy_melee, common_spy_sapper];
				case "building":
					return [common_spy_secondary, common_spy_melee, common_spy_watch];
			}
	}
}

export function getCommonLoadoutMiscs(name: string) {
	return undefined;
}

const common_scout_primary = ["Scattergun", "Force-A-Nature"];
const common_scout_secondary = ["Pretty Boy's Pocket Pistol", "Bonk! Atomic Punch", "Crit-a-Cola", "Mad Milk"];
const common_scout_melee = ["Holy Mackerel", "Sandman", "Three-Rune Blade", "Fan O'War", "Atomizer"];

const common_soldier_primary = ["Rocket Launcher", "Original", "Direct Hit"];
const common_soldier_secondary = ["Concheror", "Battalion's Backup", "Gunboats", "Buff Banner"];
const common_soldier_melee = ["Market Gardener", "Escape Plan", "Disciplinary Action"];

const common_pyro_primary = ["Degreaser", "Phlogistinator"];
const common_pyro_secondary = ["Flare Gun", "Thermal Thruster", "Scorch Shot"];
const common_pyro_melee = ["Axtinguisher", "Powerjack"];

const common_demoman_primary = ["Grenade Launcher", "Iron Bomber"];
const common_demoman_secondary = ["Stickybomb Launcher", "Scottish Resistance"];
const common_demoman_melee = ["Eyelander"];

const common_heavy_primary = ["Minigun", "Tomislav"];
const common_heavy_secondary = ["Sandvich", "Second Banana"];
const common_heavy_melee = ["Gloves of Running Urgently", "Killing Gloves of Boxing"];

const common_engineer_primary = ["Rescue Ranger", "Frontier Justice", "Widowmaker"];
const common_engineer_secondary = ["Wrangler"];
const common_engineer_melee = ["Gunslinger", "Jag"];

const common_medic_primary = ["Crusader's Crossbow", "Blutsauger"];
const common_medic_secondary = ["Medi Gun", "Kritzkrieg", "Quick-Fix"];
const common_medic_melee = ["Ubersaw"];

const common_sniper_primary = ["Sniper Rifle", "Huntsman", "Fortified Compound", "Bazzar Bargain"];
const common_sniper_secondary = ["Jarate", "Razorback"];
const common_sniper_melee = ["Bushwacka"];

const common_spy_secondary = ["Diamondback", "L'Etranger"];
const common_spy_melee = ["Knife", "Conniver's Kunai"];
const common_spy_watch = ["Invis Watch", "Cloak and Dagger"];
const common_spy_sapper = ["Sapper"];
