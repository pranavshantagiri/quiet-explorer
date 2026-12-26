# Quiet Explorer

Paste an image into a note and Obsidian adds another `Pasted image 20261204193403.png` to your file list. Quiet Explorer keeps those out of sight and tidies up what is left.

![The file explorer before and after](docs/before-after.png)

**Hiding never moves, renames or deletes anything.** Hidden files keep working in your notes, links and search. Turn the plugin off and the file explorer is exactly as it was.

## What it does

- **Hides attachments** that were pasted or that a note or canvas uses: images, audio, video and, if you switch it on, PDFs.
- **Hides anything you choose.** Right-click a file or folder and pick *Hide from file list*.
- **Hides folders** that hold nothing but hidden files, such as an attachments folder.
- **Shows it all again in one click** with the eye button above the file list. Items you hid yourself appear faded, so you can right-click to stop hiding them.
- **Finds unused images** and lets you move the ones you pick to the trash.
- **Looks tidier:** clearer folder names, quieter file type labels, folder counts, faded empty notes, and rounded images in your notes.

Each part has its own switch in the settings, and colors come from your theme.

## Clean up unused images

Run the command *Clean up unused images*. You see every image that no note or canvas uses, choose the ones you no longer need, and confirm.

![Choosing unused images to move to the trash](docs/cleanup.png)

- Images go to your system trash, or to the vault's `.trash` folder if there is none. They are never deleted for good.
- An image also counts as used when a text file in the vault mentions its name, for example a cover image in a property.
- Images inside code projects (folders with a `package.json`, `Cargo.toml` and so on) are not listed, because notes say nothing about whether the code needs them.

## Good to know

- An attachment counts as pasted when its name starts with `Pasted image` or `Recording`. If your Obsidian uses another language, or you want to include screenshots, add the names in the settings.
- Obsidian has no official way to filter the file explorer, so a future Obsidian update could stop the hiding from working. If that happens the full list simply shows again.
- Requires Obsidian 1.13 or later. The plugin makes no network requests.

## Install

In Obsidian, go to **Settings → Community plugins → Browse** and search for Quiet Explorer.

By hand: copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/quiet-explorer/`, then turn on Quiet Explorer under Settings → Community plugins.

## Develop

`npm install`, then `npm run dev` to build on every change or `npm run check` to lint, test and build.

## License

[MIT](LICENSE)
