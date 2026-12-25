export interface NavMatchChild {
	url: string;
	external?: boolean;
}

export interface NavMatchItem {
	url: string;
	external?: boolean;
	children?: NavMatchChild[];
}

export interface ActiveNavMatch {
	activeTopIndex: number;
	activeChildUrl: string | null;
}

export function normalizeNavPath(input: string, base = "/"): string {
	let raw = input.trim();
	if (!raw) return "/";

	try {
		if (/^https?:\/\//i.test(raw)) {
			raw = new URL(raw).pathname;
		}
	} catch {
		// Fall back to raw string normalization
	}

	const withoutHash = raw.split("#")[0] ?? "";
	const withoutQuery = withoutHash.split("?")[0] ?? "";
	let normalized = `/${withoutQuery}`.replace(/\/{2,}/g, "/");

	const cleanBase = `/${base.trim()}`
		.replace(/\/{2,}/g, "/")
		.replace(/\/$/, "");
	if (cleanBase && cleanBase !== "/" && normalized.startsWith(cleanBase)) {
		const stripped = normalized.slice(cleanBase.length);
		if (!stripped || stripped.startsWith("/")) {
			normalized = stripped || "/";
		}
	}

	if (normalized.length > 1 && normalized.endsWith("/")) {
		normalized = normalized.slice(0, -1);
	}
	return normalized || "/";
}

function isPrefixMatch(path: string, candidate: string): boolean {
	if (candidate === "/") return path === "/";
	return path === candidate || path.startsWith(`${candidate}/`);
}

export function resolveActiveNavState(
	pathname: string,
	items: NavMatchItem[],
	base = "/",
): ActiveNavMatch {
	const target = normalizeNavPath(pathname, base);

	// 1. Exact match on child links or direct top-level links
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item || item.external) continue;

		if (item.children && item.children.length > 0) {
			for (const child of item.children) {
				if (child.external) continue;
				const childPath = normalizeNavPath(child.url, base);
				if (target === childPath) {
					return { activeTopIndex: i, activeChildUrl: childPath };
				}
			}
		} else {
			const topPath = normalizeNavPath(item.url, base);
			if (target === topPath) {
				return { activeTopIndex: i, activeChildUrl: null };
			}
		}
	}

	// 2. Pagination routes (/2, /3, ...) map to home link (/)
	if (/^\/\d+$/.test(target)) {
		const homeIndex = items.findIndex(
			(item) => !item.external && normalizeNavPath(item.url, base) === "/",
		);
		if (homeIndex !== -1) {
			return { activeTopIndex: homeIndex, activeChildUrl: null };
		}
	}

	// 3. Longest prefix match across child links and non-root top-level links
	let bestMatch: ActiveNavMatch = { activeTopIndex: -1, activeChildUrl: null };
	let bestLen = -1;

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item || item.external) continue;

		if (item.children && item.children.length > 0) {
			for (const child of item.children) {
				if (child.external) continue;
				const childPath = normalizeNavPath(child.url, base);
				if (childPath !== "/" && isPrefixMatch(target, childPath)) {
					if (childPath.length > bestLen) {
						bestLen = childPath.length;
						bestMatch = { activeTopIndex: i, activeChildUrl: childPath };
					}
				}
			}
		}

		const topPath = normalizeNavPath(item.url, base);
		if (topPath !== "/" && isPrefixMatch(target, topPath)) {
			if (topPath.length > bestLen) {
				bestLen = topPath.length;
				bestMatch = { activeTopIndex: i, activeChildUrl: null };
			}
		}
	}

	if (bestMatch.activeTopIndex !== -1) {
		return bestMatch;
	}

	// 4. Individual post detail routes (/posts/...) map to the Posts group
	if (target.startsWith("/posts/")) {
		const postGroupIndex = items.findIndex((item) => {
			if (item.external) return false;
			const topPath = normalizeNavPath(item.url, base);
			if (topPath === "/post" || topPath === "/posts") return true;
			return (item.children ?? []).some(
				(c) => !c.external && normalizeNavPath(c.url, base) === "/archive",
			);
		});
		if (postGroupIndex !== -1) {
			return { activeTopIndex: postGroupIndex, activeChildUrl: null };
		}
	}

	return { activeTopIndex: -1, activeChildUrl: null };
}
