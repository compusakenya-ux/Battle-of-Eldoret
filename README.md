# Battle of Eldoret — No Turning Back

A stylized 3D PC-installable **1900 African Savannah War Game** built with **Three.js**, **Vite**, and **Electron**, inspired by *Shaka Zulu* and the **Battle of Kanairo** universe.

Lead **Zambawi** and his small **Zulu-style Impi warband** across the Western River into the bustling **1900 Kingdom of Eldoret** — filled with round mud-and-wattle thatched huts, timber animal barns, living Ankole cattle kraals, ancient highland forests, and two crossing rivers — to break **King Kaunda's** iron grip and drive him and his royal army out of the Kingdom **across the Eastern River Bank**.

---

## Highlights

- **4–8 Minute Shaka Zulu War Campaign (4 Acts + 5 Voice-Acted Cinematics)**:
  1. **Act I — The Western Crossing**: Cross the lashed-timber log bridge and Western River ford with your Impi warband to break King Kaunda's river scouts.
  2. **Act II — Homesteads & Cattle Kraals**: Push at fiery dusk through bustling 1900 round thatched huts, raised granaries, timber animal barns, and Ankole cattle bomas.
  3. **Act III — The Royal Kraal**: Storm the torchlit wooden palisades and maroon-gold royal war banners to engage King Kaunda and his Royal Guard Captains.
  4. **Act IV — Across The Eastern River**: Shatter King Kaunda's final stand on the Eastern River Bank and watch him and his beaten army flee across the rushing waters into exile as his golden crown drops onto the bank at sunrise.
- **Faithful Main Characters & Armies**:
  - **Zambawi**: Lean sculpted 3D warrior (leopard-print kufi, "LM" chest & back markings, leopard wrap skirt, quiver, dynamic recurve bow with 2-bone archery IK, close-quarters *iklwa* stabbing spear, and Kudu War Horn).
  - **King Kaunda**: Towering 3.15 m tyrant monarch (jeweled gold fleur-de-lis crown, tawny lion-fur collar, leopard-trimmed maroon velvet robe, stacked gold chains, diamond rings, and carved golden scepter).
  - **Two Distinct African Armies**: Zambawi's Impi (spotted black-and-white Nguni cowhide *isihlangu* shields, leopard wraps, feather crests) vs King Kaunda's Royal Army (maroon capes, gold-crested oxhide shields, spears, bows, and Captains).
- **Authentic Audio, Zulu War Chants & Cinema Voiceovers (100% Bundled Offline)**:
  - **24 Cinema-Mastered Voiceover Lines**: Warm velvety **Morgan Freeman-style Narrator**, booming thunderous **James Earl Jones-style King Kaunda**, and heroic Kenyan commander **Zambawi**.
  - **9 Original Shaka Zulu War-Drum & Chant Music Cues**: *Isigubhu* bass war drums, *ngoma*/*djembe* polyrhythms, cowhide shield stomps, kudu horns, highland *kalimba*, and **real 5-voice harmonized isiZulu warrior choirs** (*"Siyaya! Asibuyeli emuva! Bayete! Usuthu!"*).
  - **42 Custom SFX**: Bow draw/release, *iklwa* spear slash, cowhide shield clashes, river water loops & splashes, savannah wind/birds, crackling hearths, Ankole cattle lowing, and war horns.

---

## Controls

| Action | Keyboard & Mouse |
|---|---|
| Move Zambawi | `W` `A` `S` `D` or Arrow Keys |
| Aim / Look | Mouse (click canvas for pointer lock) |
| Draw & Loose Recurve Bow | Hold `LMB` to draw (Power Shot at full draw), release to fire |
| Eagle-Eye Aim Zoom | Hold `RMB` |
| **Iklwa Spear** Close-Quarters Strike | `E` or `F` |
| **Kudu War Horn** (Cycle Zulu Impi Tactic) | `Q` (`CHARGE CENTER` / `BULL'S HORNS FLANK` / `SHIELD WALL`) |
| Jump | `Space` |
| Dodge Roll (i-frames) | `Shift` |
| Skip Cinematic | `Space` or `Esc` |
| Fullscreen (PC Desktop App) | `F11` or `Alt+Enter` |
| Pause | `Esc` |

---

## Quick Start & Building the Windows PC Installer

Prerequisites: **Node.js 20+**

```bash
npm install
npm run dev           # Run in browser at http://localhost:5174
npm run build         # Production web bundle -> dist/
npm run electron:dev  # Build and launch Electron desktop app
npm run dist:win      # Build Windows x64 PC Installer -> release/Battle-of-Eldoret-Setup-1.0.0.exe
```

See **[INSTALL.md](INSTALL.md)** for full Windows PC installation steps.

### Debug & Testing Parameters
- `?act=1|2|3|4|victory` — Jump directly to any Act or the Eastern River Victory cinematic
- `?skipintro=1` — Skip the opening voiceover flyover
- `?autoplay=1` — Run the automated QA combat bot
- `?fps=1` — Show live FPS, act, and Impi vs Kaunda counts
