"use client";

import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

type NotificationBadgeProps = {
	content?: React.ReactNode;
	variant?: "default" | "secondary" | "warning";
	invisible?: boolean;
	shape?: "circle" | "rectangle";
	className?: string;
	badgeClassName?: string;
	children: React.ReactNode;
};

function NotificationBadge({ content, variant = "secondary", invisible = false, shape = "circle", className, badgeClassName, children }: NotificationBadgeProps) {
	const [is_visible, setIsVisible] = useState(false);
	useEffect(() => {
		setIsVisible(!invisible && content !== undefined && content !== null && content !== false && content !== "");
	}, [invisible, content]);

	return (
		<div className={cn("relative inline-flex", className)}>
			{children}
			{is_visible && (
				<span
					className={cn(
						"border-background absolute z-20 flex min-w-5 items-center justify-center border-2 px-1 text-xs font-semibold",
						shape === "circle" ? "-bottom-0.5 -left-0.5 size-5 rounded-full" : "-bottom-1 -left-1 min-h-5 rounded-md",
						variant === "warning" && "bg-[#F26419] text-white",
						variant === "secondary" && "bg-secondary text-secondary-foreground",
						variant === "default" && "bg-primary text-primary-foreground",
						badgeClassName
					)}
				>
					{content}
				</span>
			)}
		</div>
	);
}

export { NotificationBadge };
