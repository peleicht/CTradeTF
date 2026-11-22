import { Metadata } from "next";
import CartBox from "./CartBox";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { redirectServerToLogin } from "@/lib/client";

export const metadata: Metadata = {
	title: "Cart"
};

export default async function Cart() {
	if (!(await validateJWTUserlessSC())) redirectServerToLogin("/cart");

	return (
		<div>
			<p className="mt-4 mb-5 ml-4 text-3xl">Cart</p>

			<CartBox />
		</div>
	);
}
