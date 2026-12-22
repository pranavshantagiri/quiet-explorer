export type FileKind = "image" | "audio" | "video" | "pdf";

/** Which attachments of the chosen kinds are left out of the file explorer. */
export type HideMode = "pasted" | "used" | "all";

const EXTENSIONS: Record<FileKind, string[]> = {
	image: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "avif"],
	audio: ["mp3", "wav", "m4a", "ogg", "3gp", "flac", "opus"],
	video: ["mp4", "webm", "ogv", "mov", "mkv"],
	pdf: ["pdf"],
};
const KIND_BY_EXTENSION = new Map<string, FileKind>(
	(Object.keys(EXTENSIONS) as FileKind[]).flatMap((kind) => EXTENSIONS[kind].map((extension) => [extension, kind] as const)),
);

export function kindOf(extension: string): FileKind | undefined {
	return KIND_BY_EXTENSION.get(extension.toLowerCase());
}

/** Splits the "Pasted image, Screenshot" setting into lower-case name beginnings. */
export function parsePrefixes(text: string): string[] {
	return text
		.split(",")
		.map((part) => part.trim().toLowerCase())
		.filter((part) => part.length > 0);
}

export interface HideRules {
	kinds: ReadonlySet<FileKind>;
	mode: HideMode;
	prefixes: string[];
	usedPaths: ReadonlySet<string>;
	/** Files and folders the user hid by hand. */
	hiddenPaths: ReadonlySet<string>;
}

export function shouldHideFile(file: { path: string; name: string; extension: string }, rules: HideRules): boolean {
	if (rules.hiddenPaths.has(file.path)) return true;
	const kind = kindOf(file.extension);
	if (!kind || !rules.kinds.has(kind)) return false;
	if (rules.mode === "all") return true;
	const name = file.name.toLowerCase();
	if (rules.prefixes.some((prefix) => name.startsWith(prefix))) return true;
	return rules.mode === "used" && rules.usedPaths.has(file.path);
}

/** Every attachment that some note or canvas links to, from Obsidian's source -> target -> count map. */
export function collectUsedAttachments(links: Record<string, Record<string, number>>): Set<string> {
	const used = new Set<string>();
	for (const targets of Object.values(links)) {
		for (const path of Object.keys(targets)) {
			if (kindOf(path.slice(path.lastIndexOf(".") + 1))) used.add(path);
		}
	}
	return used;
}

export function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
	return a.size === b.size && [...a].every((value) => b.has(value));
}

export function isInside(path: string, folder: string): boolean {
	return path.startsWith(`${folder}/`);
}

/** Follows a rename of a hidden item or of any folder above it. */
export function renamePaths(paths: string[], oldPath: string, newPath: string): string[] {
	return paths.map((path) => (path === oldPath || isInside(path, oldPath) ? newPath + path.slice(oldPath.length) : path));
}

export function removePaths(paths: string[], deleted: string): string[] {
	return paths.filter((path) => path !== deleted && !isInside(path, deleted));
}

const PROJECT_FILES = new Set([
	"package.json", "cargo.toml", "pyproject.toml", "go.mod", "pom.xml", "build.gradle", "build.gradle.kts",
	"composer.json", "pubspec.yaml", "gemfile", "cmakelists.txt", "androidmanifest.xml",
]);

/** Folders that hold a code project. The vault's own top folder never counts. */
export function findProjectFolders(paths: Iterable<string>): string[] {
	const folders = new Set<string>();
	for (const path of paths) {
		const slash = path.lastIndexOf("/");
		if (slash > 0 && PROJECT_FILES.has(path.slice(slash + 1).toLowerCase())) folders.add(path.slice(0, slash));
	}
	return [...folders];
}

/** Whether a text mentions a file by name, written plainly or as it appears in a web address. */
export function mentions(lowerCaseText: string, name: string): boolean {
	return [name, encodeURI(name), encodeURIComponent(name)].some((form) => lowerCaseText.includes(form.toLowerCase()));
}

export function formatSize(bytes: number): string {
	if (bytes < 1000) return `${bytes} B`;
	if (bytes < 999_500) return `${Math.round(bytes / 1000)} KB`;
	return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
