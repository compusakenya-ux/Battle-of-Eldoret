# Installing Battle of Eldoret — No Turning Back (Windows PC)

## Option 1: Windows PC Installer (Recommended)

1. Build the Windows x64 NSIS installer locally (or download from GitHub Releases):
   ```bash
   npm install
   npm run dist:win
   ```
2. Run `release\Battle-of-Eldoret-Setup-1.0.0.exe`.
3. Choose your install directory; the installer creates both a **Desktop Shortcut** and a **Start Menu** entry for **Battle of Eldoret** with its custom app icon.
4. Launch **Battle of Eldoret** completely offline — all 3D assets, textures, local fonts, 24 voiceover lines, 9 Zulu war-drum music cues, and 42 SFX are bundled inside the desktop package.
5. Press `F11` or `Alt+Enter` anytime to toggle fullscreen.

## Option 2: Run Directly via Electron

```bash
npm install
npm run electron:dev
```

## Option 3: Play in a Modern Browser

```bash
npm install
npm run build
npm run preview
```
Open `http://localhost:4174` in Chrome, Edge, or Firefox.
