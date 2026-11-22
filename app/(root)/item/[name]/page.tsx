import ItemCard from "@/(root)/components/ItemCard/ItemCard";
import ItemImage from "@/(root)/components/ItemCard/ItemImage";
import { getStaticItemInfo } from "@/api/controllers/item";
import { itemTraitsToSKU, prettyType } from "@/item/client";
import EGrades from "@/item/shared/enums/EGrades";
import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import EItemQuality from "@/item/shared/enums/EItemQuality";
import EItemWear from "@/item/shared/enums/EItemWear";
import ETextures from "@/item/shared/enums/ETextures";
import EUnusualEffects from "@/item/shared/enums/EUnusualEffects";
import { ItemTraits } from "@/item/shared/types";
import { domain, formatCentsToDollar, makeItemLink } from "@/lib/shared/util";
import { CartGenericItem, StaticItemInfo } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { cache } from "react";
import { BiPlus } from "react-icons/bi";
import { IoArrowBack } from "react-icons/io5";
import AddAllToCartButton from "./components/AddAllToCartButton";
import BottomPage from "./components/BottomPage";
import BreadCrumbLinks from "./components/BreadcrumbLinks";
import BuyBox from "./components/BuyBox";
import ELogLevel from "@/types/enums/ELogLevel";
import Logs from "@/mongo/Logs";

export const revalidate = 20;
export const maxDuration = 30;

const getItemInfo = cache(getStaticItemInfo);

export async function generateMetadata(props: { params: Promise<{ name: string }> }): Promise<Metadata> {
	const params = await props.params;
	const name = decodeURIComponent(params.name);
	let item_info: StaticItemInfo;
	try {
		item_info = await getItemInfo(name);
	} catch (e) {
		Logs.log("system", "error_generating_item_metadata", "Error generating metadata for item " + name + ": " + e, ELogLevel.VERBOSE);
		return {
			title: "Item not found",
			description: "Item not found on CTrade. Try searching for another item."
		};
	}

	const lowest_price = item_info.counts_by_price[0]?.cents;
	const info = item_info.generated_description || item_info.description;

	let description = "";
	if (lowest_price) description += formatCentsToDollar(lowest_price).replace("$ ", "$") + ", " + item_info.total_count + " available. ";
	if (info) description += info;
	else description += "Find the best deals for " + name + " on CTrade, the new marketplace to buy and sell TF2 items with ease.";
	description = description.substring(0, 160);

	const keywords = makeKeywords(name, item_info.item, item_info.classes);

	const image_url = item_info.item.unusual ? domain() + "/logo.jpg" : item_info.img;

	return {
		title: name,
		description,
		keywords,
		openGraph: {
			description,
			url: domain() + "/item/" + params.name,
			locale: "en_US",
			type: "website",
			images: image_url
		},
		twitter: {
			description,
			images: image_url
		}
	};
}

