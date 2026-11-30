# Changelog

## v8.4.1 security and GitHub preparation

- Hardened the Electron window with explicit `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true` and `webSecurity: true` settings.
- Restricted in-app navigation and child windows to the exact local application origin. External links are limited to HTTP(S) and open in the system browser.
- Added a Content Security Policy and browser security response headers to the local app.
- Added API checks for the expected loopback Host and same-origin requests.
- Updated Electron to 45.5.0, a currently supported stable release at the time of this patch.
- Added GitHub project metadata, README screenshots and repository ignore rules.

## v8.4 sort order in the top bar

- New **Sort** button in the top bar (next to Cluster). Choose Name, Date modified, Date created, Size or Type, plus Ascending / Descending and a "Folders first" switch. Planets glide to their new places. The choice is remembered between sessions.
- The folder listing from the server now includes modified / created dates.
- Untested on a real PC (syntax check and a sorting-logic test only).

## v8.3 type filter by click, no "Open with Code"

- The custom right-click menu no longer shows **Open with Code** (it appeared on every item). The real Windows menu (Show more options / Shift+F10) is untouched.
- The type chips in the status bar (Folder, Image, Video, Music, Document, Code, Archive, Application, Other) now work on **click** as well as hover: the clicked type stays lit and every other planet stays dimmed. Click the same chip again or press Esc to clear. Hovering another chip still previews it temporarily.
- Untested on a real PC (no Windows/browser here); only a syntax check was run.

## Rename

- The app is now called **My Space** (window title, shortcuts, `My Space.vbs`, built `My Space.exe`). New planet icon in `build/icon.ico` / `build/icon.png`. Pins from the old `%APPDATA%\planet-explorer` folder are copied once on first start.

## v8.1 desktop options

- **Desktop shortcut without Electron**: `create-shortcut.bat` makes a Desktop and Start-menu icon (galaxy icon). `My Space.vbs` starts the server hidden (no console) and opens the app window; the server now exits by itself a few seconds after the last window closes (heartbeat from each window, `--autoexit`).
- **Electron desktop shell**: `main.js` runs the same server in-process and shows it in its own window (`setup-desktop.bat` / `run-desktop.bat`). `build-exe.bat` packages a portable Windows folder with `My Space.exe`. Electron is downloaded through a mirror because the GitHub download stalls on some networks.
- server.js: `PE_DATA_DIR` (pins are stored in the user profile in desktop mode), `PE_PORT` (0 = any free port), `PE_DESKTOP`, `PE_NO_OPEN`, `/api/ping` and `/api/bye`. Everything else is unchanged from v8.0.7.
- Validation: server tests for desktop mode, ephemeral port, data directory, token rejection and auto-exit. The Electron shell, the packager and the shortcut scripts could not be run in this environment (no Windows, no Electron download), so they are untested on a real PC.

## v8.0.7 page arrows

- Folders with more than one page now show big glowing arrow buttons at the left and right edge of the scene (with the target page number, e.g. 2/5). Clicking one makes the next page glide in from that side. PageUp/PageDown and the Left/Right arrow keys also change page. Room is reserved at the sides so planets never sit under the arrows. The small pager in the status bar stays.

## v8.0.6 performance and effects that no longer fade

