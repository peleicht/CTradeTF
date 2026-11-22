"use client";

import * as React from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface DropdownProps {
	label?: React.ReactNode;
	placeholder?: string;
	description?: string;
	options: { key: string; name: string }[];
	onDropdownChange?: (value: string[]) => void;
	className?: string;
	defaultSelectedKeys?: Iterable<React.Key> | "all";
	selectedKeys?: Iterable<React.Key> | "all";
	selectionMode?: "single" | "multiple";
	labelPlacement?: "inside" | "outside";
	size?: "sm" | "md" | "lg";
	popoverProps?: { className?: string; radius?: string };
	disallowEmptySelection?: boolean;
	isDisabled?: boolean;
	"aria-label"?: string;
	classNames?: {
		trigger?: string;
		label?: string;
	};
}

function normalizeKeys(keys?: Iterable<React.Key> | "all"): string[] {
	if (!keys || keys === "all") return [];
	return Array.from(keys).map(key => String(key));
}

export default function Dropdown({
	label,
	placeholder,
	description,
	options,
	onDropdownChange,
	className,
	defaultSelectedKeys,
	selectedKeys,
	selectionMode = "single",
	labelPlacement = "outside",
	size = "lg",
	popoverProps,
	disallowEmptySelection,
	isDisabled,
	classNames,
	"aria-label": ariaLabel
}: DropdownProps) {
	const [selected, setSelected] = React.useState<string[]>(() => normalizeKeys(defaultSelectedKeys));
	const [open, setOpen] = React.useState(false);

	React.useEffect(() => {
		if (selectedKeys !== undefined) {
			setSelected(normalizeKeys(selectedKeys));
		}
	}, [selectedKeys]);

	function updateSelection(next: string[]) {
		if (disallowEmptySelection && next.length === 0) return;
		setSelected(next);
		onDropdownChange?.(next);
	}

	function toggleOption(key: string) {
		if (selectionMode === "single") {
			const next = selected.includes(key) && !disallowEmptySelection ? [] : [key];
			updateSelection(next);
			setOpen(false);
			return;
		}

		const next = selected.includes(key) ? selected.filter(value => value !== key) : [...selected, key];
		updateSelection(next);
	}

	function displayValue() {
		if (selected.length === 0) {
			if (labelPlacement === "inside" && label) return String(label);
			return placeholder?.trim() || "Select...";
		}

		return selected.map(key => options.find(option => option.key === key)?.name || key).join(", ");
	}

	const triggerHeight = size === "sm" ? "h-7 text-sm" : size === "md" ? "h-9 text-sm" : "h-10";

	return (
		<div className={cn("flex w-52 flex-col gap-1", className)}>
			{labelPlacement === "outside" && label ? <Label className={cn("text-muted-foreground whitespace-nowrap", classNames?.label)}>{label}</Label> : undefined}
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="outline"
						role="combobox"
						aria-expanded={open}
						aria-label={ariaLabel || (typeof label === "string" ? label : undefined)}
						disabled={isDisabled}
						className={cn(
							"border-input bg-primary-50 hover:bg-accent/80 text-foreground dark:bg-input/70 dark:hover:bg-input w-full justify-between rounded-md px-2.5 font-normal shadow-none transition-colors",
							open && "border-ring ring-ring/30 dark:ring-ring/50 ring-3",
							triggerHeight,
							classNames?.trigger
						)}
					>
						<span className={cn("truncate", selected.length === 0 && "text-muted-foreground")}>{displayValue()}</span>
						<ChevronDownIcon className={cn("text-muted-foreground size-4 shrink-0 transition-transform", open && "rotate-180")} />
					</Button>
				</PopoverTrigger>
				<PopoverContent
					align="start"
					className={cn(
						"border-border bg-popover text-popover-foreground ring-foreground/10 w-(--radix-popover-trigger-width) min-w-fit border p-1 shadow-lg ring-1",
						popoverProps?.className
					)}
				>
					<div className={cn("flex max-h-96 flex-col gap-0.5", options.length > 14 && "overflow-y-auto")}>
						{options.map(option => {
							const checked = selected.includes(option.key);

							if (selectionMode === "single") {
								return (
									<button
										key={option.key}
										type="button"
										className={cn(
											"hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/80 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
											checked && "bg-accent text-accent-foreground dark:bg-accent/80"
										)}
										onClick={() => toggleOption(option.key)}
									>
										{option.name}
									</button>
								);
							}

							return (
								<div
									key={option.key}
									className={cn(
										"hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/80 flex items-center gap-2 rounded-md px-2 transition-colors",
										checked && "bg-accent text-accent-foreground dark:bg-accent/80"
									)}
								>
									<Checkbox id={`dropdown-${option.key}`} checked={checked} onCheckedChange={() => toggleOption(option.key)} />
									<Label htmlFor={`dropdown-${option.key}`} className="flex-1 py-1.5 font-normal">
										{option.name}
									</Label>
								</div>
							);
						})}
					</div>
				</PopoverContent>
			</Popover>
			{description ? <p className="text-muted-foreground text-xs">{description}</p> : undefined}
		</div>
	);
}
