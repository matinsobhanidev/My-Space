# My Space

**A desktop file explorer that turns your files and folders into an interactive universe of planets and galaxies.**

My Space reimagines file browsing as a space-themed visual experience. Folders appear as planets, while storage drives are represented by spiral galaxies. Explore your files through an animated canvas while keeping familiar file-management tools close at hand.

> **Version:** 8.4.1  
> **Platform:** Windows  
> **Built with:** JavaScript, Node.js, HTML/CSS and Electron

---

## Features

- **Planet-based folder browsing** — files and folders are represented by individually styled planets.
- **Procedural planet visuals** — file types have distinct planetary appearances, textures and colours.
- **Spiral-galaxy drive view** — storage drives appear as galaxies, with visual indicators for used and available capacity.
- **Familiar navigation** — browse drives and folders using the navigation tree and address bar.
- **Quick access pins** — pin frequently used folders for easier access.
- **Sorting controls** — sort items by name, date modified, date created, size or type, with ascending/descending order and a folders-first option.
- **Type filters** — filter visible items by categories such as folders, images, videos, music, documents, code, archives and applications.
- **File operations** — create folders, copy, move, rename, recycle, compress and extract supported items.
- **Media artwork support** — read embedded cover art from supported audio files, including MP3, FLAC and M4A.
- **Animated visual effects** — explore a space-inspired interface with generated textures, stars and visual effects.
- **Desktop experience** — run My Space in its own Electron window or use the provided Windows helper scripts.

## Screenshots

### Drive and galaxy view

![My Space showing storage drives as spiral galaxies](screenshots/drive-galaxies.jpg)

### File and folder view

![My Space displaying files as themed planets](screenshots/file-explorer.jpg)

---

## Download and install (regular users)

You do **not** need Node.js, npm, or a development environment to use the released app.

1. Open the project's **[GitHub Releases](https://github.com/matinsobhanidev/My-Space/releases)** page.
2. Download the Windows `.zip` file attached to the latest release.
3. Extract the **entire ZIP archive** to a folder on your PC.
4. Open the extracted folder and run `My Space.exe`.

Keep the extracted application files together. Do not move `My Space.exe` out of its folder, and do not try to run it from inside the ZIP preview.

## Run and build from source (developers)

If you want to inspect, modify, or build My Space yourself, use the source code in this repository.

### Requirements

- Windows 10 or later
- [Node.js](https://nodejs.org/) 22.12.0 or later
- npm (included with Node.js)

### Start the local version

1. Clone or download this repository.
2. Open a terminal in the project folder.
3. Install the project dependencies:

   ```bash
   npm install
   ```

4. Start the local server:

   ```bash
   npm start
   ```

### Run as an Electron desktop app

After installing dependencies, run:

```bash
npm run desktop
```

### Build your own portable Windows app

Run:

```bat
build-exe.bat
```

The script installs the project dependencies and creates a portable application folder under `dist`. The resulting folder contains `My Space.exe` and the files it needs. Distribute or move the **whole folder**, not the EXE by itself.

Other included Windows helper scripts:

- `setup-desktop.bat` — installs dependencies and starts the desktop app.
- `run-desktop.bat` — launches the desktop app after setup.
- `create-shortcut.bat` — creates Desktop and Start Menu shortcuts.

For more details, see [DESKTOP.md](DESKTOP.md).

## Project structure

```text
My-Space/
├── build/             # Application icons and build assets
├── screenshots/       # README screenshots
├── index.html         # Main application interface
├── renderer.js        # Canvas rendering and UI logic
├── server.js          # Local file and system API
├── main.js            # Electron entry point
├── api-web.js         # Browser-side API integration
├── galaxy.js          # Galaxy generation
├── planetgen.js       # Planet generation
├── textures.js        # Procedural textures
├── noise.js           # Noise utilities
├── explosionFx.js     # Visual effects
├── jobs.js            # Background generation jobs
├── util.js            # Shared utilities
├── i18n.js            # Interface text utilities
├── DESKTOP.md         # Desktop setup and build guide
└── CHANGELOG_EN.md    # Version history
```

## Data and privacy

My Space runs a local server bound to `127.0.0.1`; it is not intended to expose the file-management API to other devices on a network. API requests use a random per-run token and same-origin checks.

Quick access pins are stored locally in `pins.json` when running in the project folder. In desktop mode, pins are stored in the user's application data directory so they can persist across updates.

My Space needs access to the files and folders you choose to browse. Review the source code and only run builds you trust.

## Changelog

See [CHANGELOG_EN.md](CHANGELOG_EN.md) for the version history.

## Contributing

Issues and suggestions are welcome through the repository's [Issues](https://github.com/matinsobhanidev/My-Space/issues) page.

## License

My Space is distributed under the [MIT License](LICENSE).

---

**Created by [Matin Sobhani](https://github.com/matinsobhanidev).**
