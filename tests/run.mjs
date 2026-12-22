// Bundles the TypeScript unit tests and runs them in Node.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import esbuild from "esbuild";

const outfile = "tests/.unit.cjs";
await esbuild.build({
	entryPoints: ["tests/unit.test.ts"],
	outfile,
	bundle: true,
	platform: "node",
	format: "cjs",
	logLevel: "warning",
});
const { status } = spawnSync(process.execPath, ["--test", outfile], { stdio: "inherit" });
rmSync(outfile, { force: true });
process.exit(status ?? 1);
