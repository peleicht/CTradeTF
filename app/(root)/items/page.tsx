import OverviewItem from "@/mongo/OverviewItem";
import ItemTable from "./ItemTable";
import { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

// export const revalidate = 86400; // 24 hours // causes FALLBACK_BODY_TOO_LARGE and page is never opened by users anyway
export const metadata: Metadata = {
	title: "Items",
	description: "A list of all known items in TF2."
};

/**
 * Table of all items, with link to page and description.
 * Only exists for SEO purposes.
 */
export default async function Items() {
	const items = await OverviewItem.find({}, { _id: 0, full_name: 1, description: 1, generated_description: 1 }).sort({ sku: 1 }).lean();

	return (
		<div>
			<Link href="/">
				<Button>
					<ArrowLeftIcon data-icon="inline-start" />
					Back Home
				</Button>
			</Link>

			<h1 className="mt-8 text-2xl">Item List</h1>

			<ItemTable
				items={items.map(item => ({
					name: item.full_name,
					description: item.description || item.generated_description
				}))}
			/>
		</div>
	);
}
