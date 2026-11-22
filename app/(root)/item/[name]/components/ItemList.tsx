"use client";

import ItemDetailInfo from "@/(root)/components/ItemCard/ItemDetailInfo";
import ItemImage from "@/(root)/components/ItemCard/ItemImage";
import ItemFilters from "@/(root)/components/ItemFilters";
import { useCartContext, useUserContext } from "@/(root)/components/Providers";
import { searchItems } from "@/api/controllers/listings";
import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import EKillstreakSheen from "@/item/shared/enums/EKillstreakSheen";
import EKillstreaker from "@/item/shared/enums/EKillstreaker";
import ESpells from "@/item/shared/enums/ESpells";
import EStrangeParts from "@/item/shared/enums/EStrangeParts";
import { redirectClientToLogin, showNotification } from "@/lib/client";
import { formatCentsToDollar, waitFor } from "@/lib/shared/util";
import { CartSpecificItem, ItemSearch, ItemSearchResponseItem, StaticItemInfo } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ItemPagination } from "@/components/ui/item-pagination";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BiCartDownload } from "react-icons/bi";
import { FaSteamSymbol } from "react-icons/fa6";

export default function ItemListBody({ item_info }: { item_info: StaticItemInfo }) {
	const { setCheckoutItems, addToCart } = useCartContext();
	const { user } = useUserContext();

	const router = useRouter();

	const [items, setItems] = useState([] as ItemSearchResponseItem[]);
	const [initial_items, setInitialItems] = useState([] as ItemSearchResponseItem[]);
	const [is_loading, setIsLoading] = useState(true);

	const type = item_info.item.type;
	const show_sheens = Boolean(item_info.item.killstreak && item_info.item.killstreak >= EItemKillstreak["Specialized Killstreak"]);
	const show_killstreakers = Boolean(item_info.item.killstreaker && item_info.item.killstreaker >= EItemKillstreak["Professional Killstreak"]);
	const show_paints = item_info.item.type == "misc";
	const show_spells = item_info.item.type == "weapon" || item_info.item.type == "misc";
	const show_strange_parts = item_info.item.type == "weapon";
	const show_min_remaining_uses = Boolean(item_info.item.max_uses && item_info.item.max_uses > 1);
	const show_level = type == "weapon" || type == "misc" || type == "taunt";
	const show_anything = show_sheens || show_killstreakers || show_paints || show_spells || show_strange_parts || show_min_remaining_uses || show_level;

	const [filtered_spells, setFilteredSpells] = useState<ESpells[]>([]);
	const [filtered_sheens, setFilteredSheens] = useState<EKillstreakSheen[]>([]);
	const [filtered_killstreakers, setFilteredKillstreakers] = useState<EKillstreaker[]>([]);
	const [filtered_paints, setFilteredPaints] = useState<number[]>([]);
	const [filtered_strange_parts, setFilteredStrangeParts] = useState<EStrangeParts[]>([]);
	const [filtered_min_remaining_uses, setFilteredMinRemainingUses] = useState<number | undefined>(undefined);
	const [filtered_level, setFilteredLevel] = useState<number | undefined>(undefined);

	const [page, setPage] = useState(1);
	const [max_pages, setMaxPages] = useState(1);
	const [items_per_page_when_loading, setItemsPerPageWhenLoading] = useState(0);

	useEffect(() => {
		setMaxPages(1);
		makeSearch();
	}, [filtered_spells, filtered_sheens, filtered_killstreakers, filtered_paints, filtered_strange_parts, filtered_min_remaining_uses, filtered_level]);
	useEffect(() => {
		makeSearch();
	}, [page]);
	useEffect(() => {
		makeSearch(true);
	}, []);

	return (
		<Card className="bg-background-100/20 dark:bg-background-800">
			<CardHeader>
				<p className="text-muted-foreground text-lg font-semibold">Item List</p>
			</CardHeader>
			<CardContent className="pt-1">
				{show_anything ? (
					<ItemFilters
						showSpells={show_spells}
						showSheens={show_sheens}
						showKillstreaker={show_killstreakers}
						showPaints={show_paints}
						showStrangeParts={show_strange_parts}
						showMinRemainingUses={show_min_remaining_uses}
						showLevel={show_level}
						onSpellChange={setFilteredSpells}
						onSheenChange={setFilteredSheens}
						onKillstreakerChange={setFilteredKillstreakers}
						onPaintChange={setFilteredPaints}
						onStrangePartChange={setFilteredStrangeParts}
						onMinRemainingUsesChange={setFilteredMinRemainingUses}
						onLevelChange={setFilteredLevel}
						className="mb-2"
					/>
				) : undefined}

				{max_pages > 1 && (
					<ItemPagination
						page={page}
						max_pages={max_pages}
						onChange={new_page => {
							if (new_page > max_pages) return;
							setPage(new_page);
						}}
					/>
				)}

				<div>
					<Table className="mb-1 hidden md:table">
						<TableHeader>
							<TableRow className="hover:bg-transparent">
								<TableHead className="invisible w-12">
									<span className="sr-only">Image</span>
								</TableHead>
								<TableHead className="text-muted-foreground text-lg">Item</TableHead>
								<TableHead className="text-muted-foreground text-lg">Seller</TableHead>
								<TableHead className="text-muted-foreground text-lg">Price</TableHead>
								<TableHead />
							</TableRow>
						</TableHeader>
						<TableBody>
							{is_loading ? (
								[
									<TableRow key="loading" className="border-none">
										<TableCell colSpan={5} className="text-muted-foreground h-16.25 text-center">
											<div className="mx-auto flex w-full flex-row items-center justify-center gap-2">
												<Spinner size="lg" className="text-brand" />
												<p className="text-muted-foreground">Loading...</p>
											</div>
										</TableCell>
									</TableRow>,
									...new Array(items_per_page_when_loading > 0 ? items_per_page_when_loading - 1 : 0).fill(0).map((_, index) => (
										<TableRow key={index} className="border-none">
											<TableCell className="h-16.25 p-0" />
										</TableRow>
									))
								]
							) : items.length === 0 ? (
								<TableRow>
									<TableCell colSpan={5} className="text-muted-foreground text-center">
										No such items for sale
									</TableCell>
								</TableRow>
							) : (
								items.map((item, i) => (
									<TableRow key={i} className={items.length - 1 != i ? "border-border/60" : undefined}>
										<TableCell className="p-0">
											<ItemImage src={item_info!.img} size={60} className="w-10 rounded-md" />
										</TableCell>
										<TableCell className="text-lg whitespace-normal">
											<ItemDetailsCell item={item} />
										</TableCell>
										<TableCell>
											{item.username ? (
												<Link href={`/user/${item.steam_id}`} target="_blank" className="text-brand text-lg hover:underline">
													{item.username}
												</Link>
											) : (
												<p className="text-lg">Private</p>
											)}
										</TableCell>
										<TableCell className="text-lg whitespace-nowrap">{formatCentsToDollar(item.cents)}</TableCell>
										<TableCell>
											<div className="my-1">{user?.steam_id != item.steam_id ? <BuyCell item={item} /> : <ItemLinks item={item} />}</div>
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
					</Table>

					<div className="md:hidden">
						{items.map((item, i) => (
							<div key={i} className="mb-2 flex flex-row items-center justify-between gap-2">
								<MobileItemDetails item={item} />
							</div>
						))}
					</div>
				</div>
			</CardContent>
		</Card>
	);

	function ItemDetailsCell({ item }: { item: ItemSearchResponseItem }) {
		return (
			<div>
				<div className="flex flex-row items-center">
					<ItemImage src={item_info!.img} size={40} className="xs:block mx-2 hidden w-10 md:hidden" />
					<p className="font-semibold whitespace-normal">{item_info!.name}</p>
				</div>
				<div className="ml-2 flex flex-col gap-1">
					<ItemDetailInfo item={item.item} show_level={show_level} show_type={false} align_center={false} />
				</div>
			</div>
		);
	}
	function BuyCell({ item }: { item: ItemSearchResponseItem }) {
		return (
			<div className="flex w-full flex-row items-center justify-end gap-1">
				<div className="w-full">
					<Button
						name="buy-item-button"
						className="bg-primary text-primary-foreground hover:bg-primary/90 w-full"
						onClick={async () => {
							if (!user) return redirectClientToLogin(router);
							checkoutItem(item.item.id!, item.cents);
						}}
					>
						<span className="mx-auto w-full">Buy</span>
					</Button>
				</div>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							aria-label="add-to-cart-button"
							className="bg-primary text-primary-foreground hover:bg-primary/90 size-10"
							onClick={() => {
								if (!user) return redirectClientToLogin(router);
								cartItem(item.item.id!, item.cents);
							}}
						>
							<BiCartDownload className="size-6" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Add to cart</TooltipContent>
				</Tooltip>
				<ItemLinks item={item} />
			</div>
		);

		function checkoutItem(id: string, cents: number) {
			const item: CartSpecificItem = {
				id,
				expected_price: cents,
				full_name: item_info!.name,
				img: item_info!.img,
				item: item_info!.item,
				sku: item_info!.sku
			};

			setCheckoutItems([item]);
			router.push("/checkout");
		}
		function cartItem(id: string, cents: number) {
			const item: CartSpecificItem = {
				id,
				expected_price: cents,
				full_name: item_info!.name,
				img: item_info!.img,
				item: item_info!.item,
				sku: item_info!.sku
			};

			addToCart(item);
			showNotification("Added item to cart.");
		}
	}
	function ItemLinks({ item }: { item: ItemSearchResponseItem }) {
		return (
			<div className="flex flex-row items-center justify-end gap-2">
				{item.bot_steam_id && (
					<Tooltip>
						<TooltipTrigger asChild>
							<a
								href={`https://steamcommunity.com/profiles/${item.bot_steam_id}/inventory/#440_2_${item.item.id}`}
								target="_blank"
								aria-label="View item on Steam"
							>
								<Button
									name="view-on-steam-button"
									className="from-primary-400 to-primary-600 text-primary-foreground hidden size-10 rounded-lg bg-linear-to-br md:inline-flex"
								>
									<FaSteamSymbol className="size-7" />
								</Button>
							</a>
						</TooltipTrigger>
						<TooltipContent>View on Steam</TooltipContent>
					</Tooltip>
				)}
				{item.item.inspect_link_d && (
					<Tooltip>
						<TooltipTrigger asChild>
							<a
								href={`steam://rungame/440/76561202255233023/+tf_econ_item_preview S${item.bot_steam_id}A${item.item.id}D${item.item.inspect_link_d}`}
								target="_blank"
								aria-label="View item in-game"
							>
								<Button name="view-in-game-button" className="from-primary-400 to-primary-600 hidden size-10 bg-linear-to-br p-0.5 md:inline-flex">
									<svg className="size-8" xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 48 48">
										<path
											fill="#fcfcfc"
											d="M40.533 12.733c-.343 5.552-2.248 9.362-7.629 10.067l-2.419-.324c-.429-1.867-1.648-3.429-3.286-4.333l1.829-13.505C33.771 5.867 37.838 8.79 40.533 12.733zM17.962 26.81c-.629 1.952-1.838 2.905-2.533 2.905-4.619 0-7.619 0-11.362-4.086C4.019 25.095 4 24.552 4 24c0-.105 0-.2.01-.305l13.505 1.829C17.619 25.971 17.762 26.4 17.962 26.81zM24.305 4.01l-1.829 13.505c-1.867.429-3.429 1.648-4.333 3.286L4.638 18.971C6.867 10.362 14.686 4 24 4 24.105 4 24.2 4 24.305 4.01z"
										></path>
										<g>
											<path
												fill="#d8d8d8"
												d="M20.8 29.857l-1.829 13.505c-8.105-2.095-14.21-9.143-14.905-17.733 3.295.79 7.219 1.229 11.838 1.229.695 0 1.381-.019 2.057-.048C18.552 28.105 19.552 29.171 20.8 29.857zM43.362 29.029C41.133 37.638 33.314 44 24 44c-.105 0-.2 0-.305-.01l1.829-13.505c1.867-.429 3.429-1.648 4.333-3.286L43.362 29.029zM44 24c0 .105 0 .2-.01.305L32.905 22.8c3.848-2.362 6.505-5.743 7.629-10.067C42.724 15.943 44 19.819 44 24z"
											></path>
										</g>
									</svg>
								</Button>
							</a>
						</TooltipTrigger>
						<TooltipContent>View in-game</TooltipContent>
					</Tooltip>
				)}
			</div>
		);
	}
	function MobileItemDetails({ item }: { item: ItemSearchResponseItem }) {
		return (
			<div className="mt-2 w-full">
				<div className="flex flex-row items-center justify-between">
					<ItemDetailsCell item={item} />
					<p className="text-lg whitespace-nowrap">{formatCentsToDollar(item.cents)}</p>
				</div>

				<div className="my-1">{user?.steam_id != item.steam_id ? <BuyCell item={item} /> : <ItemLinks item={item} />}</div>
			</div>
		);
	}

	async function makeSearch(init = false) {
		if (item_info?.total_count == 0) {
			setIsLoading(false);
			return;
		}

		const search: ItemSearch = {
			sku: item_info.sku,
			page: page - 1,
			killstreak_sheen: filtered_sheens,
			killstreaker: filtered_killstreakers,
			paint: filtered_paints,
			spells: filtered_spells,
			strange_parts: filtered_strange_parts
		};
		if (filtered_min_remaining_uses) search.min_remaining_uses = filtered_min_remaining_uses;
		if (filtered_level) search.level = filtered_level;

		if (
			!init &&
			search.killstreak_sheen?.length == 0 &&
			search.killstreaker?.length == 0 &&
			search.paint?.length == 0 &&
			search.spells?.length == 0 &&
			search.strange_parts?.length == 0 &&
			(!search.min_remaining_uses || search.min_remaining_uses <= 1) &&
			!search.level &&
			page <= 1
		) {
			return setItems(initial_items);
		}

		setIsLoading(true);
		try {
			const result = await searchItems(search);
			setItems(result.items);
			if (init) {
				setInitialItems(result.items);
				setItemsPerPageWhenLoading(result.items.length);
			}
			if (page >= max_pages) setMaxPages(result.more ? page + 1 : page);
		} catch (err) {
			showNotification("Error getting item listings.");
		}
		setIsLoading(false);
	}
}
