import { type Menu, Notice, Plugin, type TAbstractFile } from "obsidian";
import { CleanupModal } from "./cleanup";
import { ExplorerController, type ExplorerOptions } from "./explorer";
import { collectUsedAttachments, type FileKind, parsePrefixes, removePaths, renamePaths, sameSet } from "./rules";
import { DEFAULT_SETTINGS, QuietExplorerSettingTab, type QuietExplorerSettings } from "./settings";

const BODY_CLASSES = { tidyRows: "quiet-explorer-rows", softImages: "quiet-explorer-images" } as const;

export default class QuietExplorerPlugin extends Plugin {
	settings: QuietExplorerSettings = { ...DEFAULT_SETTINGS };
	private explorer!: ExplorerController;
	private usedPaths = new Set<string>();
	private options!: ExplorerOptions;
	private settingTab!: QuietExplorerSettingTab;

	async onload(): Promise<void> {
		await this.readSettings();
		this.explorer = new ExplorerController(
			this.app,
			() => this.options,
			() => void this.toggleHiding(),
		);
		this.settingTab = new QuietExplorerSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);
		this.addCommand({ id: "toggle-hidden", name: "Show or hide hidden files", callback: () => void this.toggleHiding() });
		this.addCommand({ id: "clean-up-images", name: "Clean up unused images", callback: () => this.openCleanup() });
		this.registerEvent(this.app.workspace.on("file-menu", (menu, file, source) => this.addMenuItem(menu, [file], source)));
		this.registerEvent(this.app.workspace.on("files-menu", (menu, files, source) => this.addMenuItem(menu, files, source)));

		this.app.workspace.onLayoutReady(() => {
			this.usedPaths = collectUsedAttachments(this.app.metadataCache.resolvedLinks);
			this.apply();
			this.explorer.sync();
			this.registerEvent(this.app.workspace.on("layout-change", () => {
				this.applyBodyClasses();
				this.explorer.sync();
			}));
			this.registerEvent(this.app.metadataCache.on("resolved", () => this.updateUsedPaths()));
			this.registerEvent(this.app.vault.on("modify", () => this.explorer.scheduleDecorate()));
			this.registerEvent(
				this.app.vault.on("rename", (file, oldPath) => void this.changeHiddenPaths(renamePaths(this.settings.hiddenPaths, oldPath, file.path))),
			);
			this.registerEvent(
				this.app.vault.on("delete", (file) => void this.changeHiddenPaths(removePaths(this.settings.hiddenPaths, file.path))),
			);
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

	openCleanup(): void {
		new CleanupModal(this.app).open();
	}

	async setHidden(paths: string[], hide: boolean): Promise<void> {
		const others = this.settings.hiddenPaths.filter((path) => !paths.includes(path));
		await this.changeHiddenPaths(hide ? [...others, ...paths].sort() : others);
	}

	private async changeHiddenPaths(hiddenPaths: string[]): Promise<void> {
		if (sameSet(new Set(hiddenPaths), new Set(this.settings.hiddenPaths))) return;
		await this.updateSettings({ hiddenPaths });
		this.settingTab.update();
	}

	private addMenuItem(menu: Menu, files: TAbstractFile[], source: string): void {
		if (!source.startsWith("file-explorer")) return;
		const paths = files.map((file) => file.path);
		const hide = !paths.every((path) => this.settings.hiddenPaths.includes(path));
		menu.addItem((item) =>
			item
				.setTitle(hide ? "Hide from file list" : "Stop hiding from file list")
				.setIcon(hide ? "eye-off" : "eye")
				.onClick(async () => {
					await this.setHidden(paths, hide);
					if (hide && this.settings.hiding) new Notice("Hidden. Use the eye button above the file list to see hidden files.");
				}),
		);
	}

	private async toggleHiding(): Promise<void> {
		await this.updateSettings({ hiding: !this.settings.hiding });
	}

	private async readSettings(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<QuietExplorerSettings> | null) };
		this.buildOptions();
	}

	private updateUsedPaths(): void {
		const used = collectUsedAttachments(this.app.metadataCache.resolvedLinks);
		if (sameSet(used, this.usedPaths)) return;
		this.usedPaths = used;
		this.apply();
	}

	private buildOptions(): void {
		const { hiding, mode, prefixes, hiddenPaths, hideEmptiedFolders, folderCounts, dimEmptyNotes } = this.settings;
		const kinds = new Set<FileKind>();
		if (this.settings.hideImages) kinds.add("image");
		if (this.settings.hideAudio) kinds.add("audio");
		if (this.settings.hideVideo) kinds.add("video");
		if (this.settings.hidePdfs) kinds.add("pdf");
		this.options = {
			hiding,
			rules: { kinds, mode, prefixes: parsePrefixes(prefixes), usedPaths: this.usedPaths, hiddenPaths: new Set(hiddenPaths) },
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
