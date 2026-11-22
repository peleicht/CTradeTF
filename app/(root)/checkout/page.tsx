import { Metadata } from "next";
import CheckoutBox from "./CheckoutBox";
import { expirePendingSale } from "./actions";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { redirectServerToLogin } from "@/lib/client";
import { CartGenericItem } from "@/types";
import OverviewItem from "@/mongo/OverviewItem";

export const metadata: Metadata = {
	title: "Checkout"
};

export default async function Checkout(props: { searchParams?: Promise<{ canceled?: string; item?: string }> }) {
	const searchParams = await props.searchParams;
	if (!(await validateJWTUserlessSC())) redirectServerToLogin("/checkout", searchParams);
	// expire sale if navigated from stripe page
	const id = searchParams?.canceled;
	if (id) expirePendingSale(id).catch();

	let buy_item: CartGenericItem | undefined = undefined;
	let not_found_item = false;
	if (searchParams?.item) {
		const db_item = await OverviewItem.findOne({ full_name: searchParams.item });
		if (!db_item) not_found_item = true;
		else {
			buy_item = {
				sku: db_item.sku,
				amount: 1,
				max_price: db_item.lowest_price,
				full_name: db_item.full_name,
				img: db_item.img,
				item: db_item.item
			};
		}
	}

	return (
		<div>
			<p className="mb-5 ml-4 text-3xl">Checkout</p>

			<CheckoutBox item={buy_item} not_found_item={not_found_item} />
		</div>
	);
}
