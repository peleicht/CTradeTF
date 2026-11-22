"use client";

import { Button } from "@/components/ui/button";
import { ComponentProps } from "react";

const HIGHLIGHT_CLASS = "scroll-target-highlight";

export default function ScrollToButton({
	targetId,
	highlight = false,
	onClick,
	...props
}: ComponentProps<typeof Button> & { targetId: string; highlight?: boolean }) {
	return (
		<Button
			{...props}
			onClick={event => {
				const target = document.getElementById(targetId);
				target?.scrollIntoView({ behavior: "smooth", block: "start" });

				if (highlight && target) {
					target.classList.remove(HIGHLIGHT_CLASS);
					void target.offsetWidth;
					target.classList.add(HIGHLIGHT_CLASS);
					target.addEventListener("animationend", () => target.classList.remove(HIGHLIGHT_CLASS), { once: true });
				}

				onClick?.(event);
			}}
		/>
	);
}
