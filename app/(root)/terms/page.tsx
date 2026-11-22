import { Card, CardContent } from "@/components/ui/card";
import { readFile } from "fs/promises";
import { Metadata } from "next";
import DownloadButton from "./DownloadButton";

export const metadata: Metadata = {
	title: "CTrade - Terms of Service",
	description: "Terms of Service for CTrade"
};

export default async function TermsOfService() {
	const path = process.cwd() + "/app/(root)/terms/body.html"; // requires full path without variables
	const body = await readFile(path, "utf-8");

	return (
		<Card className="relative mx-auto mb-8 w-full max-w-6xl">
			<CardContent>
				<DownloadButton html={body} className="absolute right-4" />
				<div dangerouslySetInnerHTML={{ __html: body }} className="mt-12 sm:mt-0" />
			</CardContent>
		</Card>
	);
}
