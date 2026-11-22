import { MetadataRoute } from "next";
import { domain, makeItemLink } from "./lib/shared/util";
import OverviewItem from "./mongo/OverviewItem";
import { item_traits } from "./item/shared/types";

/* export async function generateSitemaps() {
	const oitem_count = await OverviewItem.countDocuments();

	const map_count = Math.ceil(oitem_count / 50000);
	return Array.from({ length: map_count }, (_, i) => ({ id: i }));
} */

const index_domains = ["/search", "/api/docs", "/terms", "/privacy", "/cookies", "/imprint"];
const map_start: MetadataRoute.Sitemap = index_domains.map(url => ({
	url: domain() + url,
	lastModified: new Date(),
	changeFrequency: "monthly",
	priority: 0.6
}));
map_start.unshift({
	url: domain(),
	lastModified: new Date(),
	changeFrequency: "hourly",
	priority: 1
});
map_start.push(
	...["weapon", "misc", "taunt", "action", "craft_item", "tool", "supply_crate"].map(type => ({
		url: domain() + `/items/${type}`,
		lastModified: new Date(),
		changeFrequency: "weekly" as const,
		priority: 0.8
	}))
);

const last_item_page_update = new Date(2026, 3, 24);

export async function generateSitemaps() {
	const item_count = await OverviewItem.countDocuments();
	const sitemap_count = Math.ceil(item_count / 50000);
	return Array.from({ length: sitemap_count }, (_, index) => ({ id: index }));
}

export default async function sitemap(props: { id: Promise<number> }): Promise<MetadataRoute.Sitemap> {
	const id = await props.id;
	const skip = id == 0 ? 0 : id * 50000 - map_start.length; // first sitemap needs space for the other routes
	const limit = id == 0 ? 50000 - map_start.length : 50000;

	const oitems = await OverviewItem.find().skip(skip).limit(limit).select({
		_id: 0,
		full_name: 1
	});

	let entries: MetadataRoute.Sitemap = oitems.map(item => ({
		url: domain() + makeItemLink(item.full_name),
		lastModified: last_item_page_update,
		changeFrequency: "weekly",
		priority: 0.8
	}));

	if (id == 0) entries = map_start.concat(entries);

	return entries;
}
