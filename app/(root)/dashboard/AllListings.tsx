"use client";

import ItemCard from "@/(root)/components/ItemCard/ItemCard";
import { SELLER_FEE } from "@/api/config";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { itemTraitsToSKU } from "@/item/client";
import { showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { calculateFee, calculateFeeWithFee, formatCentsToDollar, makeItemLink, waitFor } from "@/lib/shared/util";
import { PendingTypes } from "@/mongo/MongoItem";
import { BotData } from "@/resources/bots";
import { AllItemInfo, ItemDisplay } from "@/types";
import { AllFilters } from "@/types/listings";
import Link from "next/link";
import { MutableRefObject, useEffect, useMemo, useRef, useState } from "react";
import { BiChevronDown, BiChevronUp, BiDollar, BiSearch } from "react-icons/bi";
import { FaRegQuestionCircle } from "react-icons/fa";
import { LuArrowBigDownDash } from "react-icons/lu";
import { MdFileUpload, MdSwapVert } from "react-icons/md";
import Dropdown from "../components/Dropdown";
import ItemDetailInfo from "../components/ItemCard/ItemDetailInfo";
import ItemImage from "../components/ItemCard/ItemImage";
import ItemFilters from "../components/ItemFilters";
import PriceSlider from "../components/PriceSlider";
import { useUserContext } from "../components/Providers";
import { QualityTextDark } from "../components/QualityColorText";
import SalesChart from "../components/SalesChart";
import TextInput from "../components/TextInput";
import { groupAllItems, groupItems, priceUpdate, ungroupItem, withdrawItemIDs } from "./actions";

const max_page_listings = 50;

const sort_options = [
	{
		label: "Standard",
		value: "standard"
	},
	{
		label: "Price Ascending",
		value: "price_ascending"
	},
	{
		label: "Price Descending",
		value: "price_descending"
	},
	{
		label: "Least Recent Price Update",
		value: "old"
	}
];

type DashboardFilters = AllFilters & {
	sort: "standard" | "price_ascending" | "price_descending" | "old";
	min_price: number;
	max_price?: number;
	only_show_unpriced: boolean;
};

export default function AllListings() {
	const { user } = useUserContext();

	const [shopDescription, setShopDescription] = useState("");
	const [filter_text, setFilterText] = useState("");

	const [deposit_is_loading, setDepositIsLoading] = useState(false);

	// listings
	const [listings, setListings] = useState<ItemDisplay[]>([]); // all listings
	const [filtered_listings, setFilteredListings] = useState<ItemDisplay[]>([]); // listings after applying filter
	const [display_listings, setDisplayListings] = useState<ItemDisplay[]>([]); // listings after paging

	const [current_page, setCurrentPage] = useState(1);
	const [is_loading, setIsLoading] = useState(true);

	const filters = useRef<DashboardFilters>({
		filter_text: "",
		filtered_types: [],
		filtered_qualities: [],
		filtered_killstreaks: [],
		filtered_effects: [],
		filtered_spells: [],
		filtered_textures: [],
		filtered_wears: [],
		filtered_grades: [],
		filtered_sheens: [],
		filtered_killstreakers: [],
		filtered_paints: [],
		filtered_strange_parts: [],
		sort: "standard",
		min_price: 0,
		only_show_unpriced: false
	});

	const [slider_value, setSliderValue] = useState<number[]>([0, 2]);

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

	// pricing popup
	const [is_pricing_modal_open, setPricingModalOpen] = useState(false);
	const [is_withdrawl_modal_open, setWithdrawlModalOpen] = useState(false);
	const openPricingModal = () => setPricingModalOpen(true);
	const changePricingModalOpenState = setPricingModalOpen;
	const openWithdrawlModal = () => setWithdrawlModalOpen(true);
	const [item, setItem] = useState<ItemDisplay | undefined>(undefined);

	const [withdrawl_mode, setWithdrawlMode] = useState(false);
	const [withdraw_selected, setWithdrawSelected] = useState<string[]>([]);
	const [withdraw_in_progress, setWithdrawInProgress] = useState(false);

	// fetch listings
	useEffect(() => {
		setShopDescription(user?.username + "'s Shop");

		const abortController = new AbortController();
		getAllListings(abortController);
		return () => abortController.abort();
	}, []);
	useEffect(() => {
		RefilterListings();
	}, [listings]);
	useEffect(() => {
		setDisplayListingsMod();
	}, [current_page, filtered_listings]);

	return (
		<div>
			<div className="mt-6 mb-4 flex w-full flex-row flex-wrap items-center justify-between gap-2 md:mb-8">
				<div className="text-3xl">{shopDescription}</div>
				<Button onClick={() => openDeposit(setDepositIsLoading)} size="lg" className="ml-auto w-1/4 min-w-40" disabled={deposit_is_loading}>
					{deposit_is_loading ? <Spinner data-icon="inline-start" /> : undefined}
					Deposit items
				</Button>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							variant={withdrawl_mode ? "destructive" : "default"}
							className={withdrawl_mode ? "h-12" : "size-12"}
							onClick={() => {
								if (!withdrawl_mode && !user?.trade_url) return showNotificationError("Please set your trade url in the settings first.");
								setWithdrawlMode(!withdrawl_mode);
							}}
						>
							{withdrawl_mode ? "Cancel" : <MdFileUpload className="text-primary-foreground size-6" />}
						</Button>
					</TooltipTrigger>
					<TooltipContent side="bottom">Select items to withdraw from your shop.</TooltipContent>
				</Tooltip>
			</div>

			<SearchInput
				placeholder="Search Items"
				autoComplete="off"
				isClearable
				startContent={<BiSearch size={25} />}
				value={filter_text}
				onValueChange={setFilterText}
				className="bg-white"
			/>

			<div>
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
						onGradeChange={g => {
							filters.current.filtered_grades = g;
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

					<div className="mt-2 mb-4 flex w-full flex-col flex-wrap items-center justify-around gap-4 md:mb-2 md:flex-row lg:flex-nowrap">
						<Dropdown
							label="Sort by"
							selectionMode="single"
							defaultSelectedKeys={[filters.current.sort]}
							labelPlacement="inside"
							className="xs:max-w-40 max-w-28 md:max-w-52"
							onDropdownChange={(c: string[]) => {
								filters.current.sort = (c[0] as typeof filters.current.sort) || "standard";
								RefilterListings();
							}}
							options={sort_options.map(option => ({ key: option.value, name: option.label }))}
						/>

						<PriceSlider
							onChange={limits => {
								filters.current.min_price = limits.min_price;
								filters.current.max_price = limits.max_price;
								RefilterListings();
							}}
						/>

						<div className="flex flex-row items-center gap-2">
							<Checkbox
								id="only-unpriced"
								className="bg-card"
								checked={filters.current.only_show_unpriced}
								onCheckedChange={checked => {
									filters.current.only_show_unpriced = checked === true;
									RefilterListings();
								}}
							/>
							<Label htmlFor="only-unpriced">Only show unpriced items</Label>
						</div>
					</div>
				</div>
			</div>

			{is_loading ? (
				<div className="mt-8 flex w-full justify-center">
					<Spinner size="lg" />
				</div>
			) : (
				<div>
					<div className="mb-4 flex w-full flex-wrap items-center justify-around gap-3 lg:flex-nowrap">
						{Math.ceil(filtered_listings.length / max_page_listings) > 1 && (
							<ItemPagination
								page={current_page}
								max_pages={Math.ceil(filtered_listings.length / max_page_listings)}
								onChange={setCurrentPage}
								className="mb-0 flex grow justify-center"
							/>
						)}
					</div>

					<div className="pl-cards flex flex-wrap justify-around">
						{display_listings.length == 0 && <p className="text-xl">No items found.</p>}
						{display_listings.map(listing => {
							return (
								<div className="relative z-0 hover:z-30" key={listing.item.id}>
									<ItemCard
										item={listing}
										className="ml-cards rounded-lg"
										hover_disabled={Boolean(listing.pending || withdraw_selected.includes(listing.item.id!))}
										onClick={
											!listing.pending
												? () => {
														if (!withdrawl_mode) {
															setItem(listing);
															openPricingModal();
														} else {
															if (listing.count == 1) clickWithdraw(listing);
															else {
																setItem(listing);
																openWithdrawlModal();
															}
														}
													}
												: undefined
										}
									/>

									<WithdrawOverlay listing={listing} />
									{listing.pending && <PendingOverlay listing={listing} />}
								</div>
							);
						})}
					</div>
					{display_listings.length >= 20 && Math.ceil(filtered_listings.length / max_page_listings) > 1 && (
						<div className="mt-4 flex justify-center">
							<ItemPagination
								page={current_page}
								max_pages={Math.ceil(filtered_listings.length / max_page_listings)}
								onChange={setCurrentPage}
								className="mb-0"
							/>
						</div>
					)}
				</div>
			)}

			{/* Commit withdrawl button in bottom right of screen */}
			{withdrawl_mode && withdraw_selected.length > 0 && (
				<div className="fixed right-4 bottom-4 z-40">
					<Button
						variant="destructive"
						size="lg"
						className="rounded-full"
						disabled={withdraw_in_progress}
						onClick={async () => {
							setWithdrawInProgress(true);

							try {
								const error = await withdrawItemIDs(withdraw_selected);
								if (error) {
									showNotificationError(error);
									setWithdrawSelected([]);
									setWithdrawlMode(false);
								} else {
									await waitFor(1);
									window.location.reload(); // TODO locally set to pending
								}
							} catch (err) {
								showNotificationError("Failed to withdraw items. Please try again later.");
							}

							setWithdrawInProgress(false);
						}}
					>
						{withdraw_in_progress ? <Spinner data-icon="inline-start" /> : undefined}
						<p>Withdraw {withdraw_selected.length} items</p>
					</Button>
				</div>
			)}

			<PricePopup />
			<WithdrawPopup />
		</div>
	);

	function WithdrawOverlay({ listing }: { listing: ItemDisplay }) {
		if (!withdrawl_mode) return undefined;

		const selected_traits = listing.all_traits!.filter(trait => withdraw_selected.includes(trait.id!));
		if (selected_traits.length == 0) return undefined;

		return (
			<div className="absolute inset-0 mb-0 -ml-4" onMouseDown={() => clickWithdraw(listing)}>
				<div className="z-20 flex h-full w-full items-center justify-center rounded-[1.6rem] border-2 border-[#979797d2] bg-[#797979b3]">
					<span className="flex cursor-pointer flex-row flex-wrap items-center gap-1 text-lg text-white">
						<Checkbox checked className="cursor-pointer" />
						<span className="text-lg text-white">Withdraw {listing.count != 1 ? selected_traits.length : ""}</span>
					</span>
				</div>
			</div>
		);
	}
	function PendingOverlay({ listing }: { listing: ItemDisplay }) {
		return (
			<div className="absolute inset-0 mb-0 -ml-4">
				<div className="z-20 flex h-full w-full items-center justify-center rounded-[1.6rem] border-2 border-[#979797d2] bg-[#797979b3]">
					<span className="flex flex-row flex-wrap items-center gap-1 text-lg text-white">
						Pending {listing.pending}
						<Tooltip>
							<TooltipTrigger asChild>
								<Link href="/faq#pending" target="_blank">
									<FaRegQuestionCircle className="text-xl" />
								</Link>
							</TooltipTrigger>
							<TooltipContent side="top">{PendingTooltipText(listing.pending!)}</TooltipContent>
						</Tooltip>
					</span>
				</div>
			</div>
		);
	}
	function PricePopup() {
		if (!item || withdrawl_mode) return <div />;

		const [item_info, setItemInfo] = useState<AllItemInfo | undefined>(undefined);

		useEffect(() => {
			getItemInfo(itemTraitsToSKU(item.item)!, user!.steam_id)
				.then(item_info => {
					if (item_info) setItemInfo(item_info);
				})
				.catch(err => {
					showNotificationError("Failed to get item info");
					console.error(err);
				});

			return () => setItemInfo(undefined);
		}, []);

		return (
			<Dialog open={is_pricing_modal_open} onOpenChange={changePricingModalOpenState}>
				<DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto sm:max-w-4xl" showCloseButton={false}>
					<DialogHeader className="text-center">
						<DialogTitle>
							<Link href={makeItemLink(item.name)} target="_blank">
								<div className="flex flex-row items-center gap-3">
									<ItemImage src={item.img} size={40} className="h-auto" />
									<QualityTextDark text={item.name} quality={item.item.quality} className="text-2xl font-semibold" />
								</div>
							</Link>
							{item.count == 1 || item.pricing_group == -1 ? (
								<div className="ml-6 flex flex-col gap-1 text-base font-normal">
									<ItemDetailInfo item={item!.item} align_center={false} />
								</div>
							) : undefined}
						</DialogTitle>
					</DialogHeader>
					{!showGroupTab() && !showUngroupTag() ? (
						<PricingTab onClose={() => changePricingModalOpenState(false)} />
					) : (
						<Tabs defaultValue="pricing" className="w-full">
							<TabsList className="w-full">
								<TabsTrigger value="pricing" className="flex-1">
									Pricing
								</TabsTrigger>
								<TabsTrigger value="grouping" className="flex-1">
									Grouping
								</TabsTrigger>
							</TabsList>
							<TabsContent value="pricing" className="w-full">
								<PricingTab onClose={() => changePricingModalOpenState(false)} />
							</TabsContent>
							<TabsContent value="grouping" className="flex w-full flex-col gap-8">
								{showGroupTab() && <GroupTab />}
								{showUngroupTag() && <UngroupTab />}
							</TabsContent>
						</Tabs>
					)}
				</DialogContent>
			</Dialog>
		);

		function PricingTab({ onClose }: { onClose: () => void }) {
			const [price, setPrice] = useState("");
			const [description_price, setDescriptionPrice] = useState<number | undefined>(undefined);
			const [price_is_before_fee, setPriceIsBeforeFee] = useState(true);
			const [lowest_price, setLowestPrice] = useState<number | undefined>(undefined);

			const invalid_message = useMemo(() => {
				const validation = parsePrice(price);
				if (validation === false) {
					setDescriptionPrice(undefined);
					return "Invalid price";
				} else {
					if (price_is_before_fee) setDescriptionPrice(subtractFee(validation));
					else setDescriptionPrice(addFee(validation));
				}

				return "";
			}, [price, price_is_before_fee]);

			useEffect(() => {
				if (item_info) setLowestPrice(item_info.lowest_sell_price);
			}, [item_info]);

			return (
				<div>
					{/* Price Input */}
					<div className="flex flex-row items-center justify-center gap-3">
						<TextInput
							placeholder={
								price_is_before_fee ? formatCentsToDollar(item!.cents, false).slice(2) : formatCentsToDollar(subtractFee(item!.cents), false).slice(2)
							}
							size="lg"
							className="w-full max-w-none md:w-1/2"
							autoComplete="off"
							autoFocus
							isInvalid={invalid_message !== ""}
							errorMessage={invalid_message}
							value={price}
							onValueChange={setPrice}
							description={makeDescription()}
							startContent={<BiDollar className="text-muted-foreground pointer-events-none shrink-0 text-2xl" />}
						/>
					</div>

					<div className="mt-4 flex w-full flex-row flex-wrap items-center gap-5 md:flex-nowrap">
						<div className="flex w-full flex-col flex-wrap gap-1 lg:flex-nowrap">
							<p className="text-lg">Lowest Seller</p>
							{!item_info ? (
								<Skeleton className="h-10 w-full rounded-md" />
							) : lowest_price ? (
								<div className="flex w-full flex-row gap-2">
									<Tooltip>
										<div className="min-w-0 flex-1">
											<TooltipTrigger asChild>
												<Button
													className="w-full"
													disabled={!item_info}
													onClick={() => {
														onClose();
														updateItemPrice(item!, lowest_price);
													}}
												>
													<p className="text-lg">{formatCentsToDollar(lowest_price)}</p>
												</Button>
											</TooltipTrigger>
										</div>
										<TooltipContent side="bottom">Match the price of the lowest listing.</TooltipContent>
									</Tooltip>
									{lowest_price > 1 && (
										<Tooltip>
											<div className="min-w-0 flex-1">
												<TooltipTrigger asChild>
													<Button
														className="w-full"
														disabled={!item_info}
														onClick={() => {
															onClose();
															updateItemPrice(item!, lowest_price - 1);
														}}
													>
														<div className="flex flex-row items-center gap-1">
															<LuArrowBigDownDash size={20} />
															<p>Undercut</p>
														</div>
													</Button>
												</TooltipTrigger>
											</div>
											<TooltipContent side="bottom">Undercut the lowest listing.</TooltipContent>
										</Tooltip>
									)}
								</div>
							) : (
								<p className="w-full text-center text-lg">No Sellers</p>
							)}
						</div>
					</div>

					{/* Sales History */}
					{item_info?.daily_sales.length ? (
						<div className="mt-4">
							<p className="mb-1 text-lg">Sales history</p>
							<div className="h-full w-full">
								<SalesChart daily_sales={item_info.daily_sales} />
							</div>
						</div>
					) : undefined}

					{/* Commit */}
					<div className="mt-4 mb-1 flex w-full flex-row items-center gap-3">
						{item?.cents != 0 && (
							<Button
								variant="ghost"
								onClick={async () => {
									onClose();
									await updateItemPrice(item!, 0);
								}}
							>
								Remove Listing
							</Button>
						)}
						<Button variant="destructive" onClick={onClose} className="ml-auto">
							Cancel
						</Button>
						<Button
							disabled={invalid_message !== ""}
							onClick={async () => {
								const new_price = price_is_before_fee ? parsePrice(price) : description_price;
								if (new_price === false || new_price === undefined) return;
								onClose();
								await updateItemPrice(item!, new_price);
							}}
						>
							{!item?.cents ? "List" : "Update"}
						</Button>
					</div>
				</div>
			);

			async function updateItemPrice(item: ItemDisplay, new_price: number) {
				const old_price = item.cents;
				if (new_price == old_price) return successMessage();

				updateLocalPrice(item, new_price);
				setItem(undefined);

				const old_timestamp = item.last_price_update;
				if (shouldRefilterOnPriceChange(new_price)) RefilterListings();

				try {
					await priceUpdate(item, new_price);
					successMessage();
				} catch (err) {
					updateLocalPrice(item, old_price, old_timestamp);
					if (new_price != 0) showNotificationError("Failed to update price");
					else showNotificationError("Failed to remove listing");
					if (shouldRefilterOnPriceChange(new_price)) RefilterListings();
				}

				function successMessage() {
					if (new_price! != 0) showNotification("Price updated");
					else showNotification("Listing removed");
				}
			}
			function parsePrice(price: string) {
				if (price === "") return item!.cents; // no changes
				const match = price.match(/^(\d+)?\.?(\d{1,2})?$/);
				if (!match) return false;

				const new_price = Math.round(parseFloat(match[0]) * 100);
				if (new_price < 0 || isNaN(new_price)) return false;
				return new_price;
			}

			function subtractFee(price: number) {
				const fee = user?.fixed_fee || SELLER_FEE;
				return price - calculateFee(price, fee);
			}
			function addFee(price: number) {
				const fee = user?.fixed_fee || SELLER_FEE;
				return price + calculateFeeWithFee(price, fee);
			}
			function makeDescription() {
				if (!description_price) return "";

				const front_text = price_is_before_fee ? "You will receive: " : "Buyer will pay: ";

				return (
					<div className="flex flex-row justify-between gap-2">
						<p className="mt-1">{front_text + formatCentsToDollar(description_price)}</p>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="ghost"
									size="icon-sm"
									onClick={() => {
										setPriceIsBeforeFee(!price_is_before_fee);
										setPrice((description_price / 100).toFixed(2));
									}}
								>
									<MdSwapVert className="text-xl" />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{price_is_before_fee ? "Enter amount you will receive" : "Enter amount buyer will pay"}</TooltipContent>
						</Tooltip>
					</div>
				);
			}
		}
		function showGroupTab() {
			return listings.find(l => l.name == item?.name && l.item.id != item?.item.id);
		}
		function showUngroupTag() {
			return item?.count != 1;
		}
		function GroupTab() {
			const group_items = listings
				.filter(l => l.name == item?.name && l.item.id != item?.item.id)
				.sort((a, b) => b.cents - a.cents + (b.count || 1) - (a.count || 1));
			if (group_items.length == 0) return <div />;

			return (
				<div>
					<div className="flex flex-col gap-2">
						<div className="flex flex-col gap-1">
							<p>This item can be grouped with other items of the same type.</p>
							<p>Grouping items will assign them the same price.</p>
						</div>

						{group_items.length > 1 && (
							<div className="ml-auto">
								<Button className="float-right" onClick={() => optimisticGroupAll(item!)}>
									Group all
								</Button>
							</div>
						)}

						{group_items.map(group_item => (
							<div key={group_item.item.id!}>
								<div className="flex flex-row items-center gap-2">
									<ItemImage src={group_item.img} size={40} className="hidden md:block" />
									<div className="flex flex-col font-semibold">
										<p>{group_item.name}</p>
										<p>
											{group_item.count} currently listed at {formatCentsToDollar(group_item.cents)}
										</p>
									</div>

									<div className="ml-auto w-max">
										<Button className="float-right" onClick={() => optimisticGroup(item!, group_item)}>
											{group_item.cents ? "Group at " + formatCentsToDollar(group_item.cents) : "Group"}
										</Button>
									</div>
								</div>
								<div className="ml-2">
									<ItemDetailInfo item={group_item} />
								</div>
							</div>
						))}
					</div>
				</div>
			);
		}
		function UngroupTab() {
			if (!item) return <div />;

			return (
				<div className="flex flex-col gap-1">
					<p>Ungrouping this item will separate it from the grouped items.</p>

					{item.all_traits?.map((traits, i) => {
						return (
							<div key={i}>
								<div className="flex flex-row items-center gap-1">
									<div className="flex flex-col">
										<div className="flex flex-row items-center gap-2">
											<ItemImage src={item.img} size={40} className="hidden md:block" />
											<p className="font-semibold">{item.name}</p>
										</div>
										<div className="mb-2 ml-2 flex flex-col gap-1">
											<ItemDetailInfo item={traits} />
										</div>
									</div>
									<div className="my-auto ml-auto w-max">
										<Button className="float-right" onClick={() => optimisticUngroup(item, traits.id!)}>
											Ungroup
										</Button>
									</div>
								</div>

								{i != item.all_traits!.length - 1 && <Separator />}
							</div>
						);
					})}
				</div>
			);
		}

		async function optimisticGroup(item: ItemDisplay, group_item: ItemDisplay) {
			const sku = itemTraitsToSKU(item.item)!;

			group_item.all_traits! = group_item.all_traits!.concat(item.all_traits || []);
			group_item.count! += item.count || 1;

			const remove_index = listings.findIndex(listing => listing.item.id === item.item.id);
			if (remove_index == -1) return showNotificationError("Failed to group item.");
			setListings(prev => {
				const new_listings = [...prev];
				new_listings.splice(remove_index, 1);
				return new_listings;
			});

			setItem(undefined);

			try {
				let new_group_id;
				if (group_item.pricing_group != -1) new_group_id = await groupItems(item.item.id!, sku, group_item.pricing_group, undefined, item.pricing_group);
				else new_group_id = await groupItems(item.item.id!, sku, undefined, group_item.item.id!, item.pricing_group);
				if (new_group_id == undefined) throw "";

				if (group_item.pricing_group == -1) {
					setListings(prev => {
						const new_listings = [...prev];
						const new_grouped_items_index = new_listings.findIndex(listing => listing.item.id == group_item.item.id);
						new_listings[new_grouped_items_index].pricing_group = new_group_id;
						return new_listings;
					});
				}

				showNotification("Grouped item.");
			} catch {
				showNotificationError("Failed to group item.");
				setTimeout(() => window.location.reload(), 500);
			}
		}
		async function optimisticGroupAll(item: ItemDisplay) {
			const sku = itemTraitsToSKU(item.item)!;

			const new_item: ItemDisplay = {
				...item,
				all_traits: [],
				cents: 0,
				count: 0,
				pricing_group: 0
			};

			let first_index = -1;
			const new_listings = [...listings];
			for (let i = 0; i < new_listings.length; i++) {
				if (new_listings[i].name == new_item.name && !new_listings[i].pending) {
					if (first_index == -1) first_index = i;
					new_item.all_traits = new_item.all_traits!.concat(new_listings[i].all_traits || []);
					new_item.count! += new_listings[i].count || 1;
					new_listings.splice(i, 1);
					i--;
				}
			}
			new_listings.splice(first_index, 0, new_item);
			setListings(new_listings);

			setItem(undefined);

			try {
				let new_group_id = await groupAllItems(sku);
				if (new_group_id == undefined) throw "";

				setListings(prev => {
					const new_listings = [...prev];
					const new_grouped_items_index = new_listings.findIndex(listing => listing.item.id == item.item.id);
					new_listings[new_grouped_items_index].pricing_group = new_group_id;
					return new_listings;
				});

				showNotification("Grouped items.");
			} catch {
				showNotificationError("Failed to group items.");
				setTimeout(() => window.location.reload(), 500);
			}
		}
		async function optimisticUngroup(item: ItemDisplay, id: string) {
			const index = item.all_traits!.findIndex(trait => trait.id === id);
			if (index != -1) {
				const new_traits = item.all_traits!.splice(index, 1);
				if (index == 0 && item.all_traits![0]) item.item = item.all_traits![0];
				item.count!--;

				const listings_index = listings.findIndex(listing => listing.item.id === item.item.id);
				if (listings_index) updateListing(listings_index, item);

				const new_item = { ...item };
				new_item.item = new_traits[0];
				new_item.all_traits = new_traits;
				new_item.count = 1;
				new_item.pricing_group = -1;

				addListing(new_item, listings_index + 1);
				setItem(undefined);
			}

			try {
				const success = await ungroupItem(id);
				if (!success) throw "";
				showNotification("Ungrouped item.");
			} catch {
				showNotificationError("Failed to ungroup item.");
				setTimeout(() => window.location.reload(), 500);
			}
		}
	}
	function WithdrawPopup() {
		if (!item || !withdrawl_mode) return <div />;

		const [amount, setAmount] = useState(item.count!);
		const [selected, setSelected] = useState<string[]>([]);

		function handleWithdrawModalOpenChange(open: boolean) {
			if (!open) {
				setWithdrawSelected(prev => prev.concat(selected));
				setSelected([]);
			}
			setWithdrawlModalOpen(open);
		}

		return (
			<Dialog open={is_withdrawl_modal_open} onOpenChange={handleWithdrawModalOpenChange}>
				<DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
					<DialogHeader className="text-center">
						<DialogTitle>
							<Link href={makeItemLink(item.name)} target="_blank">
								<div className="flex flex-row items-center gap-3">
									<ItemImage src={item.img} size={40} className="h-auto" />
									<QualityTextDark text={item.name} quality={item.item.quality} className="text-2xl font-semibold" />
								</div>
							</Link>
						</DialogTitle>
					</DialogHeader>

					<p>Select which items to withdraw</p>
					<div className="flex min-h-10 flex-row items-end gap-3">
						<TextInput label="Amount" type="number" min={1} max={item.count} value={String(amount)} onValueChange={v => setAmount(parseInt(v) || 1)} />
						<Button onClick={selectAmount}>Select {amount}</Button>
					</div>

					<p>Or select single items</p>
					{item.all_traits?.map(trait => (
						<Field key={trait.id!} className="border-border w-full border-b pb-2" orientation="horizontal">
							<Checkbox checked={selected.includes(trait.id!)} onCheckedChange={checked => checkboxUpdate(trait.id!, checked === true)} id={trait.id!} />
							<Label htmlFor={trait.id!} className="w-full">
								<div>
									<div className="ml-1 flex flex-row items-center gap-2">
										<ItemImage src={item.img} size={40} className="hidden sm:block" />
										<p className="flex flex-col font-semibold">{item.name}</p>
									</div>
									<div className="ml-6 flex flex-col gap-1 text-base font-normal">
										<ItemDetailInfo item={trait} />
									</div>
								</div>
							</Label>
						</Field>
					))}

					<div className="sticky bottom-2 ml-auto hidden md:block">
						<Button variant="destructive" size="lg" className="rounded-full" onClick={() => handleWithdrawModalOpenChange(false)}>
							<p>Select</p>
						</Button>
					</div>
					<div className="h-4 md:hidden" />
				</DialogContent>
			</Dialog>
		);

		function selectAmount() {
			const selected_ids = item?.all_traits!.slice(0, amount).map(trait => trait.id!) as string[];

			setSelected(selected_ids);
		}
		function checkboxUpdate(id: string, checked: boolean) {
			if (checked) {
				setSelected(selected.concat(id));
			} else {
				setSelected(selected.filter(trait_id => trait_id != id));
			}
		}
	}

	function updateLocalPrice(item: ItemDisplay, cents: number, update_timestamp = Date.now()) {
		const index = listings.findIndex(listing => listing.item.id === item.item.id);
		if (index != -1) {
			listings[index].cents = cents;
			listings[index].last_price_update = update_timestamp;
		}
	}

	function clickWithdraw(item: ItemDisplay) {
		const ids = item.all_traits?.map(trait => trait.id!) || [];
		const any_selected = ids.find(id => withdraw_selected.includes(id));
		if (any_selected) {
			setWithdrawSelected(withdraw_selected.filter(id => !ids.includes(id)));
		} else {
			setWithdrawSelected(withdraw_selected.concat(ids));
		}
	}

	function filterListings(listings: ItemDisplay[]) {
		if (!anyFiltersSet(filters)) return listings;

		const results = [];
		const filter_text_lower_case = filters.current.filter_text.toLowerCase();
		for (let listing of listings) {
			if (
				(!filter_text_lower_case || listing.name.toLowerCase().includes(filter_text_lower_case)) &&
				(filters.current.filtered_types.length == 0 || filters.current.filtered_types.includes(listing.item.type!)) &&
				(filters.current.filtered_qualities.length == 0 || filters.current.filtered_qualities.includes(listing.item.quality || 6)) &&
				(filters.current.filtered_killstreaks.length == 0 || filters.current.filtered_killstreaks.includes(listing.item.killstreak || 0)) &&
				(filters.current.filtered_effects.length == 0 || (listing.item.unusual && filters.current.filtered_effects.includes(listing.item.unusual))) &&
				(filters.current.filtered_craftable === undefined ||
					(filters.current.filtered_craftable === true && (listing.item.craftable || listing.item.craftable === undefined)) ||
					(filters.current.filtered_craftable === false && listing.item.craftable === false)) &&
				(filters.current.filtered_textures.length == 0 ||
					(listing.item.texture !== undefined && filters.current.filtered_textures.includes(listing.item.texture))) &&
				(filters.current.filtered_wears.length == 0 || (listing.item.wear && filters.current.filtered_wears.includes(listing.item.wear))) &&
				(filters.current.filtered_grades!.length == 0 || (listing.item.grade && filters.current.filtered_grades!.includes(listing.item.grade))) &&
				// check all sub items for individual traits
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
				(!filters.current.filtered_level || (listing.item.level && listing.item.level == filters.current.filtered_level)) &&
				(!filters.current.min_price || listing.cents >= filters.current.min_price) &&
				(!filters.current.max_price || listing.cents <= filters.current.max_price) &&
				(!filters.current.only_show_unpriced || listing.cents == 0)
			) {
				results.push(listing);
			}
		}

		if (filters.current.sort == "standard") {
			results.sort((a, b) => (a.cents === 0 ? 0 : 1) - (b.cents === 0 ? 0 : 1));
		} else if (filters.current.sort == "price_ascending") results.sort((a, b) => a.cents - b.cents);
		else if (filters.current.sort == "price_descending") results.sort((a, b) => b.cents - a.cents);
		else if (filters.current.sort == "old") results.sort((a, b) => a.last_price_update! - b.last_price_update!);

		return results;
	}

	async function getAllListings(abortController: AbortController) {
		let fetch_page = 0;
		let more_listings = true;
		while (more_listings) {
			let new_listings;
			new_listings = await makeFetch<{
				listings: ItemDisplay[];
				more: boolean;
			}>(`/api/private/listings?page=${fetch_page}`, { signal: abortController.signal });
			if (!new_listings) {
				if (is_loading) setIsLoading(false);
				break;
			}

			const new_objs = new_listings.listings;

			setListings(prevListings => {
				return prevListings.concat(new_objs);
			});
			if (is_loading) setIsLoading(false);

			more_listings = new_listings.more;
			fetch_page++;
		}
	}
	function RefilterListings() {
		setFilteredListings(filterListings(listings));
	}
	function shouldRefilterOnPriceChange(new_price: number) {
		return (
			filters.current.sort != "standard" ||
			filters.current.min_price > new_price ||
			(filters.current.max_price && filters.current.max_price < new_price) ||
			(filters.current.only_show_unpriced && new_price != 0)
		);
	}
	function setDisplayListingsMod() {
		const start = (current_page - 1) * max_page_listings;
		const end = start + max_page_listings;

		setDisplayListings(filtered_listings.slice(start, end));
	}

	function updateListing(index: number, new_listing: ItemDisplay) {
		setListings(prevListings => {
			const newListings = [...prevListings];
			newListings[index] = new_listing;
			return newListings;
		});
	}
	function addListing(new_listing: ItemDisplay, index: number) {
		setListings(prevListings => {
			const newListings = [...prevListings];
			newListings.splice(index, 0, new_listing);
			return newListings;
		});
	}
}

function anyFiltersSet(filters: MutableRefObject<DashboardFilters>) {
	return (
		filters.current.filter_text != "" ||
		filters.current.filtered_types.length > 0 ||
		filters.current.filtered_qualities.length > 0 ||
		filters.current.filtered_killstreaks.length > 0 ||
		filters.current.filtered_effects.length > 0 ||
		filters.current.filtered_spells.length > 0 ||
		filters.current.filtered_craftable != undefined ||
		filters.current.filtered_textures.length > 0 ||
		filters.current.filtered_wears.length > 0 ||
		filters.current.filtered_grades!.length > 0 ||
		filters.current.filtered_sheens.length > 0 ||
		filters.current.filtered_killstreakers.length > 0 ||
		filters.current.filtered_paints.length > 0 ||
		filters.current.filtered_strange_parts.length > 0 ||
		filters.current.filtered_level != undefined ||
		filters.current.min_price > 0 ||
		filters.current.max_price != undefined ||
		filters.current.only_show_unpriced ||
		filters.current.sort != "standard"
	);
}
function getItemInfo(sku: string, steam_id: string) {
	return makeFetch<AllItemInfo>(`/api/private/item/${sku}?steam_id=${steam_id}`);
}

async function openDeposit(setDepositIsLoading: (isLoading: boolean) => void) {
	setDepositIsLoading(true);

	const bot = await makeFetch<BotData>(`/api/private/user/deposit/bot`);

	setDepositIsLoading(false);

	if (bot) window.open(bot?.trade_url, "_blank");
	else showNotificationError("Could not find non-full deposit bot.");
}

function PendingTooltipText(pending_type: PendingTypes) {
	switch (pending_type) {
		case "sale":
			return "Item is being sold";
		case "withdrawal":
			return "Item is being withdrawn";
		case "review":
			return "Item has been sold, but is reviewed by a human. Click for more info.";
		case "bot issue":
			return (
				<div>
					The Bot containing this item is offline or has another issue. Click for more info.
					{/* <p className="mt-4 font-semibold">
						Currently, one of our bots is unable to trade after a password reset. It will be able to trade on the 12th of July, at which point all items will
						be available again.
					</p> */}
				</div>
			);
		default:
			return "Pending";
	}
}
