"use client";

import { Button } from "@/components/ui/button";

export default function DownloadButton({ html, className }: { html: string; className?: string }) {
	return (
		<Button
			className={className}
			onClick={() => {
				const a = document.createElement("a");
				const blob = new Blob([html], { type: "text/html" });
				const url = URL.createObjectURL(blob);
				a.href = url;
				a.download = "TermsOfService.html";
				a.click();
				URL.revokeObjectURL(url);
			}}
		>
			Print
		</Button>
	);
}
