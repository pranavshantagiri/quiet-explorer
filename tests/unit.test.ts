import assert from "node:assert/strict";
import { test } from "node:test";
import { collectUsedImages, countByFolder, isImage, parsePrefixes, sameSet, shouldHideImage, type HideMode } from "../src/rules";

const file = (path: string) => {
	const name = path.slice(path.lastIndexOf("/") + 1);
	return { path, name, extension: name.slice(name.lastIndexOf(".") + 1) };
};
const hidden = (path: string, mode: HideMode, used: string[] = [], prefixes = "Pasted image") =>
	shouldHideImage(file(path), { mode, prefixes: parsePrefixes(prefixes), usedPaths: new Set(used) });

test("image types ignore letter case", () => {
	assert.ok(isImage("PNG") && isImage("jpeg"));
	assert.ok(!isImage("md") && !isImage("pdf") && !isImage("canvas"));
});
test("pasted images are hidden in every mode", () => {
	for (const mode of ["pasted", "used", "all"] as const) assert.ok(hidden("a/Pasted image 20260531113150.png", mode));
});
test("a note named like a pasted image is never hidden", () => {
	for (const mode of ["pasted", "used", "all"] as const) assert.ok(!hidden("Pasted image notes.md", mode, ["Pasted image notes.md"]));
});
test("other images follow the mode", () => {
	assert.ok(!hidden("a.png", "pasted", ["a.png"]));
	assert.ok(hidden("a.png", "used", ["a.png"]));
	assert.ok(!hidden("a.png", "used", ["b/a.png"]));
	assert.ok(hidden("a.png", "all"));
});
test("prefixes: several, spaces, case, and blank", () => {
	assert.deepEqual(parsePrefixes(" Pasted image , Screenshot,, "), ["pasted image", "screenshot"]);
	assert.ok(hidden("screenshot 4.png", "pasted", [], "Pasted image, Screenshot"));
	assert.ok(!hidden("a.png", "pasted", [], " , "));
});
test("used images are collected from links", () => {
	const used = collectUsedImages({ "n.md": { "a/x.PNG": 2, "other.md": 1 }, "c.canvas": { "y.jpg": 1 } });
	assert.deepEqual([...used].sort(), ["a/x.PNG", "y.jpg"]);
});
test("set comparison", () => {
	assert.ok(sameSet(new Set(["a"]), new Set(["a"])));
	assert.ok(!sameSet(new Set(["a"]), new Set(["b"])));
	assert.ok(!sameSet(new Set(["a"]), new Set(["a", "b"])));
});
test("folder counts include nested files but not the vault root", () => {
	assert.deepEqual(Object.fromEntries(countByFolder(["a/b/c.md", "a/d.md", "e.md"])), { "a/b": 1, a: 2 });
});
