import { Metadata } from "next";
import FundBox from "./FundBox";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { redirectServerToLogin } from "@/lib/client";

export const metadata: Metadata = {
	title: "Add Funds"
};

export default async function Fund() {
	if (!(await validateJWTUserlessSC())) redirectServerToLogin("/fund");

	return (
		<div className="mx-auto max-w-(--breakpoint-xl)">
			<p className="mb-5 ml-4 text-3xl">Add Funds</p>

			<FundBox />
		</div>
	);
}
