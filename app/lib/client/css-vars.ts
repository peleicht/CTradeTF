/** Read a theme color from globals.css custom properties (respects .dark overrides). */
export function cssVar(name: string): string {
	if (typeof document === "undefined") return "";
	const var_name = name.startsWith("--") ? name : `--${name}`;
	return getComputedStyle(document.documentElement).getPropertyValue(var_name).trim();
}
