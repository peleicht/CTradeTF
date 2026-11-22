import { type ReactNode } from "react";

export function MobileField({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex min-w-0 flex-col gap-0.5">
			<span className="text-muted-foreground text-xs font-medium">{label}</span>
			<div className="min-w-0 overflow-hidden">{children}</div>
		</div>
	);
}
