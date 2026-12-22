import assert from "node:assert/strict";
import { test } from "node:test";
import {
	collectUsedAttachments, findProjectFolders, formatSize, kindOf, mentions, parsePrefixes, removePaths, renamePaths, sameSet, shouldHideFile,
	type FileKind, type HideMode,
} from "../src/rules";

const file = (path: string) => {
	const name = path.slice(path.lastIndexOf("/") + 1);
	return { path, name, extension: name.slice(name.lastIndexOf(".") + 1) };
};
const hidden = (path: string, mode: HideMode, { used = [] as string[], prefixes = "Pasted image", kinds = ["image"] as FileKind[], byHand = [] as string[] } = {}) =>
	shouldHideFile(file(path), { mode, kinds: new Set(kinds), prefixes: parsePrefixes(prefixes), usedPaths: new Set(used), hiddenPaths: new Set(byHand) });
const MODES = ["pasted", "used", "all"] as const;

test("file kinds ignore letter case", () => {
	assert.deepEqual(["PNG", "m4a", "MOV", "pdf", "md", "canvas"].map(kindOf), ["image", "audio", "video", "pdf", undefined, undefined]);
});
test("pasted images are hidden in every mode", () => {
	for (const mode of MODES) assert.ok(hidden("a/Pasted image 20260531113150.png", mode));
});
test("a note is only hidden by hand", () => {
	for (const mode of MODES) assert.ok(!hidden("Pasted image notes.md", mode, { used: ["Pasted image notes.md"] }));
	assert.ok(hidden("a.md", "pasted", { byHand: ["a.md"], kinds: [] }));
});
test("other images follow the mode", () => {
	assert.ok(!hidden("a.png", "pasted", { used: ["a.png"] }));
	assert.ok(hidden("a.png", "used", { used: ["a.png"] }));
	assert.ok(!hidden("a.png", "used", { used: ["b/a.png"] }));
	assert.ok(hidden("a.png", "all"));
});
test("only the chosen kinds are hidden", () => {
	assert.ok(!hidden("a.pdf", "all"));
	assert.ok(hidden("a.pdf", "used", { used: ["a.pdf"], kinds: ["pdf"] }));
	assert.ok(!hidden("Pasted image 1.png", "all", { kinds: ["pdf"] }));
});
test("prefixes: several, spaces, case, and blank", () => {
	assert.deepEqual(parsePrefixes(" Pasted image , Screenshot,, "), ["pasted image", "screenshot"]);
	assert.ok(hidden("screenshot 4.png", "pasted", { prefixes: "Pasted image, Screenshot" }));
	assert.ok(!hidden("a.png", "pasted", { prefixes: " , " }));
});
test("used attachments are collected from links", () => {
	const used = collectUsedAttachments({ "n.md": { "a/x.PNG": 2, "other.md": 1 }, "c.canvas": { "y.pdf": 1 } });
	assert.deepEqual([...used].sort(), ["a/x.PNG", "y.pdf"]);
});
test("set comparison", () => {
	assert.ok(sameSet(new Set(["a"]), new Set(["a"])));
	assert.ok(!sameSet(new Set(["a"]), new Set(["b"])));
	assert.ok(!sameSet(new Set(["a"]), new Set(["a", "b"])));
});
test("hidden paths follow renames and deletions, but not of similar names", () => {
	assert.deepEqual(renamePaths(["a", "a/b.md", "ab.md"], "a", "c/d"), ["c/d", "c/d/b.md", "ab.md"]);
	assert.deepEqual(removePaths(["a", "a/b.md", "ab.md"], "a"), ["ab.md"]);
});
test("project folders, never the vault itself", () => {
	assert.deepEqual(findProjectFolders(["package.json", "L/src-tauri/Cargo.toml", "L/package.json", "x/a.md"]).sort(), ["L", "L/src-tauri"]);
});
test("mentions: plain, in an address, and absent", () => {
	assert.ok(mentions("cover: team photo.png", "Team Photo.png"));
	assert.ok(mentions('<img src="team%20photo.png">', "Team Photo.png"));
	assert.ok(mentions("a%26b%20c.png", "a&b c.png"));
	assert.ok(!mentions("team photos", "Team Photo.png"));
});
test("sizes", () => {
	assert.deepEqual([12, 1500, 999_600, 2_340_000].map(formatSize), ["12 B", "2 KB", "1.0 MB", "2.3 MB"]);
});
