"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

function getEffectiveTheme(theme: string | undefined): "light" | "dark" {
	if (theme === "dark" || theme === "light") return theme;
	if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) return "dark";
	return "light";
}

export function useClientTheme() {
	const { resolvedTheme, setTheme } = useTheme();
	const [theme, setClientTheme] = useState<string | undefined>();

	useEffect(() => {
		setClientTheme(resolvedTheme);
	}, [resolvedTheme]);

	function toggleTheme() {
		setTheme(getEffectiveTheme(theme) === "dark" ? "light" : "dark");
	}

	return { theme, toggleTheme, is_dark: theme === "dark" };
}
