/** Which images are left out of the file explorer. */
export type HideMode = "pasted" | "used" | "all";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "avif"]);

export function isImage(extension: string): boolean {
	return IMAGE_EXTENSIONS.has(extension.toLowerCase());
}

/** Splits the "Pasted image, Screenshot" setting into lower-case name beginnings. */
export function parsePrefixes(text: string): string[] {
	return text
		.split(",")
		.map((part) => part.trim().toLowerCase())
		.filter((part) => part.length > 0);
}

export interface HideRules {
	mode: HideMode;
	prefixes: string[];
	usedPaths: ReadonlySet<string>;
}

export function shouldHideImage(file: { path: string; name: string; extension: string }, rules: HideRules): boolean {
	if (!isImage(file.extension)) return false;
	if (rules.mode === "all") return true;
	const name = file.name.toLowerCase();
	if (rules.prefixes.some((prefix) => name.startsWith(prefix))) return true;
	return rules.mode === "used" && rules.usedPaths.has(file.path);
}

/** Every image that some note or canvas links to, from Obsidian's source -> target -> count map. */
export function collectUsedImages(links: Record<string, Record<string, number>>): Set<string> {
	const used = new Set<string>();
	for (const targets of Object.values(links)) {
		for (const path of Object.keys(targets)) {
			if (isImage(path.slice(path.lastIndexOf(".") + 1))) used.add(path);
		}
	}
	return used;
}

export function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
	return a.size === b.size && [...a].every((value) => b.has(value));
}

/** Adds one to every folder above each file: "a/b/c.md" counts for "a/b" and "a". */
export function countByFolder(paths: Iterable<string>): Map<string, number> {
	const counts = new Map<string, number>();
	for (const path of paths) {
		for (let end = path.lastIndexOf("/"); end > 0; end = path.lastIndexOf("/", end - 1)) {
			const folder = path.slice(0, end);
			counts.set(folder, (counts.get(folder) ?? 0) + 1);
		}
	}
	return counts;
}
