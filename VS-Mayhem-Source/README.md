# VS. Mayhem — Hypocritical

A four-lane rooftop battle set to the supplied Methods of Mayhem recording. Mayhem has 14 frontman drawings and 12 giant drawings. The show uses eight comic inserts, a six-view crown tumble and a change of stage at 2:30.

## Play with the original Boyfriend and Girlfriend

Use **VS-Mayhem.zip** with Friday Night Funkin’ desktop 0.8.6 (V-Slice) and Polymod scripts enabled.

1. Extract the VS-Mayhem folder into the game’s mods folder. Check for `mods/VS-Mayhem/_polymod_meta.json`. Avoid an extra enclosing folder.
2. Launch the game and enable VS. Mayhem if needed.
3. Choose **Hypocritical** as Boyfriend in Freeplay or **VS. MAYHEM** in Story Mode.

The song selects the installed game’s `bf` and `gf` characters, including their stock animations. The mod ships Mayhem, the rooftop, the cutscenes, the charts and the supplied song. If another mod replaces the stock cast, that change can affect this song as well.

Let the gold crowns pass. In the second form, Mayhem drains your health down to a sliver. Clean hits bring it back. The hardest chart ends the run on a single crown hit. The song has explicit lyrics, sudden cuts, camera shake, flashes and horror imagery.

| Native chart | Browser chart | Playable notes | Holds | Gold crowns |
| --- | --- | ---: | ---: | ---: |
| Easy | Normal | 391 | 63 | 3 |
| Normal | Hard | 628 | 56 | 5 |
| Hard | Fuck You | 840 | 38 | 10 |

The native version uses the game's controls, scoring, pause menu and retry flow. The browser edition has its own input timing, results and cutscene viewer. Their notes, song clock and major shot changes match.

## Browser edition

Open **VS-Mayhem.html** in a recent desktop browser. It includes the recording, Mayhem art and fonts for offline play. If local HTML is blocked, serve its folder with `python3 -m http.server 8080 --bind 127.0.0.1` and open `http://127.0.0.1:8080/VS-Mayhem.html`.

- **Load BF + GF** accepts the local `shared/images/characters` folder, the matching files or a local assets ZIP. A full ZIP is read selectively. The app stores just the matching files in browser storage when available. **Clear** removes the selection. With no local actor files, the camera follows Mayhem.
- Boyfriend uses `BOYFRIEND.png` with `BOYFRIEND.xml`. Girlfriend uses `gf/Animation.json`, `gf/spritemap1.json` and `gf/spritemap1.png`. Older `GF_assets.png` and `GF_assets.xml` pairs work too. The optional `icon-bf.png` adds the player portrait to the health bar.
- **Play** starts the song. Use A, S, W, D for left, down, up, right. Hold long notes to the end. Use Space or Esc to pause and R to restart. On a touchscreen, tap the four quarters of the playfield.
- **Options** offers arrow keys, DFJK, custom keys, downscroll, timing compensation, volume, reduced effects and no-fail practice. Pause in practice to jump to the transformation.
- **Cutscenes** replays the opening, transformation, finale, crown hit, health loss or full set. Space pauses and Esc returns to the gallery. **Mayhem-Cutscenes.mp4** is a separate 33-second edit centered on Mayhem.
- **Credits → Export art + charts** builds an offline editor kit with the source MP3. Local BF and GF files stay out of the export.

## Build from source

Use Node.js 20.19+ or a current LTS release, npm, and FFmpeg with libvorbis, libx264 and AAC for the native and video exports. No API key is needed.

| Command | Result |
| --- | --- |
| `npm ci` | Install the locked dependencies |
| `npm run dev` | Start the browser project for development |
| `npm run build` then `npm start` | Build and run the production site |
| `npm run offline` | Write dist/VS-Mayhem.html |
| `npm run sheets` | Write dist/VS-Mayhem.zip and dist/Mayhem-Sparrow.zip |
| `npm run cinema` | Render dist/Mayhem-Cutscenes.mp4 from the stage renderer |

The optional **Mayhem-Sparrow.zip** is an editor kit. It includes PNG/XML atlases, icons, stage art, timing cues, Kade 1.5.4-format charts and two example HaxeFlixel classes. A Kade port requires engine integration for the crown note and stage events. The playable desktop package targets V-Slice.

### Editing

- `public/cels/` holds the raster artwork. `lib/cels.ts` contains the source rectangles, pivots, microphone sockets and exposure lists. `lib/atlas.ts` packs the same drawings for the game and editor.
- `lib/sequence.ts` defines the shared cut times in milliseconds. `lib/art/stage.ts` directs the camera and character poses for the browser game and video.
- `native/scripts/` contains the HScript templates. The exporter inserts the shared times and difficulty-specific crown warnings. Copy the **built** folder from `dist/native/VS-Mayhem/` when testing changes in the game.
- `lib/charts.ts` uses the checked-in analysis of the supplied master. To recompute the analysis use `python3 tools/analyze.py` with NumPy and FFmpeg. A different recording also needs new cue times and chart review.

### Tests

Run `npm test`, `npm run typecheck` and `npm run lint`. After the exports, `npm run check:archives` verifies both ZIPs, atlas bounds, stage and animation references, note parity and audio duration using Python 3 and ffprobe.

Browser tests need Chromium. Set `CHROMIUM` to its executable if it differs from `/usr/bin/chromium`. Use `npm run check:browser` for menus, retries, local imports and export. The importer tests use colored tiles in synthetic animation files. `npm run check:full` and `npm run check:hardest` send timed key events through the real-time player. `npm run check:film` runs the entire replay.

For the headless script tests, use Haxe 4.3.6 with the FunkinCrew/polymod source at revision `acfdc2e26722f20339a2bc0cc8cd7dd5fe0c6b5e`. From the project root run

```sh
haxe -cp /path/to/polymod -cp tools/polymod -D hscriptPos --run Runtime dist/native/VS-Mayhem/scripts/*/*.hxc
```

This runs the exported scripts in Polymod with test objects in place of the engine. Final in-game checks should cover both menu entries, camera placement, the original cast, the transformation, a crown loss and retry.

## Credits

Hypocritical by Methods of Mayhem is the supplied full mix. The web build uses that MP3 and the native export converts it to Ogg Vorbis. Friday Night Funkin’ and its built-in cast belong to The Funkin’ Crew. The original project supplied the rooftop backgrounds, crown emblem, Mayhem references and initial timing rules. The revised Mayhem cels, logo and cutscene illustrations use generated raster artwork with individually registered poses and authored timing. The fonts are Anton, Barlow Condensed and JetBrains Mono. Keep the relevant permissions in mind before sharing the recording or other assets.