- **Fixed: "Show more options" with several files selected** failed with `SHParseDisplayName failed: 0x80070057`. Windows PowerShell 5.1 does not unroll the JSON array from ConvertFrom-Json, so the paths were joined into one string. Paths are now passed one per line. Also: if the shell refuses the items (e.g. different folders), it retries via the desktop folder with absolute item ids, and any remaining failure now shows the real reason in the toast instead of a generic message. Not testable on Linux, please verify on Windows.
- Zoomed-out view: ring bands are baked into per-planet sprites (they were 26 strokes per folder per frame), body sprites are no longer re-rendered every frame while the wheel zooms, and moons/pulse rings are skipped for tiny planets. In a 50-folder test the settled zoomed-out frame went from ~16 ms (v8.0.1) to ~4.7 ms.
- Fixed a brief black flash every few seconds: an automatic quality change (or window resize) cleared the canvas at the end of a frame, so one blank frame was shown. The canvas resize now happens right before drawing.
- Planet lighting no longer follows the mouse (fixed light from the upper left). Hovering a planet now enlarges it a little more (18%) and makes its glow stronger.
- **Fixed: mouse trail / aurora particles disappearing after a few seconds.** The adaptive-quality governor lowered the quality whenever a 2 s window averaged over 26 ms (easily triggered while textures and galaxies were still generating), but only raised it again if frames averaged under 15 ms, which a 60 Hz screen (16.7 ms) can never reach, so effects stayed off forever. The governor now uses the median frame time, ignores windows while generation jobs run / the tab is hidden / a frame stalled, has hysteresis and back-off, and recovers to full quality about 10 s after the load ends. Lower levels now show lighter versions of the trail instead of switching it off. Reduced-motion still disables it.
- **Faster planets (about 33% less frame time at equal quality in a software-rendered test).** The textured sphere (slices, clouds, thumbnail, frost) is cached in a small sprite and refreshed a few times per second (every frame only for the hovered planet); the moving light that follows the mouse is a single drawImage of a shared gradient sprite, so the lighting is identical but cheap. Planets drawn very large (zoomed in) still use the live path.
- Rim atmosphere, moons, particle glows, mouse glow, folder background, labels (outlined text) and selection icicles are all pre-rendered sprites; ring colours are cached; star twinkle no longer builds a string per star; hover card no longer forces layout every frame; `shadowBlur` (very slow on weak machines) was replaced by cheap wide strokes on drive arcs.
- Changing quality or DPR no longer rebuilds the deep-space backdrop.
- **Fixed: Ctrl+A on a folder with more than 24 items ran at ~3 fps** (the ice-shell cache held 24 entries, so shells were regenerated every frame). Now 8 shared variants; stays at 60 fps.
- Idle saver: with no input for 2.5 s and no effects running, the scene renders at 30 fps (identical to the eye), and returns to full rate on any input.
- Shift+Q cycles Auto / Low / Medium / High (remembered). `__pe.ql` in the dev console shows the current level.
- Validation: headless Chromium (software raster) runs with mouse motion on a 54-item folder, the galaxy page, select-all, zoom, quality cycling and a 5x CPU-throttle stress test (drops, keeps effects, recovers). No page errors. Real GPU machines were not available.

## v8.0 galaxies and natural planets

- The This PC page now shows every drive as a procedurally generated spiral galaxy (old yellow bulge, broad clumpy blue arms along logarithmic spirals, dust lanes, pink star-forming knots, thousands of individual stars, optional bar). Each drive keeps its own galaxy (seeded by its name and colour), tilted and slowly rotating, with sparkling foreground stars. Galaxies are cached, so returning to This PC is instant.
- Disk usage is read naturally: galaxy size follows used space, the dashed ellipse around it is the full capacity, and a bright arc on that ellipse shows how much is used. Nearly full drives (>90%) look older and redder and get a pulsing red halo and arc.
- Deep-space backdrop on the This PC page only: nebula clouds, distant galaxies and extra faint stars with gentle mouse parallax. Folder views keep the neutral Explorer-style dark background.
- Planets are now natural-looking worlds generated from 3D noise on a sphere (no seams, no pole pinching): Jupiter-like banded gas giants with storms, Neptune-like ice giants with cirrus, ocean/jungle/desert worlds with continents, polar caps and a real cloud layer, volcanic worlds with lava cracks that glow on the night side, cratered moons, and icy worlds with fractures. The kind is chosen from the file type and its colour (for example PDF = red desert, DOCX = ocean world, XLSX = jungle world, TXT = moon). ZIP and RAR keep their icon-inspired looks.
- Lighting is more physical: Lambert-like falloff with a soft terminator and limb darkening, tinted atmosphere with a bright crescent on the lit side, city lights/lava as emissive layers, softer outer glow, small lit rocky moons instead of glowing dots, and finer Saturn-like rings with a Cassini-style gap.
- Generation runs in small slices between frames (jobs.js) with a flat placeholder color until a texture is ready, so navigation never freezes.
- Navigation tree: drives use a tiny spiral-galaxy icon.
- Validation: JavaScript syntax, a headless run of the whole renderer with stubbed DOM/canvas for both the This PC page and a folder page (no runtime errors), and PNG renders of the generators that were inspected. No real browser run was possible here, so please check the look and speed on your machine.

