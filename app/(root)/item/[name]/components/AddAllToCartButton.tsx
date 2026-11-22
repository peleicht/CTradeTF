"use client";

import { useCartContext } from "@/(root)/components/Providers";
import { Button } from "@/components/ui/button";
import { CartGenericItem } from "@/types";
import { BiCartDownload } from "react-icons/bi";

export default function AddAllToCartButton({ items }: { items: CartGenericItem[] }) {
	const { addToCart } = useCartContext();

	return (
		<Button
			className="w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-52 md:w-60 dark:border-2 dark:border-primary/40"
			onClick={() => addToCart(items)}
		>
			Add all {items.length} to cart
			<BiCartDownload data-icon="inline-end" />
		</Button>
	);
}
