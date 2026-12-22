import { type App, PluginSettingTab, type SettingDefinitionControl, type SettingDefinitionItem } from "obsidian";
import type QuietExplorerPlugin from "./main";
import type { HideMode } from "./rules";

export interface QuietExplorerSettings {
	hiding: boolean;
	mode: HideMode;
	prefixes: string;
	hideEmptiedFolders: boolean;
	tidyRows: boolean;
	folderCounts: boolean;
	dimEmptyNotes: boolean;
	softImages: boolean;
}

export const DEFAULT_SETTINGS: QuietExplorerSettings = {
	hiding: true,
	mode: "used",
	prefixes: "Pasted image",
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
			toggle("hiding", "Hide images in the file explorer", "Files stay where they are and keep working in your notes, search and links."),
			{
				name: "Images to hide",
				desc: "Other images stay visible, so you can spot ones that no note uses.",
				control: {
					type: "dropdown",
					key: "mode",
					options: {
						pasted: "Pasted images",
						used: "Pasted images and images used in notes",
						all: "All images",
					},
				},
			},
			{
				name: "Names of pasted images",
				desc: "An image counts as pasted when its name starts with one of these. Separate them with commas.",
				control: { type: "text", key: "prefixes", placeholder: DEFAULT_SETTINGS.prefixes },
			},
			toggle("hideEmptiedFolders", "Hide folders with only hidden images", "Folders that are completely empty stay visible."),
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