## v7.5 simultaneous deletion visuals

- Confirmed deletes now hide the exact target planets and labels in the same rendered moment the explosion begins; captured viewport coordinates are used for the burst.
- Pending deletes are tracked by exact path and transaction with captured planet references, so duplicate selections collapse, unrelated same-basename items are untouched, and API failures immediately restore the scene while keeping the error toast. Cancellation still has no visual or hidden-state side effect.
- Multi-select remains supported; deleting a folder hides only its selected folder planet, while the filesystem operation retains its existing descendant behavior. Successful deletion keeps the target hidden through any in-flight navigation/refresh, then refreshes and releases pending state.
- Validation: JavaScript syntax, deletion-flow static/order checks, and ZIP integrity/source-byte checks. No browser/Electron visual run was performed.

## v7.3 responsive deletion bursts

- Made successful-delete explosions immediate and shorter (1.05 seconds; reduced-motion remains a softer 1.2-second variant), while increasing shard travel speed and retaining the bright core, shockwave, rays, shards, and dust.
- Reduced per-burst particle/ray counts at each quality tier and capped concurrent bursts at eight; lowered expensive canvas shadow blur. Existing adaptive quality and reduced-motion variants remain active, and failed/cancelled deletes still cannot trigger effects.
- Explosion lifetimes now use elapsed frame time even when the general simulation caps a long frame step, so a busy/throttled tab does not artificially slow effect expiry. Motion integration remains bounded.
- Validation: syntax, deterministic mocked-canvas lifecycle/opacity checks, HTTP smoke test, and ZIP integrity/source-byte checks. No browser performance measurement or visual benchmark was performed.

- Improved spacing between the desktop planets/drives for a clearer layout.
- Implemented Select/Clear controls, a selection count, and an icy visual effect for selected items.
- Native EXE/LNK icon behavior requires testing on Windows.
- Full multi-file Windows operation parity and aurora behavior have not been runtime-verified.
- No browser performance benchmarks were run.


## v3 finalization

- Kept grid as the default layout; the Cluster toolbar button is the explicit toggle, and navigating into folders does not enable clustered layout.
- Added a compact responsive creator credit with accessible Instagram, Telegram, GitHub, and Bale links. The credit wrapper is pointer-transparent; only the links accept pointer input, leaving the rest of the canvas unobstructed.
- Added a deterministic cached frost-shell overlay for selected planets; selected planets no longer rotate or animate their moons. Pointer exit/re-entry and drag tracking were tightened.
- Runtime limits: no browser/Electron visual or performance run was performed. Native Windows EXE/LNK behavior and full multi-file Windows parity remain unverified; frost appearance and frame rate may vary by browser, device, and rendering load.


## v4 rendering repair

- Fixed a rotating spherical-texture seam: a vertical slice crossing the 1024px texture canvas edge was passed to `drawImage` as one out-of-bounds source rectangle, which browsers clip and leave transparent (then dark under sphere shading). The slice is now split at the wrap edge while preserving its destination coverage and existing texture scale.
- Orbital ring drawing, selection frost, icon overlays, and texture generation were not changed.
- Verified JavaScript syntax and source-slice wrap coverage with a focused regression check. Browser/Electron visual verification was not performed.


## v5 sidebar visibility fix

- The navigation sidebar now starts closed (`body.nosb`). The navbar sidebar button is the explicit visibility control and synchronizes `aria-expanded`; navigation/rendering may reveal tree branches without changing panel visibility.
- Validation performed: `node --check` passed for all six JavaScript files (checked as temporary `.mjs` files). A Node DOM stub executed the actual `toggleSidebar` function and verified closed → open → closed, synchronized `aria-expanded`, and the expected layout-fit calls. Static inspection confirmed `render` and `revealCurrent` contain no sidebar-visibility mutation.
- No browser/Electron visual test or full folder/drive navigation runtime test was performed.

