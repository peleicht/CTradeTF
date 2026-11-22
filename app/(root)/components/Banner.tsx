"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { useBannerContext } from "./Providers";

const alertStyles = {
	info: "border-blue-300 border-l-blue-400 bg-blue-50 [&_[data-slot=alert-description]]:text-blue-800 [&_[data-slot=alert-title]]:text-blue-900",
	success: "border-green-500 border-l-green-600 bg-green-100 [&_[data-slot=alert-description]]:text-green-800 [&_[data-slot=alert-title]]:text-green-900",
	warning: "border-yellow-500 border-l-yellow-500 bg-yellow-100 [&_[data-slot=alert-description]]:text-yellow-800 [&_[data-slot=alert-title]]:text-yellow-900",
	error: "border-destructive/40 border-l-destructive bg-destructive/10 [&_[data-slot=alert-description]]:text-destructive [&_[data-slot=alert-title]]:text-destructive"
};

export default function Banner() {
	const { banners } = useBannerContext();
	const [is_client, isClient] = useState<boolean>(false);

	useEffect(() => {
		isClient(true);
	}, []);

	if (!is_client) return null;
	if (banners.length == 0) return null;

	return (
		<div className="flex w-full flex-col justify-center gap-2 pb-4">
			{banners.map(banner => (
				<Alert key={banner.type} className={cn("border-l-4 p-4", alertStyles[banner.style])}>
					<AlertTitle>{banner.title}</AlertTitle>
					<AlertDescription>{banner.body}</AlertDescription>
				</Alert>
			))}
		</div>
	);
}
