import { type App, PluginSettingTab, type SettingDefinitionControl, type SettingDefinitionItem } from "obsidian";
import type QuietExplorerPlugin from "./main";
import type { HideMode } from "./rules";

export interface QuietExplorerSettings {
	hiding: boolean;
	hideImages: boolean;
	hideAudio: boolean;
	hideVideo: boolean;
	hidePdfs: boolean;
	mode: HideMode;
	prefixes: string;
	/** Paths hidden by hand from the right-click menu. */
	hiddenPaths: string[];
	hideEmptiedFolders: boolean;
	tidyRows: boolean;
	folderCounts: boolean;
	dimEmptyNotes: boolean;
	softImages: boolean;
}

export const DEFAULT_SETTINGS: QuietExplorerSettings = {
	hiding: true,
	hideImages: true,
	hideAudio: true,
	hideVideo: true,
	hidePdfs: false,
	mode: "used",
	prefixes: "Pasted image, Recording",
	hiddenPaths: [],
	hideEmptiedFolders: true,
	tidyRows: true,
	folderCounts: true,
	dimEmptyNotes: true,
	softImages: true,
};

type Key = keyof QuietExplorerSettings;

export class QuietExplorerSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: QuietExplorerPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem<Key>[] {
		const toggle = (key: Key, name: string, desc: string): SettingDefinitionControl<Key> => ({
			name,
			desc,
			control: { type: "toggle", key },
		});
		return [
			toggle("hiding", "Hide files in the file explorer", "Files stay where they are and keep working in your notes, search and links."),
			{
				type: "group",
				heading: "Attachments",
				items: [
					toggle("hideImages", "Images", "Hide images."),
					toggle("hideAudio", "Audio", "Hide sound files and recordings."),
					toggle("hideVideo", "Video", "Hide video files."),
					toggle("hidePdfs", "PDFs", "Hide PDF documents."),
					{
						name: "Which ones to hide",
						desc: "Applies to the types switched on above. Attachments that no note uses stay visible unless they were pasted or you choose all.",
						control: {
							type: "dropdown",
							key: "mode",
							options: { pasted: "Pasted", used: "Pasted or used in notes", all: "All" },
						},
					},
					{
						name: "Names of pasted files",
						desc: "An attachment counts as pasted when its name starts with one of these. Separate them with commas.",
						control: { type: "text", key: "prefixes", placeholder: DEFAULT_SETTINGS.prefixes },
					},
					toggle("hideEmptiedFolders", "Hide folders with only hidden files", "Folders that are completely empty stay visible."),
					{
						name: "Unused images",
						desc: "Look through the images that no note uses and move the ones you choose to the trash.",
						action: () => this.plugin.openCleanup(),
					},
				],
			},
			{
				type: "list",
				heading: "Hidden by you",
				emptyState: "Right-click a file or folder in the file explorer to hide it.",
				items: this.plugin.settings.hiddenPaths.map((path) => ({ name: path, searchable: false })),
				onDelete: (index) => void this.plugin.setHidden([this.plugin.settings.hiddenPaths[index]], false),
			},
			{
				type: "group",
				heading: "Appearance",
				items: [
					toggle("tidyRows", "Tidier rows", "Rounded rows, stronger folder names and quieter file type labels."),
					toggle("folderCounts", "Folder counts", "Show how many visible files each folder holds."),
					toggle("dimEmptyNotes", "Fade empty notes", "Notes with nothing in them are shown in a lighter color."),
					toggle("softImages", "Rounded images in notes", "Round the corners of images inside your notes."),
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return this.plugin.settings[key as Key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		await this.plugin.updateSettings({ [key]: value });
	}
}
