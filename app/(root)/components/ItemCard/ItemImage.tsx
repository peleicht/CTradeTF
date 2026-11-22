"use client";

import { Skeleton } from "@/components/ui/skeleton";
import Image from "next/image";

interface ItemImageProps {
	src: string;
	size: number;
	className?: string;
	priority?: boolean;
}
export default function ItemImage({ src, size, className = "", priority }: ItemImageProps) {
	let quality = 25;
	if (size > 300) quality = 100;
	else if (size > 150) quality = 75;
	else if (size > 75) quality = 50;

	return (
		<div className={`relative h-[${size}px] w-[${size}px] ${className}`}>
			{src ? (
				<Image src={src} width={size} height={size} quality={quality} priority={priority} alt="" className="relative rounded-md" />
			) : (
				<Skeleton className="rounded-md" style={{ width: size, height: size }} />
			)}
		</div>
	);
}
