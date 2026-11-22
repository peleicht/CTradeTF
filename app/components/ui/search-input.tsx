"use client";

import * as React from "react";
import { BiX } from "react-icons/bi";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type SearchInputProps = Omit<React.ComponentProps<"input">, "onChange" | "value"> & {
	value: string;
	onValueChange: (value: string) => void;
	startContent?: React.ReactNode;
	endContent?: React.ReactNode;
	isClearable?: boolean;
	inputClassName?: string;
	clearButtonClassName?: string;
	onClear?: () => void;
};

function SearchInput({
	value,
	onValueChange,
	startContent,
	endContent,
	isClearable,
	onClear,
	className,
	inputClassName,
	clearButtonClassName,
	disabled,
	...props
}: SearchInputProps) {
	function clearValue() {
		onValueChange("");
		onClear?.();
	}

	return (
		<div
			role="search"
			data-slot="search-input"
			className={cn(
				"group/search-input text-foreground border-border bg-card dark:bg-input/30 flex h-10 w-full min-w-0 items-center gap-2 rounded-full border px-3 shadow-sm transition-[box-shadow,border-color,background-color]",
				"hover:bg-input",
				"focus-within:border-ring focus-within:ring-ring/50 focus-within:bg-input dark:focus-within:bg-input/50 focus-within:ring-[3px]",
				disabled && "pointer-events-none opacity-50",
				className
			)}
		>
			{startContent ? (
				<span className="text-muted-foreground group-focus-within/search-input:text-foreground flex shrink-0 items-center transition-colors [&_svg]:size-[1.15rem]">
					{startContent}
				</span>
			) : null}
			<Input
				disabled={disabled}
				className={cn(
					"h-full min-w-0 flex-1 border-0 bg-transparent! px-0 shadow-none outline-none",
					"placeholder:text-muted-foreground",
					"focus-visible:border-transparent focus-visible:bg-transparent focus-visible:ring-0",
					"disabled:bg-transparent dark:bg-transparent dark:disabled:bg-transparent",
					inputClassName
				)}
				value={value}
				onChange={event => onValueChange(event.target.value)}
				{...props}
			/>
			{endContent ? <span className="flex shrink-0 items-center">{endContent}</span> : null}
			{isClearable && value.length > 0 && (
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className={cn("text-muted-foreground hover:text-foreground shrink-0 rounded-full", clearButtonClassName)}
					onClick={clearValue}
					aria-label="Clear search"
					tabIndex={-1}
				>
					<BiX data-icon="inline-end" />
				</Button>
			)}
		</div>
	);
}

export { SearchInput };
