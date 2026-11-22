"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

const forced_light_theme_routes = ["/api/docs"];

export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
	// React 19 warns when next-themes renders its inline <script> during client render.
	// Keep the blocking script on the server; on the client use a non-executable type.
	const scriptProps = typeof window === "undefined" ? undefined : ({ type: "application/json" } as const);
	const pathname = usePathname();

	return (
		<NextThemesProvider scriptProps={scriptProps} forcedTheme={forced_light_theme_routes.includes(pathname) ? "light" : undefined} {...props}>
			{children}
		</NextThemesProvider>
	);
}
