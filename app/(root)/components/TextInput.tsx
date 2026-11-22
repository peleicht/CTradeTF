"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface TextInputProps extends Omit<React.ComponentProps<"input">, "onChange" | "size"> {
	label?: React.ReactNode;
	description?: string | React.ReactNode;
	errorMessage?: string;
	isInvalid?: boolean;
	labelPlacement?: "inside" | "outside";
	size?: "sm" | "md" | "lg";
	radius?: string;
	color?: string;
	variant?: string;
	isDisabled?: boolean;
	isRequired?: boolean;
	isClearable?: boolean;
	onClear?: () => void;
	classNames?: {
		inputWrapper?: string;
		label?: string;
		input?: string;
	};
	startContent?: React.ReactNode;
	endContent?: React.ReactNode;
	onValueChange?: (value: string) => void;
}

export default function TextInput({
	label,
	description,
	errorMessage,
	isInvalid,
	labelPlacement = "outside",
	size = "lg",
	className,
	classNames,
	startContent,
	endContent,
	onValueChange,
	onClear,
	isClearable,
	isDisabled,
	isRequired,
	disabled,
	required,
	defaultValue,
	value,
	placeholder,
	type,
	...props
}: TextInputProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue?.toString() ?? "");
	const currentValue = value !== undefined ? String(value) : internalValue;

	const inputHeight = size === "sm" ? "h-7 text-sm" : size === "md" ? "h-9 text-sm" : "h-10";

	return (
		<div className={cn("flex w-52 flex-col gap-1", className)}>
			{labelPlacement === "outside" && label ? <Label className={cn("text-muted-foreground whitespace-nowrap", classNames?.label)}>{label}</Label> : undefined}
			<div
				className={cn(
					"text-foreground border-input bg-primary-50 hover:bg-accent/80 focus-within:border-ring focus-within:ring-ring/30 dark:bg-input/30 dark:hover:bg-input/50 dark:focus-within:ring-ring/50 flex items-center gap-2 rounded-md border px-2.5 shadow-none transition-colors focus-within:ring-3",
					inputHeight,
					isInvalid && "border-destructive ring-destructive/20 dark:border-destructive/50 dark:ring-destructive/40 ring-3",
					(isDisabled ?? disabled) && "cursor-not-allowed opacity-50",
					classNames?.inputWrapper
				)}
			>
				{startContent}
				<Input
					type={type}
					className={cn(
						"h-full min-h-0 flex-1 border-0 bg-transparent px-0 py-0 shadow-none ring-0",
						"hover:bg-transparent focus-visible:border-0 focus-visible:bg-transparent focus-visible:ring-0 aria-invalid:ring-0",
						"dark:bg-transparent dark:hover:bg-transparent dark:focus-visible:bg-transparent",
						classNames?.input
					)}
					value={currentValue}
					placeholder={placeholder || (type === "number" ? "0" : undefined)}
					aria-invalid={isInvalid}
					disabled={isDisabled ?? disabled}
					required={isRequired ?? required}
					onChange={event => {
						if (value === undefined) setInternalValue(event.target.value);
						onValueChange?.(event.target.value);
					}}
					{...props}
				/>
				{endContent}
				{isClearable && currentValue.length > 0 ? (
					<button
						type="button"
						className="text-muted-foreground hover:text-foreground transition-colors"
						onClick={() => {
							if (value === undefined) setInternalValue("");
							onValueChange?.("");
							onClear?.();
						}}
						aria-label="Clear input"
					>
						×
					</button>
				) : undefined}
			</div>
			{description ? <span className="text-muted-foreground ml-1 text-xs">{description}</span> : undefined}
			{isInvalid && errorMessage ? <span className="text-destructive ml-1 text-xs">{errorMessage}</span> : undefined}
		</div>
	);
}
