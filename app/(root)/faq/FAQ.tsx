"use client";

import { CRYPTO_PAYOUT_FEE, PAYPAL_PAYOUT_FEE, SELLER_FEE } from "@/api/config";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { domain } from "@/lib/shared/util";
import { CircleDollarSignIcon, HelpCircleIcon, PackageIcon, SearchIcon, ShoppingBagIcon, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import TextLink from "../components/TextLink";

const FEE_PERCENT = Math.round(SELLER_FEE * 100);
const PAYPAL_PAYOUT_FEE_PERCENT = Math.round(PAYPAL_PAYOUT_FEE * 100);
const CRYPTO_PAYOUT_FEE_PERCENT = Math.round(CRYPTO_PAYOUT_FEE * 100);

type FAQCategory = {
	id: string;
	title: string;
	description: string;
	icon: LucideIcon;
};

type FAQItem = {
	id: string;
	categoryId: string;
	question: string;
	answer: React.ReactNode;
	keywords: string[];
};

const CATEGORIES: FAQCategory[] = [
	{
		id: "orders",
		title: "Orders & payments",
		description: "Reviews, refunds, and how purchases are handled.",
		icon: ShoppingBagIcon
	},
	{
		id: "items",
		title: "Items & withdrawals",
		description: "Moving items to Steam and troubleshooting delivery.",
		icon: PackageIcon
	},
	{
		id: "fees",
		title: "Fees & pricing",
		description: "What CTrade charges buyers and sellers.",
		icon: CircleDollarSignIcon
	},
	{
		id: "support",
		title: "Help & feedback",
		description: "Reporting issues and getting in touch.",
		icon: HelpCircleIcon
	}
];

const FAQ_ITEMS: FAQItem[] = [
	{
		id: "review",
		categoryId: "orders",
		question: "What does 'Order under review' mean?",
		keywords: ["review", "held", "fraud", "payment"],
		answer: (
			<>
				<p>
					We sometimes hold transactions for review to prevent fraud and confirm that a purchase is legitimate. When an order is held, both the items and the
					payment stay locked until a human reviews the transaction.
				</p>
				<p>
					After review, the order is either approved and items are transferred, or rejected and the payment is refunded. We cannot disclose the exact criteria
					for holds, but most reviews are resolved within a day.
				</p>
			</>
		)
	},
	{
		id: "refund",
		categoryId: "orders",
		question: "I would like to request a refund.",
		keywords: ["refund", "money back", "cancel"],
		answer: (
			<>
				<p>CTrade is a marketplace where users buy and sell items. We do not sell items ourselves, so we cannot offer refunds under any circumstance.</p>
				<p>
					If you have an issue with your purchase, please contact{" "}
					<TextLink href={domain() + "/support"} target="_blank">
						support
					</TextLink>{" "}
					and we will help resolve it.
				</p>
			</>
		)
	},
	{
		id: "purchase-order",
		categoryId: "orders",
		question: "Which items are selected when multiple are available at the same price?",
		keywords: ["multiple", "same price", "seller", "bot", "item list"],
		answer: (
			<>
				<p>
					When several items of the same type are listed at the same price by different sellers, CTrade chooses which one is sold. Selection follows these
					priorities, in order:
				</p>
				<ol className="ml-5 list-decimal space-y-1">
					<li>The item with the lowest price</li>
					<li>Items in the same bot as the previously selected item</li>
					<li>The item that has been listed the longest</li>
				</ol>
				<p>
					If multiple items are purchased at once, the cheapest and longest-listed item sells first. Later picks prefer the same bot, then apply the same rules
					again.
				</p>
				<p>Site order does not always match sale order. To buy a specific listing, select it from the &quot;Item List&quot; section on the item page.</p>
			</>
		)
	},
	{
		id: "withdraw",
		categoryId: "items",
		question: "How do I withdraw my items?",
		keywords: ["withdraw", "steam", "inventory", "trade offer", "seller"],
		answer: (
			<>
				<p>
					After a purchase, items are usually sent to your Steam inventory through a trade offer. If a trade fails, a banner appears at the top of the page
					saying &quot;You have items to withdraw&quot; with a button to retry.
				</p>
				<p>
					You can also visit your{" "}
					<TextLink href="/history" target="_blank">
						purchase history
					</TextLink>{" "}
					and use the withdraw button at the top right of the table.
				</p>
				<p className="font-semibold">If you are a seller:</p>
				<p>
					Send items from your site inventory to Steam via{" "}
					<TextLink href={domain() + "/dashboard#items"} target="_blank">
						your dashboard
					</TextLink>
					, using the withdraw button next to &quot;Deposit&quot;. During checkout, you can also choose &quot;Immediately withdraw items after purchase&quot;.
				</p>
			</>
		)
	},
	{
		id: "withdraw_fail",
		categoryId: "items",
		question: "I am trying to withdraw my items, but it is not working.",
		keywords: ["withdraw", "failed", "trade", "inventory full", "can't trade"],
		answer: (
			<>
				<p>If withdrawals keep failing, check the following:</p>
				<ul className="ml-5 list-disc space-y-1">
					<li>
						You can trade on Steam. This page may help:{" "}
						<TextLink href="https://help.steampowered.com/en/wizard/HelpWhyCantITrade" target="_blank">
							Why can&apos;t I trade?
						</TextLink>
					</li>
					<li>Steam may block trades for a few hours after you change your name on Steam.</li>
					<li>Your Steam inventory is not full.</li>
				</ul>
				<p className="mt-2">
					Still stuck? Contact{" "}
					<TextLink href={domain() + "/support"} target="_blank">
						support
					</TextLink>
					.
				</p>
			</>
		)
	},
	{
		id: "pending",
		categoryId: "items",
		question: "My items are 'pending'. What does that mean?",
		keywords: ["pending", "unavailable", "review", "bot issue"],
		answer: (
			<>
				<p>Items can be temporarily unavailable while being purchased, withdrawn, or processed.</p>
				<p>
					<strong>Pending review</strong> means the item has sold but the transaction is held for human review. This is usually resolved within a day.
				</p>
				<p>
					<strong>Pending bot issue</strong> means the item is on a bot whose Steam account is not working correctly.
				</p>
			</>
		)
	},
	{
		id: "fees",
		categoryId: "fees",
		question: "Which fees does CTrade charge?",
		keywords: ["fees", "commission", "paypal", "crypto", "seller", "buyer"],
		answer: (
			<>
				<p>
					CTrade charges fees only to sellers. Sellers pay a fixed <strong>{FEE_PERCENT}% commission</strong> on each sale. Buyers pay no CTrade fees.
				</p>
				<p>
					Withdrawals carry a <strong>{PAYPAL_PAYOUT_FEE_PERCENT}% fee for PayPal</strong> and a <strong>{CRYPTO_PAYOUT_FEE_PERCENT}% fee for crypto</strong>.
					Network fees for crypto are covered by CTrade. All withdrawal fees are shown before you confirm a payout.
				</p>
				<p>When paying with crypto as a buyer, you may still see a network fee charged by the blockchain. That is not a CTrade fee and is outside our control.</p>
			</>
		)
	},
	{
		id: "bug",
		categoryId: "support",
		question: "I have encountered a bug. Where can I report it?",
		keywords: ["bug", "error", "broken", "feedback", "discord"],
		answer: (
			<p>
				If something is not working as expected, create a support ticket at{" "}
				<TextLink href={domain() + "/support"} target="_blank">
					our support page
				</TextLink>{" "}
				or join our{" "}
				<TextLink href="https://discord.gg/U3qxnFXHa4" target="_blank">
					Discord
				</TextLink>{" "}
				and report it in the #site-feedback channel.
			</p>
		)
	}
];

function scrollToCategory(categoryId: string) {
	document.getElementById(`category-${categoryId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function FAQ() {
	const [search, setSearch] = useState("");
	const [open_item, setOpenItem] = useState<string | undefined>();

	useEffect(() => {
		const hash = window.location.hash.slice(1);
		if (!hash) return;

		setOpenItem(hash);
		requestAnimationFrame(() => {
			const item = FAQ_ITEMS.find(entry => entry.id === hash);
			if (item) scrollToCategory(item.categoryId);
		});
	}, []);

	useEffect(() => {
		if (open_item) window.history.replaceState(null, "", "#" + open_item);
		else window.history.replaceState(null, "", window.location.pathname);
	}, [open_item]);

	const filtered_items = useMemo(() => {
		const query = search.trim().toLowerCase();
		if (!query) return FAQ_ITEMS;

		return FAQ_ITEMS.filter(item => {
			const category = CATEGORIES.find(entry => entry.id === item.categoryId);
			return (
				item.question.toLowerCase().includes(query) ||
				item.keywords.some(keyword => keyword.includes(query)) ||
				category?.title.toLowerCase().includes(query) ||
				category?.description.toLowerCase().includes(query)
			);
		});
	}, [search]);

	const visible_categories = CATEGORIES.filter(category => filtered_items.some(item => item.categoryId === category.id));

	return (
		<div className="flex flex-col gap-8">
			<SearchInput
				value={search}
				onValueChange={setSearch}
				placeholder="Search questions..."
				isClearable
				aria-label="Search FAQ"
				className="border-input bg-card border shadow-sm"
				startContent={<SearchIcon className="text-muted-foreground size-4 shrink-0" />}
			/>

			<div className="flex flex-col gap-3">
				<p className="text-muted-foreground text-sm font-medium">Browse by topic</p>
				<div className="flex flex-wrap gap-2">
					{CATEGORIES.map(category => {
						const has_results = filtered_items.some(item => item.categoryId === category.id);
						return (
							<Button
								key={category.id}
								variant="outline"
								size="sm"
								disabled={!has_results}
								className="bg-accent hover:bg-accent/80 rounded-full"
								onClick={() => scrollToCategory(category.id)}
							>
								<category.icon data-icon="inline-start" />
								{category.title}
							</Button>
						);
					})}
				</div>
			</div>

			{filtered_items.length === 0 ? (
				<Card>
					<CardContent className="text-muted-foreground text-center">
						<p className="text-base font-medium">No matching questions</p>
						<p className="mt-1 text-sm">Try a different search term or browse a topic above.</p>
					</CardContent>
				</Card>
			) : (
				<Accordion type="single" collapsible value={open_item} onValueChange={setOpenItem} className="gap-8">
					{visible_categories.map(category => {
						const category_items = filtered_items.filter(item => item.categoryId === category.id);

						return (
							<section key={category.id} id={`category-${category.id}`} className="scroll-mt-24">
								<div className="mb-4 flex items-start gap-3">
									<div className="bg-accent text-brand flex size-10 shrink-0 items-center justify-center rounded-lg">
										<category.icon className="size-5" />
									</div>
									<div>
										<h2 className="text-xl font-semibold">{category.title}</h2>
										<p className="text-muted-foreground text-sm">{category.description}</p>
									</div>
								</div>
								<Card>
									<CardContent>
										{category_items.map(item => (
											<AccordionItem key={item.id} value={item.id} id={item.id} className="scroll-mt-24 px-2">
												<AccordionTrigger className="text-base hover:no-underline">{item.question}</AccordionTrigger>
												<AccordionContent className="text-muted-foreground text-base leading-relaxed">{item.answer}</AccordionContent>
											</AccordionItem>
										))}
									</CardContent>
								</Card>
							</section>
						);
					})}
				</Accordion>
			)}
		</div>
	);
}
