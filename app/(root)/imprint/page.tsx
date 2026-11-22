import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Metadata } from "next";
import Link from "next/link";
import { HiBuildingOffice2, HiDocumentText, HiEnvelope } from "react-icons/hi2";
import TextLink from "../components/TextLink";

const REGISTERED_ADDRESS_LINES = ["131 Continental Drive, Suite 305", "Newark, DE 19713"];
const PRINCIPAL_OFFICE_LINES = ["1111B S Governors Ave STE 21767", "Dover, DE 19904"];

function AddressBlock({ label, lines }: { label: string; lines: string[] }) {
	return (
		<div className="flex flex-col gap-1">
			<p className="text-foreground text-sm font-medium">{label}</p>
			{lines.map(line => (
				<p key={line}>{line}</p>
			))}
		</div>
	);
}

export const metadata: Metadata = {
	title: "CTrade - Imprint",
	description: "Legal notice and contact information for CTrade"
};

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
	return (
		<div className="flex items-start gap-3">
			<Icon className="text-brand mt-0.5 size-5 shrink-0" />
			<div className="flex flex-col gap-2">
				<p className="font-medium">{title}</p>
				{children}
			</div>
		</div>
	);
}

export default function Imprint() {
	return (
		<div className="mx-auto mb-8 w-full max-w-6xl">
			<div className="mb-6">
				<h1 className="text-3xl">Imprint</h1>
				<p className="text-muted-foreground mt-1">Company information and contact details for CTrade.</p>
			</div>

			<Card>
				<CardContent className="pt-6 text-base">
					<div className="md:grid md:grid-cols-2 md:gap-8">
						<Section icon={HiBuildingOffice2} title="Company">
							<div className="text-muted-foreground flex flex-col gap-4">
								<div className="flex flex-col gap-1">
									<p className="text-foreground font-medium">CTradeTF, LLC</p>
									<p>A Delaware limited liability company</p>
								</div>
								<AddressBlock label="Registered address" lines={REGISTERED_ADDRESS_LINES} />
								<AddressBlock label="Business address" lines={PRINCIPAL_OFFICE_LINES} />
							</div>
						</Section>

						<Section icon={HiEnvelope} title="Contact">
							<div className="text-muted-foreground flex flex-col gap-3">
								<p>
									<TextLink href="mailto:support@ctrade.tf">support@ctrade.tf</TextLink>
								</p>
								<Button asChild className="w-fit">
									<Link href="/support">Open Support Ticket</Link>
								</Button>
								<p>
									Join us on{" "}
									<TextLink href="https://discord.gg/U3qxnFXHa4" target="_blank" rel="noopener noreferrer">
										Discord
									</TextLink>
								</p>
							</div>
						</Section>
					</div>

					<Separator className="my-6" />

					<Section icon={HiDocumentText} title="Related policies">
						<div className="text-muted-foreground flex flex-col gap-1">
							<TextLink href="/terms">Terms of Service</TextLink>
							<TextLink href="/privacy">Privacy Policy</TextLink>
							<TextLink href="/cookies">Cookie Policy</TextLink>
						</div>
					</Section>
				</CardContent>
			</Card>
		</div>
	);
}
