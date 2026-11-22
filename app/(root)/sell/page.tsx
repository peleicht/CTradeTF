import { CRYPTO_PAYOUT_FEE, PAYPAL_PAYOUT_FEE, SELLER_FEE } from "@/api/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { validateJWTSC } from "@/lib/server/auth";
import { hasBan, hasRole } from "@/lib/shared/user";
import EBans from "@/types/enums/EBans";
import ERoles from "@/types/enums/ERoles";
import { BarChart3Icon, CircleDollarSignIcon, ShieldCheckIcon, StoreIcon, TruckIcon, UsersIcon } from "lucide-react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import LoginButton from "../support/LoginButton";
import TextLink from "../components/TextLink";
import Registration from "./Registration";
import ScrollToButton from "./ScrollToButton";

export const metadata: Metadata = {
	title: "Become a Seller",
	description: "Sell your TF2 items on CTrade. Reach thousands of buyers, get paid securely, and grow your shop with low fees."
};

const FEE_PERCENT = Math.round(SELLER_FEE * 100);
const PAYPAL_PAYOUT_FEE_PERCENT = Math.round(PAYPAL_PAYOUT_FEE * 100);
const CRYPTO_PAYOUT_FEE_PERCENT = Math.round(CRYPTO_PAYOUT_FEE * 100);

const FEATURES = [
	{
		icon: ShieldCheckIcon,
		title: "Secure payments",
		description: "Every sale is processed through our platform with fraud checks and buyer protection built in."
	},
	{
		icon: CircleDollarSignIcon,
		title: `Only ${FEE_PERCENT}% commission`,
		description: "Buyers pay zero fees, which means more sales for you at a rate that stays competitive."
	},
	{
		icon: UsersIcon,
		title: "Built-in audience",
		description: "List once and reach CTrade's active buying community. No need to hunt for trades yourself."
	},
	{
		icon: TruckIcon,
		title: "Instant delivery",
		description: "Sold items are delivered to buyers automatically, so you can focus on pricing and restocking."
	},
	{
		icon: BarChart3Icon,
		title: "Seller dashboard",
		description: "Track sales, manage inventory, and withdraw earnings from one place. Withdraw items at any time."
	},
	{
		icon: StoreIcon,
		title: "Your own shop",
		description: "Build a storefront buyers can browse, with full control over what you list and how you price it."
	}
] as const;

const STEPS = [
	{
		step: "1",
		title: "Sign up with Steam",
		description: "Log in and register as a seller with your email address. It only takes a minute."
	},
	{
		step: "2",
		title: "Deposit your items",
		description: "Move TF2 items from your inventory to your CTrade shelf through our secure deposit flow."
	},
	{
		step: "3",
		title: "Set your prices",
		description: "Choose what to sell and at what price. Update listings anytime from your dashboard."
	},
	{
		step: "4",
		title: "Get paid",
		description: "Items sell and you get paid via PayPal or crypto."
	}
] as const;

