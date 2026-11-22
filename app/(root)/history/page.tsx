import { Metadata } from "next";
import HistoryBox from "./HistoryBox";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { redirectServerToLogin } from "@/lib/client";

export const metadata: Metadata = {
	title: "History"
};

export default async function History() {
	if (!(await validateJWTUserlessSC())) redirectServerToLogin("/history");

	return <HistoryBox />;
}