export default async function Item(props: { params: Promise<{ name: string }> }) {
	const params = await props.params;
	const name = decodeURIComponent(params.name);

	let item_info: StaticItemInfo;
	try {
		item_info = await getItemInfo(name);
	} catch (e) {
		return <ErrorBox error={typeof e == "string" ? e : undefined} />;
	}

	const type = item_info.item.type;

	return (
		<div className="mx-4 flex flex-col gap-7">
			<div className="flex flex-col gap-5">
				<BreadCrumbLinks name={name} type={type} />

				<TopBox />

				<Tags />
			</div>

			{item_info.total_count > 0 && <CompleteLoadout />}

			<BottomPage item_info={item_info} similar_items={item_info.similar_items} />

			<div className="h-10" />
			<Script strategy="lazyOnload" type="application/ld+json">
				{JSON.stringify(makeRichSnippet(item_info))}
			</Script>
		</div>
	);

	function TopBox() {
		if (!item_info) return;

		// show tf2 description for tools, dont show gen description if tf2 desc is sufficiently long
		const description = formatValveDescription(item_info.description);
		const show_tf2_desc = description && ["tool", "craft_item", "supply_crate"].includes(item_info.item.type!);
		const show_gen_desc = item_info.generated_description && (!show_tf2_desc || description.length < 180);

		return (
			<div className="flex flex-row flex-wrap lg:flex-nowrap">
				<div className="flex w-full flex-row justify-center lg:w-fit">
					<Card
						className={cn(
							`border-quality-${item_info.item.strange ? 11 : item_info.item.quality || 6} from-secondary-200 dark:from-background-800 z-10 box-border flex h-full items-center justify-center overflow-visible border-3 bg-linear-to-br from-70% shadow-lg ring-0 lg:-mr-10 dark:to-quality-${item_info.item.quality || 6} to-quality-${item_info.item.quality || 6} md:p-4`,
							"gap-0 rounded-4xl py-0"
						)}
					>
						<CardContent className="flex items-center justify-center overflow-visible p-0 md:p-4">
							<ItemImage src={item_info.img} size={384} priority className="-m-4 w-full overflow-visible sm:w-max" />
						</CardContent>
					</Card>
				</div>

				<Card className="bg-background-100/20 dark:bg-background-800 my-4 w-full lg:pl-10">
					<CardContent className="overflow-hidden p-0 px-6">
						<div className="flex flex-row flex-wrap justify-around md:flex-nowrap lg:gap-8">
							<div className="w-full pt-4 md:pt-8">
								<h1 className="text-2xl font-semibold">{item_info.name}</h1>

								<Separator className="mt-2 mb-1" />

								<div className="flex flex-row flex-wrap gap-2 md:flex-nowrap">
									<div className="mt-1 flex grow flex-col gap-2">
										<div className="flex flex-row flex-wrap justify-between">
											<div className="text-md text-muted-foreground flex flex-row items-center gap-1">
												{item_info.item.grade && <span>{EGrades[item_info.item.grade]} Grade</span>}
												<span>{prettyType(item_info.item.type)}</span>
											</div>
											{item_info.recently_sold_count ? (
												<p className="text-right">{item_info.recently_sold_count} sold in the last 24 hours</p>
											) : undefined}
										</div>

										{show_tf2_desc && <div className="text-muted-foreground whitespace-pre-wrap">{description}</div>}

										{show_gen_desc && <div className="text-muted-foreground whitespace-pre-wrap">{item_info.generated_description}</div>}

										{item_info.item.max_uses && item_info.item.max_uses > 1 && item_info.total_count > 0 && (
											<p className="mt-2 text-green-400">
												This item has a limited number of uses. Check out the usage numbers in the item list below.
											</p>
										)}
									</div>
								</div>

								<div className="mt-5 mr-2 flex flex-row flex-wrap gap-3 text-xl">
									{item_info.counts_by_price[0] ? (
										<div className="flex flex-row">
											<span className="whitespace-nowrap">Starting at </span>
											<span className="ml-2 font-semibold whitespace-nowrap">{formatCentsToDollar(item_info.counts_by_price[0].cents)}</span>
										</div>
									) : undefined}
									<div className="ml-auto flex flex-row whitespace-nowrap">
										<span className="mr-1">{item_info.total_count}</span> available
									</div>
								</div>

								<div className="mt-4">
									<BuyBox item_info={item_info} />
								</div>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	}

	function Tags() {
		if (!item_info) return;

		return (
			<div className="flex flex-row flex-wrap gap-2">
				{getTags().map(trait => (
					<a href={trait.href} target="_blank" key={trait.name}>
						<Badge
							variant="outline"
							className="border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground h-7 transform border-2 px-3 py-1 text-sm transition-all duration-100 hover:scale-105 hover:shadow-md"
						>
							{trait.name}
						</Badge>
					</a>
				))}
			</div>
		);

		interface Tag {
			name: string;
			href: string;
		}
		function getTags() {
			const tags: Tag[] = [];

			if (item_info.item.type) tags.push({ name: prettyType(item_info.item.type)!, href: `/search?types=${item_info.item.type}` });
			if (!item_info.classes?.length && ["misc", "taunt"].includes(item_info.item.type!)) tags.push({ name: "All-Class", href: "/search?types=misc&classes=All" });
			if (item_info.classes) tags.push(...item_info.classes.map(c => ({ name: c, href: `/search?classes=${c}` })));
			if (item_info.item.grade) tags.push({ name: EGrades[item_info.item.grade] + " Grade", href: `/search?grades=${item_info.item.grade}` });

			if (item_info.item.craftable === false) tags.push({ name: "Non-Craftable", href: "/search?craftable=false" });
			if (item_info.item.quality != 11 && item_info.item.strange) tags.push({ name: "Strange", href: "/search?qualities=11" });
			tags.push({ name: EItemQuality[item_info.item.quality || 6], href: `/search?qualities=${item_info.item.quality || 6}` });
			if (item_info.item.unusual) tags.push({ name: EUnusualEffects[item_info.item.unusual] as string, href: `/search?effects=${item_info.item.unusual}` });
			if (item_info.item.festivized) tags.push({ name: "Festivized", href: "/search?festivized=true" });
			if (item_info.item.killstreak) tags.push({ name: EItemKillstreak[item_info.item.killstreak], href: `/search?killstreaks=${item_info.item.killstreak}` });
			if (item_info.item.australium) tags.push({ name: "Australium", href: "/search?australium=true" });
			if (item_info.item.texture !== undefined)
				tags.push({ name: ETextures[item_info.item.texture] as string, href: `/search?textures=${item_info.item.texture}` });
			if (item_info.item.wear) tags.push({ name: EItemWear[item_info.item.wear], href: `/search?wears=${item_info.item.wear}` });

			return tags;
		}
	}

	function CompleteLoadout() {
		const items = item_info?.loadout_items;
		if (!items?.items.length) return;

		let header = "Get the ";
		if (items.header) header += "Complete Set: " + items.header;
		else header += "Complete Loadout";

		const cart_items: CartGenericItem[] = items.items.map(item => ({
			full_name: item.name,
			item: item.item,
			max_price: item.cents,
			img: item.img,
			amount: 1,
			sku: itemTraitsToSKU(item.item)!
		}));

		return (
			<div className="ml-2 w-full">
				<p className="text-lg font-semibold whitespace-nowrap">{header}</p>

				<div className="flex flex-row flex-wrap items-center justify-around gap-x-6 gap-y-1 md:ml-1 md:gap-y-0 lg:flex-nowrap lg:justify-start">
					<div className="scrollbar-hide md:scrollbar-default w-full overflow-x-auto">
						<div className="flex w-full flex-row items-center gap-0 p-2 md:gap-2">
							{items.items
								.map((item, i) => {
									const card = [<ItemCard key={item.name} item={item} href={makeItemLink(item.name)} />];
									if (i != 0) card.unshift(<BiPlus key={i} className="text-muted-foreground min-w-fit text-3xl" />);
									return card;
								})
								.flat()}
						</div>
					</div>

					<div className="flex w-full flex-row flex-nowrap items-center justify-center gap-x-3 gap-y-2 text-center md:w-fit lg:flex-col">
						<p className="text-lg whitespace-nowrap">Total: {formatCentsToDollar(items.items.reduce((acc, item) => acc + item.cents, 0))}</p>
						<AddAllToCartButton items={cart_items} />
					</div>
				</div>
			</div>
		);
	}

	function ErrorBox({ error }: { error?: string }) {
		return (
			<div className="flex flex-col md:mx-6">
				<Link href="/" className="max-w-min">
					<Button>
						<IoArrowBack data-icon="inline-start" />
						Back Home
					</Button>
				</Link>

				<div className="mt-4 flex w-full flex-col items-center justify-center">
					<h1 className="text-4xl font-semibold">Error</h1>
					<p className="text-xl">{error || "Something went wrong"}</p>
				</div>
			</div>
		);
	}

	function makeRichSnippet(item: StaticItemInfo) {
		const keywords = makeKeywords(item.name, item.item, item.classes);

		let availability = "https://schema.org/InStock";
		if (item.total_count == 0) availability = "https://schema.org/OutOfStock";
		else if (item.total_count < 10) availability = "https://schema.org/LimitedAvailability";

		const lowest_price = item.counts_by_price[0]?.cents;

		return {
			"@context": "https://schema.org/",
			"@type": "Product",
			name: item.name,
			image: item.img,
			description: "Game item. " + item.generated_description,
			category: prettyType(item.item.type),
			sku: item.sku,
			mpn: item.sku,
			keywords: keywords.join(", "),
			logo: domain() + "/logo.jpg",
			brand: {
				"@type": "Brand",
				name: "TF2"
			},
			offers: {
				"@type": "Offer",
				url: domain() + "/item/" + item.name,
				priceCurrency: lowest_price ? "USD" : undefined,
				price: lowest_price ? (lowest_price / 100).toFixed(2) : undefined,
				availability,
				checkoutPageURLTemplate: domain() + "/checkout?item=" + item.name,
				inventoryLevel: item.total_count,
				itemCondition: item.item.wear && item.item.wear > 2 ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition",
				hasMerchantReturnPolicy: {
					"@type": "MerchantReturnPolicy",
					returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
					merchantReturnLink: domain() + "/terms#returnno",
					applicableCountry: {
						"@type": "Place",
						name: "Worldwide"
					}
				},
				shippingDetails: {
					"@type": "OfferShippingDetails",
					shippingRate: {
						"@type": "MonetaryAmount",
						value: "0.00",
						currency: "USD"
					},
					/* deliveryMethod: "https://schema.org/DownloadAction", */
					eligibleRegion: {
						"@type": "Place",
						name: "Worldwide"
					},
					deliveryTime: {
						"@type": "ShippingDeliveryTime",
						businessDays: "0",
						handlingTime: {
							"@type": "QuantitativeValue",
							unitCode: "DAY",
							minValue: "0",
							maxValue: "0"
						},
						transitTime: {
							"@type": "QuantitativeValue",
							unitCode: "DAY",
							minValue: "0",
							maxValue: "0"
						}
					},
					shippingDestination: {
						"@type": "DefinedRegion",
						name: "Worldwide"
					}
				},
				acceptedPaymentMethod: ["https://schema.org/CreditCard", "https://schema.org/PayPal"]
			},
			size: {
				"@type": "SizeSpecification",
				suggestedGender: "unisex",
				suggestedAge: {
					"@type": "QuantitativeValue",
					name: "adult",
					unitCode: "ANN",
					minValue: 16
				}
			}
		};
	}
}

function makeKeywords(full_name: string, item: ItemTraits, classes?: string[]) {
	const keywords = [full_name];
	if (item.name && full_name != item.name) keywords.push(item.name.replace("Taunt: ", ""));
	if (item.type) {
		let ptype = prettyType(item.type)!;
		if (ptype == "Cosmetic") ptype = "Hat";
		keywords.push(ptype);
	}
	if (classes?.length == 1) keywords.push(classes[0]);
	else if (!classes?.length && ["misc", "taunt"].includes(item.type!)) keywords.push("All Class");
	//if (item.unusual) keywords.push(EUnusualEffects[item.unusual] as string);

	return keywords;
}

function formatValveDescription(description?: string) {
	if (!description) return "";

	description = description.replace("You can pick one up at the Mann Co. Store.", "");
	description = description.replaceAll("\n", " ").replaceAll("  ", " ").trim();

	if (!description.endsWith(".")) description += ".";

	return description;
}