export default async function SellerInit() {
	const user = await validateJWTSC();
	if (user) {
		if (hasRole(user, ERoles.SELLER)) redirect("/dashboard");
		if (hasBan(user, EBans.SELLING)) redirect("/");
	}

	return (
		<div className="mx-auto mt-4 flex w-full max-w-6xl flex-col gap-12 pb-4">
			<section className="relative overflow-hidden rounded-2xl">
				<div className="from-primary-500 via-primary-400 absolute inset-0 bg-linear-to-br to-[#ffac7c] opacity-90 dark:opacity-80" />
				<div className="relative flex flex-col items-center gap-5 px-6 py-12 text-center sm:px-10 sm:py-16">
					<h1 className="max-w-3xl text-3xl font-semibold text-white sm:text-4xl lg:text-5xl">Become a seller on CTrade</h1>
					<p className="max-w-2xl text-base text-white/90 sm:text-lg">
						Join CTrade as a seller and reach buyers around the world. List your items, let us handle delivery, and withdraw your earnings on your terms.
					</p>
					<div className="mt-2 flex flex-wrap items-center justify-center gap-3">
						<ScrollToButton targetId="register" size="lg" className="text-brand bg-white hover:bg-white/90">
							{user ? "Start selling" : "Get started"}
						</ScrollToButton>
						<ScrollToButton
							targetId="pricing"
							highlight
							size="lg"
							variant="outline"
							className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
						>
							View fees
						</ScrollToButton>
					</div>
				</div>
			</section>

			<section className="flex flex-col gap-6">
				<div className="text-center">
					<h2 className="text-2xl font-semibold sm:text-3xl">Why sell on CTrade?</h2>
					<p className="text-muted-foreground mt-2 text-center">We provide the tools sellers need from listing to withdrawl.</p>
				</div>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{FEATURES.map(feature => (
						<Card key={feature.title} className="h-full">
							<CardHeader>
								<div className="bg-accent text-brand mb-1 flex size-10 items-center justify-center rounded-lg">
									<feature.icon className="size-5" />
								</div>
								<CardTitle className="text-lg">{feature.title}</CardTitle>
								<CardDescription className="text-base leading-relaxed">{feature.description}</CardDescription>
							</CardHeader>
						</Card>
					))}
				</div>
			</section>

			<section className="flex flex-col gap-6">
				<div className="text-center">
					<h2 className="text-2xl font-semibold sm:text-3xl">How it works</h2>
					<p className="text-muted-foreground mt-2">From sign-up to your first payout in four simple steps.</p>
				</div>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{STEPS.map(step => (
						<Card key={step.step} className="relative h-full border-dashed">
							<CardHeader>
								<span className="text-brand bg-accent flex size-8 items-center justify-center rounded-full text-sm font-semibold">{step.step}</span>
								<CardTitle className="text-lg">{step.title}</CardTitle>
								<CardDescription className="text-base leading-relaxed">{step.description}</CardDescription>
							</CardHeader>
						</Card>
					))}
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
				<Card id="pricing" className="scroll-mt-24">
					<CardHeader>
						<CardTitle className="text-xl">Simple, transparent pricing</CardTitle>
						<CardDescription className="text-base">No surprise charges. You always know what you keep from each sale.</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-3 text-base">
						<p>
							CTrade charges a <strong>{FEE_PERCENT}% commission</strong> on each completed sale. Buyers pay no fees, which keeps prices attractive and
							helps your listings move faster.
						</p>
						<p className="text-muted-foreground">
							Withdrawals carry a {PAYPAL_PAYOUT_FEE_PERCENT}% fee for PayPal and a {CRYPTO_PAYOUT_FEE_PERCENT}% fee for crypto. Network fees for crypto are
							covered by CTrade.
						</p>
					</CardContent>
				</Card>
				<Card className="from-accent/60 to-card bg-linear-to-br">
					<CardHeader>
						<CardTitle className="text-xl">Ready when you are</CardTitle>
					</CardHeader>
					<CardContent className="flex flex-col gap-2 text-base">
						<p>Selling is open to all Steam users with a valid email address.</p>
						<p className="text-muted-foreground">
							Questions before you sign up? Visit our{" "}
							<TextLink href="/support" target="_blank">
								support page
							</TextLink>{" "}
							or join our community on{" "}
							<TextLink href="https://discord.gg/U3qxnFXHa4" target="_blank">
								Discord
							</TextLink>
							.
						</p>
					</CardContent>
				</Card>
			</section>

			<section id="register" className="scroll-mt-24">
				<Card className="border-primary/20 shadow-lg">
					<CardHeader className="text-center">
						<CardTitle className="text-2xl">{user ? "Create your seller account" : "Log in to get started"}</CardTitle>
						<CardDescription className="text-center text-base">
							{user
								? "Enter your email below to register. Once confirmed, you can deposit items and start listing right away."
								: "Sign in with Steam to register as a seller. Your progress is saved — come back here after logging in."}
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Suspense>
							{user ? (
								<Registration />
							) : (
								<div className="flex flex-col items-center gap-4 py-2">
									<LoginButton />
									<p className="text-muted-foreground text-center text-sm">New to CTrade? Your Steam account is all you need to begin.</p>
								</div>
							)}
						</Suspense>
					</CardContent>
				</Card>
			</section>
		</div>
	);
}
