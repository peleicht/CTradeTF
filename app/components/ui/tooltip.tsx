"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

const tooltipArrowClassName = cn(
	"before:pointer-events-none before:absolute before:z-50 before:border-border before:size-2.5 stroke-width-20 before:rotate-45 before:rounded-[2px] before:bg-popover before:content-['']",
	"data-[side=bottom]:before:top-[-5px] data-[side=bottom]:data-[align=center]:before:left-1/2 data-[side=bottom]:data-[align=center]:before:-translate-x-1/2",
	"data-[side=bottom]:data-[align=start]:before:left-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=bottom]:data-[align=end]:before:right-[calc(var(--tooltip-align-offset)+0.625rem)] data-[side=bottom]:data-[align=end]:before:left-auto",
	"data-[side=bottom]:before:border-t data-[side=bottom]:before:border-l",
	"data-[side=top]:before:bottom-[-5px] data-[side=top]:data-[align=center]:before:left-1/2 data-[side=top]:data-[align=center]:before:-translate-x-1/2",
	"data-[side=top]:data-[align=start]:before:left-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=top]:data-[align=end]:before:right-[calc(var(--tooltip-align-offset)+0.625rem)] data-[side=top]:data-[align=end]:before:left-auto",
	"data-[side=top]:before:border-b data-[side=top]:before:border-r",
	"data-[side=right]:before:left-[-5px] data-[side=right]:data-[align=center]:before:top-1/2 data-[side=right]:data-[align=center]:before:-translate-y-1/2",
	"data-[side=right]:data-[align=start]:before:top-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=right]:data-[align=end]:before:bottom-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=right]:before:border-l data-[side=right]:before:border-b",
	"data-[side=left]:before:right-[-5px] data-[side=left]:data-[align=center]:before:top-1/2 data-[side=left]:data-[align=center]:before:-translate-y-1/2",
	"data-[side=left]:data-[align=start]:before:top-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=left]:data-[align=end]:before:bottom-[calc(var(--tooltip-align-offset)+0.625rem)]",
	"data-[side=left]:before:border-r data-[side=left]:before:border-t"
);

function TooltipProvider({ delayDuration = 0, skipDelayDuration = 0, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
	return <TooltipPrimitive.Provider data-slot="tooltip-provider" delayDuration={delayDuration} skipDelayDuration={skipDelayDuration} {...props} />;
}

function Tooltip({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>) {
	return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
	return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({ className, sideOffset = 12, alignOffset = 0, children, style, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Content
				data-slot="tooltip-content"
				sideOffset={sideOffset}
				alignOffset={alignOffset}
				style={
					{
						...style,
						"--tooltip-align-offset": `${alignOffset}px`
					} as React.CSSProperties
				}
				className={cn(
					"bg-popover text-popover-foreground group/tooltip-content ring-foreground/10 relative z-50 w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) overflow-visible rounded-md border px-3 py-1.5 text-xs shadow-md ring-1 has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm",
					tooltipArrowClassName,
					className
				)}
				{...props}
			>
				<div className="group-data-[state=delayed-open]/tooltip-content:animate-in group-data-[state=delayed-open]/tooltip-content:fade-in-0 group-data-[state=delayed-open]/tooltip-content:slide-in-from-bottom-2 group-data-[state=instant-open]/tooltip-content:animate-in group-data-[state=instant-open]/tooltip-content:fade-in-0 group-data-[state=instant-open]/tooltip-content:slide-in-from-bottom-2 inline-flex items-center gap-1.5 duration-200">
					{children}
				</div>
			</TooltipPrimitive.Content>
		</TooltipPrimitive.Portal>
	);
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
