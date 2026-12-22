# Quiet Explorer

Paste an image into a note and Obsidian adds another `Pasted image 20261204193403.png` to your file list. Quiet Explorer keeps those out of sight and tidies up what is left.

![The file explorer before and after](docs/before-after.png)

**Nothing is moved, renamed or deleted.** Images keep working in your notes, links and search. Turn the plugin off and the file explorer is exactly as it was.

## What it does

- **Hides images** that were pasted or that a note or canvas uses. You can narrow this to pasted images or widen it to all images.
- **Hides folders** that hold nothing but hidden images, such as an attachments folder.
- **Shows them again in one click** with the image button above the file list, or the command *Show or hide images*.
- **Tidier rows**, with stronger folder names and quieter file type labels.
- **Folder counts** beside each folder.
- **Faded empty notes**, so forgotten "Untitled" files stand out.
- **Rounded images** inside your notes.

Each part has its own switch in the settings, and colors come from your theme.

## Good to know

- An image counts as pasted when its name starts with `Pasted image`. If your Obsidian uses another language, or you want to include screenshots, add the names in the settings.
- Other images that no note uses stay visible, so you can find and clean them up.
- Obsidian has no official way to filter the file explorer, so a future Obsidian update could stop the hiding from working. If that happens the full list simply shows again.
- Requires Obsidian 1.13 or later. The plugin makes no network requests.

## Install by hand

Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/quiet-explorer/`, then turn on Quiet Explorer under Settings → Community plugins.

## Develop

`npm install`, then `npm run dev` to build on every change or `npm run check` to lint, test and build.

## License

[MIT](LICENSE)
