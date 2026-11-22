import { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IoArrowBack } from "react-icons/io5";
import FAQ from "./FAQ";
import TextLink from "../components/TextLink";

export const metadata: Metadata = {
	title: "FAQ",
	description: "Answers to common questions about buying, selling, fees, withdrawals, and support on CTrade."
};

export default function FAQPage() {
	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
			<Button asChild variant="ghost" className="text-muted-foreground w-fit px-2">
				<Link href="/support">
					<IoArrowBack data-icon="inline-start" />
					Back to Support
				</Link>
			</Button>

			<header className="border-border border-b pb-6">
				<h1 className="text-3xl font-semibold tracking-tight">Frequently Asked Questions</h1>
				<p className="text-muted-foreground mt-2 text-base">Quick answers about orders, items, fees, and account issues. Search or jump to a topic below.</p>
			</header>

			<FAQ />

			<Card className="from-accent/50 to-card border-primary/15 bg-linear-to-br">
				<CardHeader>
					<CardTitle className="text-xl">Still need help?</CardTitle>
					<CardDescription className="text-base">If you cannot find what you are looking for, our support team is happy to assist.</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-wrap gap-3">
					<Button asChild>
						<Link href="/support">Contact support</Link>
					</Button>
					<Button asChild variant="outline">
						<Link href="https://discord.gg/U3qxnFXHa4" target="_blank">
							Join Discord
						</Link>
					</Button>
					<p className="text-muted-foreground w-full text-sm">
						Or email us at <TextLink href="mailto:support@ctrade.tf">support@ctrade.tf</TextLink>
					</p>
				</CardContent>
			</Card>
		</div>
	);
}
