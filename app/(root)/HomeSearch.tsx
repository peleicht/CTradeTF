"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ItemDisplay } from "@/types";
import { useState } from "react";
import "./components/classicons/tf2icons.css";
import SearchPage from "./search/Search";

const css_classes = ["tf2-Scout", "tf2-Soldier", "tf2-Pyro", "tf2-Demo", "tf2-Heavy", "tf2-Engineer", "tf2-Medic", "tf2-Sniper", "tf2-Spy"];

export default function HomeSearch({ initial_items }: { initial_items: ItemDisplay[] }) {
	const [selected_classes, setSelectedClasses] = useState<string[]>([]);

	// prevent duplicate ids
	initial_items.forEach((item, i) => {
		item.item.id = i + "-" + item.item.id;
	});

	return (
		<div className="flex w-full flex-col">
			{/* Class Selectors */}
			<div className="mx-4 mb-3 flex flex-row flex-wrap justify-around lg:mx-20 lg:mb-8 lg:flex-nowrap">
				{css_classes.map(css_class => (
					<ClassSelector key={css_class} css_class={css_class} onClassSelected={classToggeled} />
				))}
			</div>

			<div className="sm:mx-6 md:mx-16">
				<SearchPage selected_classes={selected_classes} setSelectedClasses={setSelectedClasses} initial_items={initial_items} />
			</div>
		</div>
	);

	function classToggeled(selected_class: string) {
		const class_i = selected_classes.findIndex(c => c === selected_class);
		if (class_i === -1) {
			setSelectedClasses([...selected_classes, selected_class]);
		} else {
			const new_selected_classes = [...selected_classes];
			new_selected_classes.splice(class_i, 1);
			setSelectedClasses(new_selected_classes);
		}
	}

	function ClassSelector({ css_class, onClassSelected }: { css_class: string; onClassSelected: (selected_class: string) => void }) {
		const name = cssClassToName(css_class);
		const selected = selected_classes.includes(name);

		return (
			<Avatar
				className={
					"group border-border size-10 transform cursor-pointer border-2 bg-linear-to-br from-[#ffd29b] to-[#ff5f47] transition-all duration-100 hover:scale-105 hover:border-white hover:shadow-2xl sm:size-16 lg:size-24 xl:size-28 " +
					(selected ? "ring-primary shadow-2xl ring-2" : "shadow-md")
				}
				onMouseDown={() => onClassSelected(name)}
			>
				<AvatarFallback className="bg-transparent">
					<i
						className={
							css_class +
							" text-3xl transition-colors sm:text-5xl lg:text-7xl xl:text-8xl" +
							(selected ? " text-primary" : " text-quality-14 group-hover:text-quality-14-400")
						}
					/>
				</AvatarFallback>
			</Avatar>
		);
	}
	function cssClassToName(css_class: string) {
		if (css_class == "tf2-Demo") return "Demoman";

		return css_class.replace("tf2-", "");
	}
}
