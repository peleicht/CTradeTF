"use client";

import ItemCard from "@/(root)/components/ItemCard/ItemCard";
import { ItemType } from "@/item/shared/types";
import { makeFetch } from "@/lib/client/requests";
import { makeItemLink, waitFor } from "@/lib/shared/util";
import { ItemDisplay } from "@/types";
import { AllFilters, AllFiltersQuery, AllFiltersQueryResponse } from "@/types/listings";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Spinner } from "@/components/ui/spinner";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BiChevronDown, BiChevronUp, BiSearch, BiX } from "react-icons/bi";
const ItemFilters = dynamic(() => import("@/(root)/components/ItemFilters"), { ssr: false });

const sort_options = [
	{
		label: "Relevant",
		value: "relevant"
	},
	{
		label: "Newly Updated",
		value: "new"
	},
	{
		label: "Price Ascending",
		value: "price_ascending"
	},
	{
		label: "Price Descending",
		value: "price_descending"
	}
];

async function doSearch(filters: AllFilters) {
	return await makeFetch<AllFiltersQueryResponse>("/api/private/item/search/all", {
		method: "POST",
		body: JSON.stringify(filters)
	});
}

export default function Search({
	selected_classes,
	setSelectedClasses,
	initial_items
}: {
	selected_classes?: string[];
	setSelectedClasses?: (classes: string[]) => void;
	initial_items?: ItemDisplay[];
}) {
	const [components, setComponents] = useState<any>({});

	const [listings, setListings] = useState<ItemDisplay[]>(initial_items || []);
	const [total_listings, setTotalListings] = useState(1);

	// get initial query from url
	const pathname = usePathname();
	const readonly_params = useSearchParams();
	const params = new URLSearchParams(readonly_params.toString());

	const query = params.get("query") || "";

	const [filter_text, setFilterText] = useState(query);
	const [is_loading, setIsLoading] = useState(true);

	const [error_state, setErrorState] = useState(false);

	const filters = useRef<AllFiltersQuery>({
		filter_text: query,
		filtered_types: parseStringParam("types"),
		filtered_qualities: parseParam("qualities"),
		filtered_australium: params.get("australium") ? params.get("australium") == "true" : undefined,
		filtered_killstreaks: parseParam("killstreaks"),
		filtered_effects: parseParam("effects"),
		filtered_spells: parseParam("spells"),
		filtered_craftable: params.get("craftable") ? params.get("craftable") == "true" : undefined,
		filtered_festivized: params.get("festivized") ? params.get("festivized") == "true" : undefined,
		filtered_textures: parseParam("textures"),
		filtered_wears: parseParam("wears"),
		filtered_grades: parseParam("grades"),
		filtered_sheens: parseParam("sheens"),
		filtered_killstreakers: parseParam("killstreakers"),
		filtered_paints: parseParam("paints"),
		filtered_strange_parts: parseParam("strange_parts"),
		filtered_level: Number(params.get("level")) || undefined,
		filtered_classes: selected_classes || parseStringParam("classes"),
		min_price: 1,
		max_price: undefined,
		page: 0,
		sort: (params.get("sort") || "relevant") as AllFiltersQuery["sort"]
	});

	const [min_slider_value, setMinSliderValue] = useState<number>(0);
	const [high_tier_active, setHighTierActive] = useState(false);

	// filter animation
	const [is_filter_open, setIsFilterOpen] = useState(false);
	const [max_height, setMaxHeight] = useState("0px");
	const content_ref = useRef(null);
	const toggleFilterOpen = () => {
		setIsFilterOpen(!is_filter_open);
	};
	useEffect(() => {
		if (is_filter_open) {
			// @ts-ignore
			setMaxHeight(`${content_ref.current.scrollHeight}px`);
		} else {
			setMaxHeight("0px");
		}
	}, [is_filter_open]);

	// search
	useEffect(() => {
		if (pathname != "/search") filters.current.filtered_classes = selected_classes;
		redoSearch();
	}, [selected_classes]);
	useEffect(() => {
		if (filters.current.filter_text != filter_text) {
			filters.current.filter_text = filter_text;
			if (filter_text.length == 0 || filter_text.length > 2) redoSearch();
		}
	}, [filter_text]);

	// infinite scroll
	const [show_more_button, setShowMoreButton] = useState(false);
	const [observerCallCount, setObserverCallCount] = useState(0);
	const [timer, setTimer] = useState<NodeJS.Timeout | undefined>(undefined);

	const bottom_ref = useRef(null);
	useEffect(() => {
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting && listings.length < total_listings && !is_loading) {
					// stop loading if loading too quickly
					if (observerCallCount + 1 > 2) setShowMoreButton(true);
					else {
						// otherwise load more
						filters.current.page = filters.current.page + 1;
						loadMore();
					}

					// set timer to reset call count
					setObserverCallCount(prevCount => prevCount + 1);
					if (timer) clearTimeout(timer);
					setTimer(
						setTimeout(() => {
							setObserverCallCount(0);
						}, 2000)
					);
				}
			},
			{ rootMargin: "0px 0px 1000px 0px" }
		);

		if (bottom_ref.current) observer.observe(bottom_ref.current);

		return () => {
			if (bottom_ref.current) observer.unobserve(bottom_ref.current);
		};
	}, [listings, total_listings]);

	// prevent item card layout shift
	const [extra_cards, setExtraCards] = useState(0);
	useEffect(() => {
		calculateExtraCards();
		window.addEventListener("resize", calculateExtraCards);

		return () => {
			window.removeEventListener("resize", calculateExtraCards);
		};
	}, [listings.length]);

	useEffect(() => {
		loadComponents();
	}, []);

	return (
		<div>
			<SearchInput
				placeholder="Search Items"
				autoComplete="off"
				isClearable
				startContent={<BiSearch size={25} />}
				value={filter_text}
				onValueChange={setFilterText}
				className="bg-white"
			/>

			<Button className="bg-card/60 hover:bg-card/80 text-card-foreground mt-2 w-full rounded-full" size="sm" onClick={toggleFilterOpen}>
				{is_filter_open ? (
					<div className="flex flex-row items-center gap-4">
						<BiChevronUp />
						<p className="text-base">Hide Filters</p>
						<BiChevronUp />
					</div>
				) : (
					<div className="flex flex-row items-center gap-4">
						<BiChevronDown />
						<p className="text-base">More Filters</p>
						<BiChevronDown />
					</div>
				)}
			</Button>

			<div ref={content_ref} className="transition-max-height overflow-hidden pt-2 duration-300" style={{ maxHeight: max_height }}>
				<ItemFilters
					showAll
					showClasses={pathname == "/search"}
					showMinRemainingUses={false}
					showSpells={false}
					showSheens={false}
					showKillstreaker={false}
					showPaints={false}
					showStrangeParts={false}
					showLevel={false}
					initialTypes={filters.current.filtered_types as ItemType[]}
					initialQualities={filters.current.filtered_qualities}
					initialAustralium={filters.current.filtered_australium}
					initialKillstreaks={filters.current.filtered_killstreaks}
					initialEffects={filters.current.filtered_effects}
					initialCraftable={filters.current.filtered_craftable}
					initialTextures={filters.current.filtered_textures}
					initialWears={filters.current.filtered_wears}
					initialGrades={filters.current.filtered_grades}
					initialClasses={filters.current.filtered_classes}
					onTypeChange={types => {
						filters.current.filtered_types = types;
						if (types.length > 0) params.set("types", types.join(","));
						else params.delete("types");
						redoSearch();
					}}
					onQualityChange={qs => {
						filters.current.filtered_qualities = qs;
						if (qs.length > 0) params.set("qualities", qs.join(","));
						else params.delete("qualities");
						redoSearch();
					}}
					onAustralianChange={a => {
						filters.current.filtered_australium = a;
						if (a != undefined) params.set("australium", String(a));
						else params.delete("australium");
						redoSearch();
					}}
					onKillstreakChange={ks => {
						filters.current.filtered_killstreaks = ks;
						if (ks.length > 0) params.set("killstreaks", ks.join(","));
						else params.delete("killstreaks");
						redoSearch();
					}}
					onEffectChange={es => {
						filters.current.filtered_effects = es;
						if (es.length > 0) params.set("effects", es.join(","));
						else params.delete("effects");
						redoSearch();
					}}
					onCraftableChange={c => {
						filters.current.filtered_craftable = c;
						if (c != undefined) params.set("craftable", String(c));
						else params.delete("craftable");
						redoSearch();
					}}
					onTextureChange={ts => {
						filters.current.filtered_textures = ts;
						if (ts.length > 0) params.set("textures", ts.join(","));
						else params.delete("textures");
						redoSearch();
					}}
					onWearChange={ws => {
						filters.current.filtered_wears = ws;
						if (ws.length > 0) params.set("wears", ws.join(","));
						else params.delete("wears");
						redoSearch();
					}}
					onGradeChange={gs => {
						filters.current.filtered_grades = gs;
						if (gs.length > 0) params.set("grades", gs.join(","));
						else params.delete("grades");
						redoSearch();
					}}
					onClassChange={cs => {
						filters.current.filtered_classes = cs;
						if (cs.length > 0) params.set("classes", cs.join(","));
						else params.delete("classes");
						if (setSelectedClasses) setSelectedClasses(cs);
						redoSearch();
					}}
				/>

				{components.Dropdown && (
					<div className="mt-2 flex w-full flex-col flex-wrap items-center justify-around gap-4 md:flex-row lg:flex-nowrap">
						<components.Dropdown
							label="Sort by"
							selectionMode="single"
							defaultSelectedKeys={[filters.current.sort]}
							labelPlacement="inside"
							className="xs:max-w-40 max-w-28 md:max-w-52"
							onDropdownChange={(c: string[]) => {
								//@ts-ignore
								filters.current.sort = Array.from(c)[0] || "relevant";
								params.set("sort", filters.current.sort);
								redoSearch();
							}}
							options={sort_options.map(option => ({ key: option.value, name: option.label }))}
						/>

						<components.PriceSlider
							min_price={min_slider_value}
							onChange={(limits: any) => {
								filters.current.min_price = limits.min_price;
								filters.current.max_price = limits.max_price;
								redoSearch();
								setHighTierActive(filters.current.min_price! > 5000);
							}}
						/>

						{/* keep flex centered */}
						<div className="w-52 min-w-40" />
					</div>
				)}
			</div>

			<div className="mt-2 flex w-full flex-row justify-between">
				{/* Quickfilter buttons */}
				{selected_classes && (
					<div className="flex w-full flex-row flex-wrap items-center justify-between gap-1 sm:gap-2 lg:flex-nowrap lg:justify-start lg:gap-4">
						{/* Clear Classes */}
						{selected_classes?.length != 0 && <QuickSelectButton text="Clear Classes" isActive onClick={() => setSelectedClasses!([])} />}
						{/* High Tier */}
						<QuickSelectButton
							text="High Tier"
							isActive={high_tier_active}
							onClick={() => {
								if (!high_tier_active) {
									filters.current.min_price = 5000;
									filters.current.max_price = undefined;
									redoSearch();
									setHighTierActive(true);
									setMinSliderValue(5000);
								} else {
									filters.current.min_price = 1;
									filters.current.max_price = undefined;
									redoSearch();
									setHighTierActive(false);
									setMinSliderValue(0);
								}
							}}
						/>
						{/* Item Types */}
						{["Weapons", "Cosmetics", "Taunts"].map(type => {
							const isActive = filters.current.filtered_types.includes(correctType(type));
							return (
								<QuickSelectButton
									key={type}
									text={type}
									isActive={filters.current.filtered_types.includes(correctType(type))}
									onClick={() => {
										if (isActive) {
											filters.current.filtered_types = filters.current.filtered_types.filter(t => t !== correctType(type));
										} else {
											filters.current.filtered_types.push(correctType(type));
										}
										redoSearch();
									}}
								/>
							);
						})}
					</div>
				)}

				<div className="ml-auto hidden min-w-fit whitespace-nowrap text-gray-600 lg:block dark:text-gray-300">
					<p>
						{is_loading
							? "Loading..."
							: !error_state && listings.length > 0
								? `Showing ${Math.min(listings.length, total_listings)} of ${total_listings} results`
								: ""}
					</p>
				</div>
			</div>

			<div className="overflow-y-visible pt-4">
				{error_state && (
					<div className="mb-2 flex w-full justify-center">
						<p className="text-lg text-gray-600 italic dark:text-gray-300">Error fetching items.</p>
					</div>
				)}
				{listings.length === 0 && !is_loading && !error_state && (
					<div className="flex w-full justify-center text-lg text-gray-600 italic dark:text-gray-300">No items found.</div>
				)}

				<div id="cards-container" className="xs:w-full xs:px-0 xs:pl-cards flex w-screen flex-wrap justify-around px-2 pb-2 lg:pr-14 lg:pl-12">
					{listings
						.map(listing => {
							return <ItemCard item={listing} key={listing.item.id} className="ml-cards mb-1" href={makeItemLink(listing.name)} />;
						})
						.concat(new Array(extra_cards).fill(0).map((_, i) => <div key={i} className="w-[212px]" />))}
					{/* fill empty space to prevent layout shift */}
				</div>

				<div ref={bottom_ref} />
				{listings.length < total_listings && !show_more_button ? (
					<div className="mb-2 flex w-full justify-center">
						<Spinner size="lg" />
					</div>
				) : undefined}
				{show_more_button && listings.length < total_listings && !is_loading && (
					<Button
						className="mt-4 w-full"
						size="lg"
						onClick={() => {
							filters.current.page = filters.current.page + 1;
							loadMore();
							setShowMoreButton(false);
							setObserverCallCount(0);
						}}
					>
						Show More
					</Button>
				)}
			</div>
		</div>
	);

	async function redoSearch() {
		const url = params.size > 0 ? pathname + "?" + params : pathname;
		window.history.replaceState(null, "", url);

		setIsLoading(true);

		filters.current.page = 0;
		const result = await doSearch(filters.current);
		if (!result) {
			setIsLoading(false);
			setErrorState(true);
			setListings([]);
			setTotalListings(0);
			return;
		}

		let { items, total } = result;
		if (initial_items && areDefaultFilters()) {
			const filtered_items = items.filter(item => !initial_items.some(i => i.name == item.name));
			items = initial_items.concat(filtered_items);
			total += initial_items.length - (items.length - filtered_items.length);
		}

		setListings(items);
		setTotalListings(total);

		setIsLoading(false);
		if (error_state) setErrorState(false);
	}
	async function loadMore() {
		setIsLoading(true);

		const result = await doSearch(filters.current);
		if (!result) {
			await waitFor(2);
			setIsLoading(false);
			return;
		}

		const { items, total } = result;
		setListings([...listings, ...items]);
		setTotalListings(total);

		setIsLoading(false);
	}

	function parseParam<T>(param: string) {
		const value = params.get(param);
		if (!value) return [];
		return value.split(",").map(v => Number(v)) as T[];
	}
	function parseStringParam<T>(param: string) {
		const value = params.get(param);
		if (!value) return [];
		return value.split(",") as T[];
	}

	function QuickSelectButton({ text, isActive, onClick }: { text: string; isActive: boolean; onClick: () => void }) {
		return (
			<Button
				className={`text-brand border-border flex flex-row rounded-full border-2 shadow-lg transition-all duration-100 ease-in-out hover:border-white hover:shadow-2xl sm:h-10 sm:px-4 md:h-12 md:gap-1 lg:h-14 lg:px-8 ${isActive ? "border-border bg-muted! dark:text-primary-300" : "bg-linear-to-br from-[#ffd29b] to-[#ff5f47] hover:bg-linear-to-br hover:brightness-110"}`}
				size="md"
				onClick={onClick}
			>
				{isActive && <BiX className="size-4 lg:size-6" />}
				<p className="text-medium lg:text-xl">{text}</p>
			</Button>
		);
	}

	function areDefaultFilters() {
		return (
			filter_text.length == 0 &&
			filters.current.filtered_types.length == 0 &&
			filters.current.filtered_qualities.length == 0 &&
			!filters.current.filtered_australium &&
			filters.current.filtered_killstreaks.length == 0 &&
			filters.current.filtered_effects.length == 0 &&
			filters.current.filtered_spells.length == 0 &&
			filters.current.filtered_craftable === undefined &&
			filters.current.filtered_festivized === undefined &&
			filters.current.filtered_textures.length == 0 &&
			filters.current.filtered_wears.length == 0 &&
			filters.current.filtered_grades?.length == 0 &&
			filters.current.filtered_sheens.length == 0 &&
			filters.current.filtered_killstreakers.length == 0 &&
			filters.current.filtered_paints.length == 0 &&
			filters.current.filtered_strange_parts.length == 0 &&
			filters.current.filtered_level == undefined &&
			(!filters.current.filtered_classes || filters.current.filtered_classes.length == 0) &&
			(!filters.current.min_price || filters.current.min_price <= 1) &&
			(!filters.current.max_price || filters.current.max_price >= 10000) &&
			filters.current.sort == "relevant"
		);
	}
	function calculateExtraCards() {
		const card_containter = document.getElementById("cards-container")!;
		let container_width = card_containter.clientWidth;
		if (window.innerWidth <= 768)
			container_width -= 16; // padding px-2 xs:px-0 xs:pl-cards
		else container_width -= 104; // padding lg:pl-12 lg:pr-14

		const card_width = window.innerWidth > 768 ? 212 : 148;
		const max_cards_per_row = Math.floor(container_width / card_width);

		const leftover_cards = listings.length % max_cards_per_row;
		const extra_cards = max_cards_per_row - leftover_cards;
		setExtraCards(extra_cards);
	}

	async function loadComponents() {
		if (!components.Dropdown) {
			const [{ default: Dropdown }, { default: PriceSlider }] = await Promise.all([import("../components/Dropdown"), import("../components/PriceSlider")]);
			setComponents({ Dropdown, PriceSlider });
		}
	}
}

function formatSliderValue(value: number[]): string {
	if (typeof value == "number") return formatValue(value);

	return value.map(v => formatValue(v)).join(" - ");
}
function formatValue(num: number): string {
	return "$ " + calculateSliderValue(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function calculateSliderValue(num: number) {
	let v = Math.pow(100, num);
	if (v < 100) v -= 1; // be 0 when at 0 instead of 1

	return v;
}
/**
 * reverse calculateSliderValue
 */
function calculateSliderPosition(num: number) {
	if (num < 100) num += 1;
	return Math.log10(num) / 2;
}

function correctType(type: string): ItemType {
	switch (type) {
		case "Weapons":
			return "weapon";
		case "Cosmetics":
			return "misc";
		case "Taunts":
			return "taunt";
		default:
			throw "Invalid type";
	}
}
