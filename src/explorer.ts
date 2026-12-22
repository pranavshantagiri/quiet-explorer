import { type App, setIcon, setTooltip, TFile, TFolder, type TAbstractFile, type View } from "obsidian";
import { shouldHideFile, type HideRules } from "./rules";

/** The parts of Obsidian's file explorer used here. They are not in the public API, so all are optional. */
interface ExplorerItem {
	file?: TAbstractFile;
	selfEl?: HTMLElement;
}
type SortedItems = (folder: TFolder) => ExplorerItem[];
interface ExplorerView extends View {
	getSortedFolderItems?: SortedItems;
	requestSort?: () => void;
	fileItems?: Record<string, ExplorerItem>;
	navFileContainerEl?: HTMLElement;
}

interface AppWithViewRegistry extends App {
	viewRegistry?: { isExtensionRegistered?: (extension: string) => boolean };
}

export interface ExplorerOptions {
	hiding: boolean;
	rules: HideRules;
	hideEmptiedFolders: boolean;
	folderCounts: boolean;
	dimEmptyNotes: boolean;
}

interface Attachment {
	button: HTMLElement | null;
	detach: () => void;
}

/** Filters and decorates every open file explorer, and puts each one back as it was on detach. */
export class ExplorerController {
	private readonly attached = new Map<ExplorerView, Attachment>();
	private decorateTimer: number | null = null;

	constructor(
		private readonly app: App,
		private readonly getOptions: () => ExplorerOptions,
		private readonly onToggle: () => void,
	) {}

	/** Attaches to explorers that have appeared and forgets ones that have closed. */
	sync(): void {
		const open = new Set<ExplorerView>();
		for (const leaf of this.app.workspace.getLeavesOfType("file-explorer")) {
			const view = leaf.view as ExplorerView;
			// A tab that has not been opened yet holds a placeholder without these methods.
			if (typeof view.getSortedFolderItems !== "function" || typeof view.requestSort !== "function") continue;
			open.add(view);
			if (!this.attached.has(view)) {
				this.attached.set(view, this.attach(view));
				view.requestSort();
			}
		}
		for (const [view, attachment] of this.attached) {
			if (open.has(view)) continue;
			attachment.detach();
			this.attached.delete(view);
		}
		this.scheduleDecorate();
	}

	/** Rebuilds the lists after a setting or a link changed. */
	refresh(): void {
		for (const view of this.attached.keys()) view.requestSort?.();
		this.scheduleDecorate();
	}

	detachAll(): void {
		if (this.decorateTimer !== null) window.clearTimeout(this.decorateTimer);
		this.decorateTimer = null;
		for (const [view, attachment] of this.attached) {
			attachment.detach();
			view.requestSort?.();
		}
		this.attached.clear();
	}

	scheduleDecorate(): void {
		if (this.decorateTimer !== null) return;
		this.decorateTimer = window.setTimeout(() => {
			this.decorateTimer = null;
			this.decorate();
		}, 100);
	}

	private attach(view: ExplorerView): Attachment {
		const hadOwn = Object.prototype.hasOwnProperty.call(view, "getSortedFolderItems");
		const original = view.getSortedFolderItems as SortedItems;
		let active = true;
		const filtered: SortedItems = (folder) => {
			const items = original.call(view, folder);
			if (!active) return items;
			this.scheduleDecorate();
			const options = this.getOptions();
			return options.hiding ? items.filter((item) => !item.file || !isHidden(view, item.file, options)) : items;
		};
		view.getSortedFolderItems = filtered;

		const bar = view.containerEl.querySelector<HTMLElement>(".nav-buttons-container");
		const button = bar?.createDiv({ cls: "clickable-icon nav-action-button quiet-explorer-toggle" }) ?? null;
		button?.addEventListener("click", this.onToggle);

		return {
			button,
			detach: () => {
				active = false;
				// If another plugin wrapped the method after us, leave its wrapper; ours now passes straight through.
				if (view.getSortedFolderItems === filtered) {
					if (hadOwn) view.getSortedFolderItems = original;
					else delete view.getSortedFolderItems;
				}
				button?.remove();
				for (const item of Object.values(view.fileItems ?? {})) clearMarks(item.selfEl);
			},
		};
	}

	private decorate(): void {
		const options = this.getOptions();
		for (const [view, { button }] of this.attached) {
			const hiddenFiles = decorateFolder(view, this.app.vault.getRoot(), options, false).hidden;
			if (button) updateButton(button, options.hiding, hiddenFiles);
		}
	}
}

/** Marks everything below a folder, and counts the files that are listed and the ones this plugin hides. */
function decorateFolder(view: ExplorerView, folder: TFolder, options: ExplorerOptions, insideHidden: boolean): { listed: number; hidden: number } {
	let listed = 0;
	let hidden = 0;
	for (const child of folder.children) {
		if (isNeverListed(view, child)) continue;
		const hide = insideHidden || isHidden(view, child, options);
		const el = view.fileItems?.[child.path]?.selfEl;
		// While everything is shown, items hidden by hand stay recognizable.
		if (el) setMark(el, "quietHidden", !options.hiding && options.rules.hiddenPaths.has(child.path) ? "true" : undefined);

		if (child instanceof TFolder) {
			const inside = decorateFolder(view, child, options, hide);
			listed += inside.listed;
			hidden += inside.hidden;
			if (el) setMark(el, "quietCount", options.folderCounts && inside.listed > 0 ? String(inside.listed) : undefined);
		} else if (child instanceof TFile) {
			if (hide) hidden++;
			if (!hide || !options.hiding) listed++;
			const empty = options.dimEmptyNotes && child.extension === "md" && child.stat.size === 0;
			if (el) setMark(el, "quietEmpty", empty ? "true" : undefined);
		}
	}
	return { listed, hidden };
}

/** Obsidian keeps track of file types it cannot open, but does not list them unless told to. */
function isNeverListed(view: ExplorerView, file: TAbstractFile): boolean {
	if (!(file instanceof TFile) || view.navFileContainerEl?.hasClass("show-unsupported")) return false;
	const { viewRegistry } = view.app as AppWithViewRegistry;
	return viewRegistry?.isExtensionRegistered?.(file.extension) === false;
}

function isHidden(view: ExplorerView, file: TAbstractFile, options: ExplorerOptions): boolean {
	if (file instanceof TFile) return shouldHideFile(file, options.rules);
	if (options.rules.hiddenPaths.has(file.path)) return true;
	if (!(file instanceof TFolder) || !options.hideEmptiedFolders) return false;
	// Only hide a folder when hiding is what emptied it, so a new folder does not vanish.
	let emptied = false;
	for (const child of file.children) {
		if (isNeverListed(view, child)) continue;
		if (!isHidden(view, child, options)) return false;
		emptied = true;
	}
	return emptied;
}

function updateButton(button: HTMLElement, hiding: boolean, count: number): void {
	const label = hiding ? `Show ${count} hidden ${count === 1 ? "file" : "files"}` : "Hide files again";
	if (button.dataset.quietLabel === label) return;
	button.dataset.quietLabel = label;
	setIcon(button, hiding ? "eye-off" : "eye");
	setTooltip(button, label);
}

function setMark(el: HTMLElement, key: string, value: string | undefined): void {
	if (el.dataset[key] === value) return;
	if (value === undefined) delete el.dataset[key];
	else el.dataset[key] = value;
}

function clearMarks(el: HTMLElement | undefined): void {
	if (!el) return;
	delete el.dataset.quietCount;
	delete el.dataset.quietEmpty;
	delete el.dataset.quietHidden;
}
