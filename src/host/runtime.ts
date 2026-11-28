/**
 * Runtime value adapter for host dependency (@oh-my-pi/pi-coding-agent).
 *
 * Host subpath imports carry no semver commitment. This module re-exports every
 * runtime value the plugin consumes so a host refactor breaks once here, not across 21 files.
 *
 * See plan 023 and the Biome fence at biome.json (noRestrictedImports override).
 */

import { splitInternalUrlSel as hostSplitInternalUrlSel } from "@oh-my-pi/pi-coding-agent/tools/details/read";
import type { ContextUsageLevel, SymbolPreset, ThemeColor } from "./types";

export { normalizeToolName } from "@oh-my-pi/pi-coding-agent/tools/builtin-names";
export { splitPathAndSel } from "@oh-my-pi/pi-coding-agent/tools/details/read";
export { expandPath, resolveReadPath } from "@oh-my-pi/pi-coding-agent/tools/path-utils";
export { replaceTabs, sliceWithWidth, truncateToWidth } from "@oh-my-pi/pi-coding-agent/utils/text-width";
export { calculateTokensPerSecond } from "@oh-my-pi/pi-coding-agent/utils/token-rate";
export { Ellipsis } from "@oh-my-pi/pi-natives";
export { terminalCapabilities } from "@oh-my-pi/pi-tui/driver/session";
export { visibleWidth } from "@oh-my-pi/pi-tui/text/width";

/**
 * Split an internal URL (`skill://`, `memory://`) from its trailing line-selector chain.
 * Host v19 moved `splitInternalUrlSel` into `tools/details/read` and requires a scheme-spec lookup callback.
 */
export function splitInternalUrlSel(raw: string): { path: string; sel?: string } {
	return hostSplitInternalUrlSel(raw, () => ({ selectors: "lines" }));
}

const CONTEXT_LEVELS: readonly { level: ContextUsageLevel; percent: number; tokens: number }[] = [
	{ level: "error", percent: 90, tokens: 500_000 },
	{ level: "purple", percent: 70, tokens: 270_000 },
	{ level: "warning", percent: 50, tokens: 150_000 },
];

/**
 * Classify context fill into host severity bands. Mirrors `contextLevel` in
 * `packages/coding-agent/src/ui/status/format.ts` (not exported in host v19's bundled module table).
 */
export function getContextUsageLevel(contextPercent: number, contextWindow: number): ContextUsageLevel {
	if (!Number.isFinite(contextPercent) || contextPercent <= 0) return "normal";
	for (const { level, percent, tokens } of CONTEXT_LEVELS) {
		const start =
			Number.isFinite(contextWindow) && contextWindow > 0
				? Math.min(percent, (tokens / contextWindow) * 100)
				: percent;
		if (contextPercent >= start) return level;
	}
	return "normal";
}

/** Map a context usage severity level to its host theme color token. */
export function getContextUsageThemeColor(level: ContextUsageLevel): ThemeColor {
	switch (level) {
		case "error":
			return "error";
		case "purple":
			return "thinkingHigh";
		case "warning":
			return "warning";
		case "normal":
			return "statusLineContext";
	}
}

/** Read the active symbol preset from v19 `theme.symbols.preset` or legacy `theme.getSymbolPreset()`. */
export function readSymbolPreset(theme: {
	readonly symbols?: { readonly preset?: SymbolPreset };
	readonly getSymbolPreset?: () => SymbolPreset;
}): SymbolPreset {
	return theme.symbols?.preset ?? theme.getSymbolPreset?.() ?? "unicode";
}

/** Resolve a theme color token to `#rrggbb` via v19 `theme.hex()` or legacy `theme.getColorHex()`. */
export function readThemeHex(
	theme: {
		readonly hex?: (color: ThemeColor) => string;
		readonly getColorHex?: (color: ThemeColor) => string;
	},
	color: ThemeColor,
): string | undefined {
	return theme.hex?.(color) ?? theme.getColorHex?.(color);
}
