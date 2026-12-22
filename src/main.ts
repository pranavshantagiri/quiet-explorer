import { Plugin } from "obsidian";
import { ExplorerController, type ExplorerOptions } from "./explorer";
import { collectUsedImages, parsePrefixes, sameSet } from "./rules";
import { DEFAULT_SETTINGS, QuietExplorerSettingTab, type QuietExplorerSettings } from "./settings";

const BODY_CLASSES = { tidyRows: "quiet-explorer-rows", softImages: "quiet-explorer-images" } as const;

export default class QuietExplorerPlugin extends Plugin {
	settings: QuietExplorerSettings = { ...DEFAULT_SETTINGS };
	private explorer!: ExplorerController;
	private usedImages = new Set<string>();
	private options!: ExplorerOptions;

	async onload(): Promise<void> {
		await this.readSettings();
		this.explorer = new ExplorerController(
			this.app,
			() => this.options,
			() => void this.toggleHiding(),
		);
		this.addSettingTab(new QuietExplorerSettingTab(this.app, this));
		this.addCommand({ id: "toggle-images", name: "Show or hide images", callback: () => void this.toggleHiding() });

		this.app.workspace.onLayoutReady(() => {
			this.usedImages = collectUsedImages(this.app.metadataCache.resolvedLinks);
			this.apply();
			this.explorer.sync();
			this.registerEvent(this.app.workspace.on("layout-change", () => {
				this.applyBodyClasses();
				this.explorer.sync();
			}));
			this.registerEvent(this.app.metadataCache.on("resolved", () => this.updateUsedImages()));
			this.registerEvent(this.app.vault.on("modify", () => this.explorer.scheduleDecorate()));
		});
	}

	onunload(): void {
		this.explorer.detachAll();
		for (const body of this.bodies()) body.classList.remove(...Object.values(BODY_CLASSES));
	}

	async onExternalSettingsChange(): Promise<void> {
		await this.readSettings();
		this.apply();
	}

	async updateSettings(change: Partial<QuietExplorerSettings>): Promise<void> {
		Object.assign(this.settings, change);
		this.apply();
		await this.saveData(this.settings);
	}

	private async toggleHiding(): Promise<void> {
		await this.updateSettings({ hiding: !this.settings.hiding });
	}

	private async readSettings(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<QuietExplorerSettings> | null) };
		this.buildOptions();
	}

	private updateUsedImages(): void {
		const used = collectUsedImages(this.app.metadataCache.resolvedLinks);
		if (sameSet(used, this.usedImages)) return;
		this.usedImages = used;
		this.apply();
	}

	private buildOptions(): void {
		const { hiding, mode, prefixes, hideEmptiedFolders, folderCounts, dimEmptyNotes } = this.settings;
		this.options = {
			rules: hiding ? { mode, prefixes: parsePrefixes(prefixes), usedPaths: this.usedImages } : null,
			hideEmptiedFolders,
			folderCounts,
			dimEmptyNotes,
		};
	}

	private apply(): void {
		this.buildOptions();
		this.applyBodyClasses();
		this.explorer.refresh();
	}

	private applyBodyClasses(): void {
		for (const body of this.bodies()) {
			body.classList.toggle(BODY_CLASSES.tidyRows, this.settings.tidyRows);
			body.classList.toggle(BODY_CLASSES.softImages, this.settings.softImages);
		}
	}

	/** The main window and every pop-out window. */
	private bodies(): Set<HTMLElement> {
		const bodies = new Set<HTMLElement>([this.app.workspace.containerEl.doc.body]);
		this.app.workspace.iterateAllLeaves((leaf) => bodies.add(leaf.view.containerEl.doc.body));
		return bodies;
	}
}
