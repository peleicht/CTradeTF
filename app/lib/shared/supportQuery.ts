import ESupportQueryCategory from "@/types/enums/ESupportQueryCategory";

export type SupportQueryCategoryMeta = {
	id: ESupportQueryCategory;
	title: string;
	description: string;
};

export const SUPPORT_QUERY_CATEGORIES: SupportQueryCategoryMeta[] = [
	{
		id: ESupportQueryCategory.ORDERS,
		title: "Orders & payments",
		description: "Reviews, refunds, and how purchases are handled."
	},
	{
		id: ESupportQueryCategory.ITEMS,
		title: "Items & withdrawals",
		description: "Moving items to Steam and troubleshooting delivery."
	},
	{
		id: ESupportQueryCategory.FEES,
		title: "Fees & pricing",
		description: "What CTrade charges buyers and sellers."
	},
	{
		id: ESupportQueryCategory.SUPPORT,
		title: "Help & feedback",
		description: "Reporting issues and getting in touch."
	},
	{
		id: ESupportQueryCategory.ACCOUNT,
		title: "Account",
		description: "Login, profile, bans, and account access issues."
	},
	{
		id: ESupportQueryCategory.OTHER,
		title: "Other",
		description: "Replies that do not fit another category."
	}
];

export function isSupportQueryCategory(value: string): value is ESupportQueryCategory {
	return SUPPORT_QUERY_CATEGORIES.some(category => category.id === value);
}