## v6 targeted fixes

- `revealCurrent` now keeps the current item highlighted/scrollable without opening the root or ancestor folders; only the explicit tree chevron toggles expansion. The body no longer starts with the `nosb` class.
- The ice-shell overlay opacity follows the interpolated selection frost amount, so frost onset and thaw are progressive rather than immediate.
- Inspected the frame loop: it schedules `requestAnimationFrame(frame)` on every frame; no concrete RAF/effect defect was found, so no speculative animation-loop changes were made. No browser/Electron runtime or visual test was available/performed.
- Validation: `node --check` run for all JavaScript source files; ZIP integrity and archived renderer verification performed.

## v7 ice visibility and deletion effects

- Increased the cached selection ice shell’s blue/cyan wash opacity and contrast, added denser frost crystals, and made the branching fractures more numerous, wider, and bright white with a cyan glow.
- Increased the selected-shell overlay opacity and extended/increased the number of cached, deterministic rim icicles so the frozen silhouette reads clearly at normal planet sizes.
- Retained the existing progressive selection/thaw behavior. Successful deletion captures on-screen planet positions before refresh and then triggers screen-space shard/ring bursts in the existing animation loop; failed deletions do not trigger bursts.
- Validation: syntax-checked all JavaScript files as temporary `.mjs` files and verified the packaged ZIP integrity and exact `renderer.js` match. No browser/Electron visual run was performed.

## v7.1 startup repair

- Restored the missing `explosionFx.js` ES module imported by the renderer and added its explicit JavaScript static route. The module generates bounded screen-space shard bursts and advances/removes them through the renderer's existing animation loop.
- The existing delete handler was checked: the confirmation must resolve to `del`, and the API response must be successful before the burst is invoked; cancellation and failed operations return without an effect. Existing selection ice, textures, aurora, native icons, cluster behavior, creator credit, and English LTR markup were left unchanged.
- Validation performed: JavaScript syntax checks and direct module lifecycle checks with a stub; a local Node HTTP smoke test returned 200 for `/`, `/renderer.js`, and `/explosionFx.js`, with the module served as JavaScript. No browser was available for visual testing, and Windows/native shell behavior was not tested in this environment.

## v7.2 planetary disintegration effects

- Expanded the deletion burst into a planetary breakup effect with visible shards, dust, a glowing core, light rays, and a shockwave. Effect density varies across all three quality levels; a reduced-motion variant uses a smaller, gentler burst.
- Validation performed: `node --check` passed for all seven project JavaScript files (ES modules checked via temporary `.mjs` copies); imported `explosionFx.js` and exercised normal/reduced-motion creation, drawing, and advancement using a mocked canvas context; a local Node HTTP smoke test returned 200 for `/`, `/renderer.js`, and `/explosionFx.js`, with JavaScript content types for the modules. The server process was terminated after the test.
- No live browser or Windows visual verification was performed.


## v7.4 immediate, lighter deletion bursts

- After the existing confirmation is accepted, capture up to eight target screen positions and start the explosion before issuing the delete API request. Yield across two animation frames so the effect can paint first. Cancellation has no effect; API failures retain existing UI state and show the existing error toast, while the already-started burst remains visible. Removed the former success-only duplicate trigger.
- Capped each effect at eight bursts, retained shards/core/rays/dust, and shortened lifetime to under one second. Cache warm/ice offscreen core sprites once and reuse them instead of allocating radial gradients every frame; removed per-particle/shard shadow blur.
- Validation: `node --check` passed for all seven JavaScript source files (checked as temporary `.mjs` files); a Node runtime test verified the eight-burst cap, cached warm/ice gradients (two total), core sprite drawing, and expiry after one second. Static ordering check verified confirmation → burst → two-frame paint yield → API request and no duplicate success burst. HTTP smoke verification is pending.
