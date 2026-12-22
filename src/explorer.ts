import { type App, setIcon, setTooltip, TFile, TFolder, type TAbstractFile, type View } from "obsidian";
import { countByFolder, shouldHideImage, type HideRules } from "./rules";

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
}

export interface ExplorerOptions {
	/** Null while hiding is switched off. */
	rules: HideRules | null;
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
			return options.rules ? items.filter((item) => !item.file || !isHidden(item.file, options)) : items;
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
			const items = Object.values(view.fileItems ?? {});
			const files = items.map((item) => item.file).filter((file): file is TFile => file instanceof TFile);
			const visible = options.rules ? files.filter((file) => !isHidden(file, options)) : files;
			const counts = options.folderCounts ? countByFolder(visible.map((file) => file.path)) : null;

			for (const { file, selfEl } of items) {
				if (!selfEl) continue;
				if (file instanceof TFolder) {
					setMark(selfEl, "quietCount", counts?.get(file.path)?.toString());
				} else if (file instanceof TFile) {
					const empty = options.dimEmptyNotes && file.extension === "md" && file.stat.size === 0;
					setMark(selfEl, "quietEmpty", empty ? "true" : undefined);
				}
			}
			if (button) updateButton(button, options.rules !== null, files.length - visible.length);
		}
	}
}

function isHidden(file: TAbstractFile, options: ExplorerOptions): boolean {
	const { rules } = options;
	if (!rules) return false;
	if (file instanceof TFile) return shouldHideImage(file, rules);
	if (!(file instanceof TFolder) || !options.hideEmptiedFolders) return false;
	// A folder that is really empty stays, so a new folder does not vanish.
	return file.children.length > 0 && file.children.every((child) => isHidden(child, options));
}

function updateButton(button: HTMLElement, hiding: boolean, count: number): void {
	const images = count === 1 ? "1 hidden image" : `${count} hidden images`;
	const label = hiding ? `Show ${images}` : "Hide images";
	if (button.dataset.quietLabel === label) return;
	button.dataset.quietLabel = label;
	setIcon(button, hiding ? "image-off" : "image");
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
}
