"use client";

import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function UserAvatar({ src, width }: { src?: string; width?: number }) {
	const [loaded, setLoaded] = useState(false);

	const size = width || 44;

	return (
		<div className="relative rounded-md" style={{ width: size, height: size }}>
			{!loaded && <Skeleton className="absolute inset-0 rounded-md" />}
			{src ? (
				<Image
					src={src}
					alt="User Avatar"
					width={size}
					height={size}
					className={cn("min-w-10 rounded-md transition-transform duration-100 hover:scale-105", !loaded && "opacity-0")}
					onLoad={() => setLoaded(true)}
				/>
			) : (
				<Skeleton className="size-full rounded-md" />
			)}
		</div>
	);
}
