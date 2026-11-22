"use client";

import ItemCard from "@/(root)/components/ItemCard/ItemCard";
import ItemFilters from "@/(root)/components/ItemFilters";
import { fetchListings } from "@/lib/client/ListingManager";
import { makeItemLink } from "@/lib/shared/util";
import { ItemDisplay } from "@/types";
import { AllFilters } from "@/types/listings";
import { Button } from "@/components/ui/button";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ChevronDownIcon, ChevronUpIcon, SearchIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const max_listings_per_page_options = [5, 10, 25, 50, 100, 500];

export default function AllListings({ steam_id }: { steam_id?: string }) {
	const [filtered_listings, setFilteredListings] = useState<ItemDisplay[]>([]);
	const [display_listings, setDisplayListings] = useState<ItemDisplay[]>([]);
	const [search_text, setSearchText] = useState("");

	const [current_page, setCurrentPage] = useState(1);
	const [max_page_listings, setMaxPageListings] = useState(50);
	const [is_loading, setIsLoading] = useState(true);

	const { changeCurrentPage, changeListingsPerPage, RefilterListings } = useMemo(
		() =>
			fetchListings<ItemDisplay>({
				url: "/api/private/listings/" + steam_id,
				current_page,
				listings_per_page: max_page_listings,
				filter: filterListings,
				onChangedFilteredListings: setFilteredListings,
				onChangedDisplayListings: display_listings => {
					setDisplayListings(display_listings);
					if (is_loading) setIsLoading(false);
				}
			}),
		[]
	);

	const filters = useRef<AllFilters>({
		filter_text: "",
		filtered_types: [],
		filtered_qualities: [],
		filtered_australium: undefined,
		filtered_killstreaks: [],
		filtered_effects: [],
		filtered_spells: [],
		filtered_craftable: undefined,
		filtered_textures: [],
		filtered_wears: [],
		filtered_sheens: [],
		filtered_killstreakers: [],
		filtered_paints: [],
		filtered_strange_parts: [],
		filtered_level: undefined
	});

	const [is_filter_open, setIsFilterOpen] = useState(false);
	const [max_height, setMaxHeight] = useState("0px");
	const content_ref = useRef<HTMLDivElement>(null);
	const toggleFilterOpen = () => {
		setIsFilterOpen(!is_filter_open);
	};
	useEffect(() => {
		if (is_filter_open && content_ref.current) {
			setMaxHeight(`${content_ref.current.scrollHeight}px`);
		} else {
			setMaxHeight("0px");
		}
	}, [is_filter_open]);

	useEffect(() => {
		changeCurrentPage(current_page);
	}, [current_page]);
	useEffect(() => {
		changeListingsPerPage(max_page_listings);
	}, [max_page_listings]);

	const total_pages = Math.ceil(filtered_listings.length / max_page_listings);

	return (
		<div>
			<SearchInput
				value={search_text}
				onValueChange={value => {
					setSearchText(value);
					filters.current.filter_text = value;
					RefilterListings();
				}}
				placeholder="Search Listings"
				autoComplete="off"
				isClearable
				startContent={<SearchIcon />}
			/>

			<div>
				<Button className="mt-2 w-full" variant="secondary" size="sm" onClick={toggleFilterOpen}>
					{is_filter_open ? (
						<>
							<ChevronUpIcon data-icon="inline-start" />
							Hide Filters
							<ChevronUpIcon data-icon="inline-end" />
						</>
					) : (
						<>
							<ChevronDownIcon data-icon="inline-start" />
							Show Filters
							<ChevronDownIcon data-icon="inline-end" />
						</>
					)}
				</Button>

				<div
					ref={content_ref}
					className={"transition-max-height duration-300 " + (is_filter_open ? "my-2" : "my-1 overflow-hidden")}
					style={{ maxHeight: max_height }}
				>
					<ItemFilters
						showAll
						showClasses={false}
						showMinRemainingUses={false}
						onTypeChange={types => {
							filters.current.filtered_types = types;
							RefilterListings();
						}}
						onQualityChange={qs => {
							filters.current.filtered_qualities = qs;
							RefilterListings();
						}}
						onAustralianChange={a => {
							filters.current.filtered_australium = a;
							RefilterListings();
						}}
						onKillstreakChange={ks => {
							filters.current.filtered_killstreaks = ks;
							RefilterListings();
						}}
						onEffectChange={es => {
							filters.current.filtered_effects = es;
							RefilterListings();
						}}
						onSpellChange={ss => {
							filters.current.filtered_spells = ss;
							RefilterListings();
						}}
						onCraftableChange={c => {
							filters.current.filtered_craftable = c;
							RefilterListings();
						}}
						onTextureChange={ts => {
							filters.current.filtered_textures = ts;
							RefilterListings();
						}}
						onWearChange={ws => {
							filters.current.filtered_wears = ws;
							RefilterListings();
						}}
						onSheenChange={ss => {
							filters.current.filtered_sheens = ss;
							RefilterListings();
						}}
						onKillstreakerChange={ks => {
							filters.current.filtered_killstreakers = ks;
							RefilterListings();
						}}
						onPaintChange={ps => {
							filters.current.filtered_paints = ps;
							RefilterListings();
						}}
						onStrangePartChange={sps => {
							filters.current.filtered_strange_parts = sps;
							RefilterListings();
						}}
						onLevelChange={l => {
							filters.current.filtered_level = l;
							RefilterListings();
						}}
					/>
				</div>
			</div>

			{!is_loading ? (
				<div>
					<div className="mb-4 flex w-full flex-wrap items-center justify-around gap-3 lg:flex-nowrap">
						<div className="hidden min-w-40 lg:block" />
						{total_pages > 1 && <ItemPagination page={current_page} max_pages={total_pages} onChange={setCurrentPageItems} className="flex grow justify-center" />}
						<div className="ml-auto flex max-w-40 flex-col gap-1">
							<Label className="text-muted-foreground text-xs">Listings per page</Label>
							<Select value={String(max_page_listings)} onValueChange={value => setCurrentPageItems(current_page, filtered_listings, Number(value))}>
								<SelectTrigger className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{max_listings_per_page_options.map(amount => (
											<SelectItem key={amount} value={String(amount)}>
												{amount}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
					</div>

					{display_listings.length === 0 ? (
						<div className="text-muted-foreground flex w-full justify-center text-lg italic">No items found.</div>
					) : (
						<div className="pl-cards mb-4 flex flex-wrap justify-around gap-0">
							{display_listings.map(listing => {
								return (
									<div className="relative z-0 hover:z-30" key={listing.item.id}>
										<ItemCard
											item={listing}
											className="ml-cards rounded-lg"
											hover_disabled={Boolean(listing.pending)}
											href={!listing.pending ? makeItemLink(listing.name) : undefined}
										/>

										{listing.pending && (
											<div className="absolute inset-0 z-20 mb-0 -ml-4">
												<div className="z-20 flex h-full w-full items-center justify-center rounded-[1.6rem] border-2 border-[#979797d2] bg-[#797979b3]">
													<p className="text-lg text-white">Pending {listing.pending}</p>
												</div>
											</div>
										)}
									</div>
								);
							})}
						</div>
					)}
					{display_listings.length >= 20 && total_pages > 1 && (
						<div className="mt-4 flex justify-center">
							<ItemPagination page={current_page} max_pages={total_pages} onChange={setCurrentPageItems} />
						</div>
					)}
				</div>
			) : (
				<div className="mt-8 flex w-full justify-center">
					<Spinner size="lg" />
				</div>
			)}
		</div>
	);

	function setCurrentPageItems(page = current_page, filtered = filtered_listings, max_listings = max_page_listings) {
		if (max_listings != max_page_listings) {
			const current_middle_listing = (page - 1) * max_page_listings + 1;
			page = Math.ceil(current_middle_listing / max_listings);

			setMaxPageListings(max_listings);
		}
		if (page != current_page) setCurrentPage(page);

		const start = (page - 1) * max_listings;
		const end = start + max_listings;
		setDisplayListings(filtered.slice(start, end));
	}

	function filterListings(listings: ItemDisplay[]) {
		if (!anyFiltersSet()) return listings;

		const results = [];
		const filter_text_lower_case = filters.current.filter_text.toLowerCase();
		for (let listing of listings) {
			if (
				(!filter_text_lower_case || listing.name.toLowerCase().includes(filter_text_lower_case)) &&
				(filters.current.filtered_types.length == 0 || filters.current.filtered_types.includes(listing.item.type!)) &&
				(filters.current.filtered_qualities.length == 0 || filters.current.filtered_qualities.includes(listing.item.quality || 6)) &&
				(filters.current.filtered_australium === undefined || Boolean(listing.item.australium) == filters.current.filtered_australium) &&
				(filters.current.filtered_killstreaks.length == 0 || filters.current.filtered_killstreaks.includes(listing.item.killstreak || 0)) &&
				(filters.current.filtered_effects.length == 0 || (listing.item.unusual && filters.current.filtered_effects.includes(listing.item.unusual))) &&
				(filters.current.filtered_craftable === undefined ||
					(filters.current.filtered_craftable === true && (listing.item.craftable || listing.item.craftable === undefined)) ||
					(filters.current.filtered_craftable === false && listing.item.craftable === false)) &&
				(filters.current.filtered_textures.length == 0 ||
					(listing.item.texture !== undefined && filters.current.filtered_textures.includes(listing.item.texture))) &&
				(filters.current.filtered_wears.length == 0 || (listing.item.wear && filters.current.filtered_wears.includes(listing.item.wear))) &&
				(filters.current.filtered_spells.length == 0 ||
					(listing.item.spells && listing.all_traits?.some(item => item.spells!.some(spell => filters.current.filtered_spells.includes(spell))))) &&
				(filters.current.filtered_sheens.length == 0 ||
					(listing.item.killstreak_sheen && listing.all_traits?.some(item => filters.current.filtered_sheens.includes(item.killstreak_sheen!)))) &&
				(filters.current.filtered_killstreakers.length == 0 ||
					(listing.item.killstreaker && listing.all_traits?.some(item => filters.current.filtered_killstreakers.includes(item.killstreaker!)))) &&
				(filters.current.filtered_paints.length == 0 ||
					(listing.item.paint && listing.all_traits?.some(item => filters.current.filtered_paints.includes(item.paint!)))) &&
				(filters.current.filtered_strange_parts.length == 0 ||
					(listing.item.strange_parts &&
						listing.all_traits?.some(item => item.strange_parts?.some(part => filters.current.filtered_strange_parts.includes(part))))) &&
				(!filters.current.filtered_level || (listing.item.level && listing.item.level == filters.current.filtered_level))
			) {
				results.push(listing);
			}
		}

		return results;
	}

	function anyFiltersSet() {
		return (
			filters.current.filter_text != "" ||
			filters.current.filtered_types.length > 0 ||
			filters.current.filtered_qualities.length > 0 ||
			filters.current.filtered_australium != undefined ||
			filters.current.filtered_killstreaks.length > 0 ||
			filters.current.filtered_effects.length > 0 ||
			filters.current.filtered_spells.length > 0 ||
			filters.current.filtered_craftable != undefined ||
			filters.current.filtered_textures.length > 0 ||
			filters.current.filtered_wears.length > 0 ||
			filters.current.filtered_sheens.length > 0 ||
			filters.current.filtered_killstreakers.length > 0 ||
			filters.current.filtered_paints.length > 0 ||
			filters.current.filtered_strange_parts.length > 0 ||
			filters.current.filtered_level != undefined
		);
	}
}
