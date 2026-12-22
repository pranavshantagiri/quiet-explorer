import { type App, ButtonComponent, Modal, Notice, type TFile } from "obsidian";
import { collectUsedAttachments, findProjectFolders, formatSize, isInside, kindOf, mentions } from "./rules";

const TEXT_EXTENSIONS = new Set(["md", "canvas", "base", "html", "htm", "css", "js", "json", "txt"]);
const READ_AT_ONCE = 50;

interface UnusedImages {
	files: TFile[];
	/** Images left out because they belong to a code project, where notes say nothing about their use. */
	inProjects: number;
}

/** Images that no note or canvas links to and that no text file outside code projects mentions by name. */
export async function findUnusedImages(app: App): Promise<UnusedImages> {
	const all = app.vault.getFiles();
	const projects = findProjectFolders(all.map((file) => file.path));
	const inProject = (file: TFile) => projects.some((folder) => isInside(file.path, folder));
	const used = collectUsedAttachments(app.metadataCache.resolvedLinks);

	const unlinked = all.filter((file) => kindOf(file.extension) === "image" && !used.has(file.path));
	let files = unlinked.filter((file) => !inProject(file));
	const inProjects = unlinked.length - files.length;

	// Links miss some uses, such as a cover image named in a property or an HTML tag.
	const texts = all.filter((file) => TEXT_EXTENSIONS.has(file.extension.toLowerCase()) && !inProject(file));
	for (let start = 0; start < texts.length && files.length > 0; start += READ_AT_ONCE) {
		const contents = await Promise.all(texts.slice(start, start + READ_AT_ONCE).map((file) => app.vault.cachedRead(file)));
		for (const content of contents) {
			const text = content.toLowerCase();
			files = files.filter((file) => !mentions(text, file.name));
		}
	}
	files.sort((a, b) => b.stat.size - a.stat.size);
	return { files, inProjects };
}

const countImages = (count: number) => (count === 1 ? "1 image" : `${count} images`);
const totalSize = (files: Iterable<TFile>) => formatSize([...files].reduce((sum, file) => sum + file.stat.size, 0));

export class CleanupModal extends Modal {
	private readonly selected = new Set<TFile>();
	private readonly checkboxes = new Map<TFile, HTMLInputElement>();
	private footerEl!: HTMLElement;

	onOpen(): void {
		this.modalEl.addClass("quiet-explorer-cleanup");
		this.setTitle("Unused images");
		this.contentEl.createEl("p", { text: "Checking your notes…" });
		findUnusedImages(this.app).then(
			(found) => this.showImages(found),
			(error: unknown) => {
				console.error("Quiet Explorer: could not check for unused images", error);
				this.contentEl.empty();
				this.contentEl.createEl("p", { text: "Your notes could not be checked, so nothing is listed. Close this and try again." });
			},
		);
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private showImages({ files, inProjects }: UnusedImages): void {
		const { contentEl } = this;
		contentEl.empty();
		const skipped = inProjects > 0 ? ` ${countImages(inProjects)} inside code projects ${inProjects === 1 ? "is" : "are"} not listed.` : "";
		if (files.length === 0) {
			contentEl.createEl("p", { text: `Every image is used in a note or canvas.${skipped}` });
			return;
		}
		contentEl.createEl("p", {
			text: `No note or canvas uses ${files.length === 1 ? "this image" : `these ${files.length} images`} (${totalSize(files)}). Choose the ones you no longer need.${skipped}`,
		});
		const grid = contentEl.createDiv({ cls: "quiet-explorer-cleanup-grid" });
		for (const file of files) this.addCard(grid, file);
		this.footerEl = contentEl.createDiv({ cls: "quiet-explorer-cleanup-footer" });
		this.showChoices(files);
	}

	private addCard(grid: HTMLElement, file: TFile): void {
		const card = grid.createEl("label", { cls: "quiet-explorer-cleanup-card" });
		card.createEl("img", { attr: { src: this.app.vault.getResourcePath(file), alt: "", loading: "lazy" } });
		const row = card.createDiv({ cls: "quiet-explorer-cleanup-name" });
		const checkbox = row.createEl("input", { type: "checkbox" });
		row.createSpan({ text: file.path });
		card.createDiv({ cls: "quiet-explorer-cleanup-size", text: formatSize(file.stat.size) });
		this.checkboxes.set(file, checkbox);
		checkbox.addEventListener("change", () => {
			if (checkbox.checked) this.selected.add(file);
			else this.selected.delete(file);
			this.showChoices([...this.checkboxes.keys()]);
		});
	}

	private showChoices(files: TFile[]): void {
		this.footerEl.empty();
		const allSelected = this.selected.size === files.length;
		new ButtonComponent(this.footerEl).setButtonText(allSelected ? "Select none" : "Select all").onClick(() => {
			for (const [file, checkbox] of this.checkboxes) {
				checkbox.checked = !allSelected;
				if (allSelected) this.selected.delete(file);
				else this.selected.add(file);
			}
			this.showChoices(files);
		});
		new ButtonComponent(this.footerEl)
			.setButtonText(this.selected.size > 0 ? `Move ${countImages(this.selected.size)} to trash` : "Move to trash")
			.setDisabled(this.selected.size === 0)
			.onClick(() => this.showConfirmation(files));
	}

	private showConfirmation(files: TFile[]): void {
		for (const checkbox of this.checkboxes.values()) checkbox.disabled = true;
		this.footerEl.empty();
		this.footerEl.createSpan({ text: `Move ${countImages(this.selected.size)} (${totalSize(this.selected)}) to the trash?` });
		new ButtonComponent(this.footerEl).setButtonText("Cancel").onClick(() => {
			for (const checkbox of this.checkboxes.values()) checkbox.disabled = false;
			this.showChoices(files);
		});
		const confirm = new ButtonComponent(this.footerEl).setButtonText("Move to trash").setCta();
		confirm.onClick(async () => {
			confirm.setDisabled(true);
			await this.trashSelected();
			this.close();
		});
	}

	private async trashSelected(): Promise<void> {
		let moved = 0;
		let kept = 0;
		try {
			// A note may have started using one of them while this window was open.
			const stillUnused = new Set((await findUnusedImages(this.app)).files);
			for (const file of this.selected) {
				if (!stillUnused.has(file)) {
					kept++;
					continue;
				}
				// Not fileManager.trashFile: that deletes for good if the user set Obsidian to do so, and this promises the trash.
				await this.app.vault.trash(file, true);
				moved++;
			}
		} catch (error) {
			console.error("Quiet Explorer: could not move images to the trash", error);
			new Notice(`Something went wrong. ${countImages(moved)} moved to the trash, the rest left in place.`);
			return;
		}
		new Notice(`${countImages(moved)} moved to the trash.${kept > 0 ? ` ${countImages(kept)} kept because a note uses it now or it is gone.` : ""}`);
	}
}
