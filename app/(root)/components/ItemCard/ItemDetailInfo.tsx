import { prettyType } from "@/item/client";
import EGrades from "@/item/shared/enums/EGrades";
import EKillstreakSheen from "@/item/shared/enums/EKillstreakSheen";
import EKillstreaker from "@/item/shared/enums/EKillstreaker";
import EPaints from "@/item/shared/enums/EPaints.json";
import ESpells from "@/item/shared/enums/ESpells";
import EStrangeParts from "@/item/shared/enums/EStrangeParts";
import { ItemTraits } from "@/item/shared/types";
import Image from "next/image";
import { BiWrench } from "react-icons/bi";
import { HiSparkles } from "react-icons/hi2";
import { ImTarget } from "react-icons/im";

export default function ItemDetailInfo({
	item,
	show_level = true,
	show_type = true,
	align_center = true
}: {
	item: ItemTraits;
	show_level?: boolean;
	show_type?: boolean;
	align_center?: boolean;
}) {
	return (
		<div className={"flex flex-col gap-1 text-left" + (align_center ? " items-center justify-center text-center" : "")}>
			{((show_level && item.level) || show_type) && (
				<div className={"text-md flex w-full flex-row gap-1 opacity-80" + (align_center ? " items-center justify-center" : "")}>
					{show_level && item.level && <span>Level {item.level}</span>}
					{show_type && item.grade && <span>{EGrades[item.grade]} Grade</span>}
					{show_type && <span>{prettyType(item.type)}</span>}
				</div>
			)}
			{item.killstreak_sheen ? (
				<div className={"flex w-full flex-wrap lg:gap-x-7" + (align_center ? " items-center justify-center" : "")}>
					<div className="flex flex-nowrap items-center">
						<HiSparkles className="mr-1 h-6 w-6 text-xl text-cyan-500" />
						<p className="whitespace-nowrap opacity-80">{EKillstreakSheen[item.killstreak_sheen as unknown as keyof typeof EKillstreakSheen]}</p>
					</div>
					{item.killstreaker && (
						<div className="flex flex-nowrap items-center">
							<ImTarget className="mr-1 h-6 w-6 text-xl text-cyan-500" />
							<p className="opacity-80">{EKillstreaker[item.killstreaker as unknown as keyof typeof EKillstreaker]}</p>
						</div>
					)}
				</div>
			) : undefined}
			{item.paint ? (
				<div className="flex flex-nowrap">
					<Image src={"/paints/" + item.paint + ".png"} width={24} height={24} alt={"Paint #" + item.paint} className="mr-1 h-6 w-6" />
					<p className="opacity-80">{EPaints[item.paint as unknown as keyof typeof EPaints]}</p>
				</div>
			) : undefined}
			{item.spells?.length ? (
				<div className="flex flex-col">
					{item.spells.map((spell, i) => {
						return (
							<div className="flex flex-nowrap items-center" key={spell}>
								<Image src={"/spells/" + spell + ".png"} width={24} height={24} alt={"Spells #" + item.spells?.join(",")} className="mr-1 h-6 w-6" />
								<span key={i} className="opacity-80">
									{ESpells[spell as unknown as keyof typeof ESpells]}
								</span>
							</div>
						);
					})}
				</div>
			) : undefined}
			{item.strange_parts?.length ? (
				<div className="flex flex-col">
					{item.strange_parts.map(part => {
						return (
							<div className="flex flex-nowrap items-center" key={part}>
								<BiWrench className="text-quality-11 mr-1 h-6 w-6 text-xl" />
								<span className="opacity-80">{EStrangeParts[part as unknown as keyof typeof EStrangeParts]}</span>
							</div>
						);
					})}
				</div>
			) : undefined}
			{item.max_uses && item.max_uses > 1 ? (
				<span className="opacity-80">
					{item.remaining_uses} / {item.max_uses} remaining uses
				</span>
			) : undefined}
		</div>
	);
}
