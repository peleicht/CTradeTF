import { cn } from "@/lib/utils";

const qualityLightClasses: Record<number, string> = {
	0: "text-quality-0",
	1: "text-quality-1-200",
	3: "text-quality-3-200",
	5: "text-quality-5-200",
	6: "text-quality-6",
	7: "text-quality-7",
	8: "text-quality-8",
	9: "text-quality-9",
	11: "text-quality-11-400",
	13: "text-quality-13",
	14: "text-quality-14-400",
	15: "text-quality-15"
};

const qualityDarkClasses: Record<number, string> = {
	0: "text-quality-0 dark:text-quality-0-200",
	1: "text-quality-1 dark:text-quality-1-200",
	3: "text-quality-3 dark:text-quality-3-400",
	5: "text-quality-5 dark:text-quality-5-200",
	6: "text-quality-6-700",
	7: "text-quality-7",
	8: "text-quality-8",
	9: "text-quality-9",
	11: "text-quality-11",
	13: "text-quality-13",
	14: "text-quality-14 dark:text-quality-14-400",
	15: "text-quality-15-700 dark:text-quality-15"
};

function resolveQualityClass(quality: number | undefined, mode: "light" | "dark") {
	const map = mode === "light" ? qualityLightClasses : qualityDarkClasses;

	if (quality === undefined) {
		return mode === "light" ? qualityLightClasses[6] : qualityDarkClasses[6];
	}

	return map[quality];
}

export function QualityTextLight({ quality, text, className }: { quality?: number; text: string; className?: string }) {
	return <p className={cn(resolveQualityClass(quality, "light"), className)}>{text}</p>;
}

export function QualityTextDark({ quality, text, className }: { quality?: number; text: string; className?: string }) {
	return <p className={cn(resolveQualityClass(quality, "dark"), className)}>{text}</p>;
}
