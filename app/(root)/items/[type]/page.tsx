import OverviewItem from "@/mongo/OverviewItem";
import ItemTable from "../ItemTable";
import { prettyType } from "@/item/client";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { ItemType } from "@/item/server/Item";

// export const revalidate = 86400; // 24 hours // causes FALLBACK_BODY_TOO_LARGE and page is never opened by users anyway
export async function generateMetadata(props: { params: Promise<{ type: string }> }) {
	const params = await props.params;
	return {
		title: `${prettyType(params.type)}s List`,
		description: `A list of all known ${prettyType(params.type)}s in TF2.`
	};
}

/**
 * Table of all items, with link to page and description.
 * Only exists for SEO purposes.
 */
export default async function TypeItems(props: { params: Promise<{ type: string }> }) {
	const params = await props.params;
	const { type } = params;

	const items = await OverviewItem.find({ "item.type": type as ItemType }, { _id: 0, full_name: 1, description: 1, generated_description: 1 })
		.sort({ sku: 1 })
		.lean();
	if (items.length == 0) redirect("/items");

	return (
		<div>
			<Link href="/">
				<Button>
					<ArrowLeftIcon data-icon="inline-start" />
					Back Home
				</Button>
			</Link>

			<h1 className="mt-8 text-2xl">{prettyType(type)}s List</h1>

			<ItemTable
				items={items.map(item => ({
					name: item.full_name,
					description: item.description || item.generated_description
				}))}
			/>
		</div>
	);
}
