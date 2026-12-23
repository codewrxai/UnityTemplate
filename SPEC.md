# Project Spec

> **This is the source of truth for the project.** It defines the durable,
> cross-feature architecture, systems, conventions, and decisions. Feature specs
> in `_specs/` are derived **from** and constrained **by** this document.
>
> **Read this before speccing, planning, or executing any feature.** If a request
> conflicts with this spec, flag it before proceeding. When a landed feature
> changes anything below, update this file to match what was built.

---

## Architecture & Module Layout  _(current-state — replace/merge)_
_Top-level structure, entry points, how the app is built and run. How modules are
organized and depend on each other._

- **What this is:** the Unity WebGL game platform of the multi-platform starters (codewrx). The game is a Unity WebGL
  (WASM) player build that runs in an iframe on `/play`; Home, the splash, the overlay and menus are React. Unity here is
  a game platform of its own (a player build) — not the asset editor of the BabylonJS game platform. The page bundles no
  3D engine (`vite-engine-chunk-guard.ts` fails a build that does).
- Built as UnrealTemplate's sibling: the same files with Unity names. `src/main.tsx` → `src/app.tsx` (router; Home
  eager, `/play` lazy). `src/routing/router.tsx` renders `UnitySceneViewer` with `key={generation}` and registers the
  remount hook; `src/routing/adapter.tsx` bridges React Router into the navigation context
  (`src/unity/system/platform.tsx`).
- `src/unity/system/viewer.tsx` (`BaseUnityViewer`) owns the iframe; its attributes come from
  `src/unity/system/frame.ts`: `src` is the scene URL unchanged, `allow="fullscreen; gamepad; autoplay;
  cross-origin-isolated"`. `src/unity/system/unity.tsx` (`UnitySceneViewer`) keeps `BabylonSceneViewer`'s props and
  navigation-state contract, creates the bus and the scene changer, and composes `SplashScreen`, the frame and
  `CustomOverlay`. `src/unity/globals.ts` is the engine-free `GameManager`; `src/unity/mount.tsx` an SSR-safe mount.
- `src/messaging/protocol.ts` is byte-identical in ThreeTemplate, UnrealTemplate and UnityTemplate;
  `src/messaging/FrameMessageBus.ts` and `dev/mock-game/` are identical in UnrealTemplate and UnityTemplate.
- `src/config/scenes.ts` lists scenes as `{ name, scene }`. `vite-mock-game.ts` serves the mock game at `/mock-game/`.
- `src/config/codewrx.ts` holds the codewrx badge settings (`SHOW_CODEWRX_BADGES`, `REMIX_REPOSITORY_URL`); `src/chrome/codewrx-badge.tsx` (with the pure `codewrx-badge-link.ts` and `codewrx-badge.css`) is rendered by `src/app.tsx` after the routes and shows at the bottom center of every page but `/play`: a slim two-part label, 20 px tall with a 44 px tap area; the "codewrx" part has the platform's color (`PLATFORM_COLOR` in `src/chrome/loading.tsx`). The four badge files are identical in all four starters.

## Game Systems  _(current-state — replace/merge)_
_Each system, its responsibility, and its boundaries (what it owns vs. what it
delegates). One subsection per system._

### Bridge (FrameMessageBus)

- **Owns:** the host side of the message contract. Envelope `{ source: "eventbus", message, data?, binary?, requestId?,
  replyTo? }`; API `OnMessage` / `PostMessage` / `RemoveHandler` / `ResetHandlers` / `Request` / `Dispose`.
- **Rules:** posts go only to the frame's window with the game's origin (from the scene URL), never `*`; inbound
  messages are accepted only from that window at that origin. Posts wait until `bridge:ready`, answered with
  `bridge:hello` `{ protocol: 1, gameMode, auxiliaryData }`; then the queue flushes in order. Binary is transferred. A
  frame that loads and stays silent for 4 s is reported once (D15): the splash lifts, one console warning, the bus stays
  disconnected; a late `bridge:ready` still connects.
- **Boundaries:** the game side is the `com.codewrx.webmessagebus` package and its `CodewrxBridge` WebGL template (or
  the mock game). Per-frame HUD values never cross the bridge; the in-game HUD is the player's own uGUI / UI Toolkit.
- **Multiplayer:** multiplayer is the engine's own networking (Unity's); there is no `server/` folder or game
  server script, and player services (sign-in, saves, leaderboards, the shop, the room hand-over) reach the game
  through the Discord Game Client over the bridge.

### Scenes (D16)

- A scene URL is a build's `index.html?scene=<SceneName>`. `src/unity/system/sceneload.ts` (`SceneChanger`): a scene of
  the same build with the bridge connected → `bridge:open-level` `{ level: <SceneName> }`, wait for
  `bridge:level-changed` (frame kept); a different build or no bridge → remount with a new generation. Only scenes in the
  build's scene list load. A game asks with `SceneLoad` `{ sceneUrl }` or `{ level }`; chrome code uses
  `GameManager.RequestScene(url)`.
- `src/config/scenes.ts`: with no settings, the starter scene; `VITE_SCENE_BASE_URL` (a build's
  `index.html`) and `VITE_SCENE_LIST` (`Name|SceneName,...`) for a real build.

### Chrome

- Splash: follows `OnLoadProgress` (`progress` 0-100, `message`) from the bus, fades out on `OnLoadComplete` or the D15
  rule; spinner and fade are CSS. Overlay: Pause (posts `game:pause`) and Ping (`demo:ping` request, state
  set on the reply). No frame loop.

## Conventions  _(current-state — replace/merge)_
_Naming, file/folder organization, script-component patterns, state management,
styling, error handling, testing patterns actually used in this repo._

- Prefer ESM imports. `src/messaging/`, `sceneload.ts` and `frame.ts` use erasable TypeScript only and import siblings
  with the `.ts` extension, so Node runs the feature tests on them.
- `protocol.ts` changes in all three multi-platform templates at once; `FrameMessageBus.ts` and the mock game in
  UnrealTemplate and UnityTemplate at once.
- React keeps only discrete state; menus and splash run no frame loop.
- The dev server and preview send COOP `same-origin` and COEP `credentialless`.
- Every build output path is lowercase (`vite-lowercase-output.ts`).
- The codewrx badge lives in `app.tsx`, never in Home: keep it when Home is redesigned, remove it only with `SHOW_CODEWRX_BADGES = false`, and keep the line `export const REMIX_REPOSITORY_URL: string = "…";` in that exact form, because Share writes it before it builds.

## Decisions  _(append-only log)_
_Architectural decisions and their rationale — the "why", so future features don't
relitigate settled choices. Append new entries; supersede rather than delete._

- **Unity WebGL game platform (2026-12-09):** UnrealTemplate's sibling — the same iframe viewer, `FrameMessageBus`,
  scene list and mock game with Unity names — made from AppTemplate with `src/babylon/` replaced by `src/unity/`, the
  content installer removed and no engine package. One message contract on every game platform (D3, D4); a build
  without the bridge still plays (D15); scene changes of the same build stay in the frame (D16).
- **Hosted HMR (2026-12-09):** the `wss`/443 HMR client setting applies only on a hosted preview (`REPL_ID`, or
  `VITE_HOSTED_PREVIEW=on`).
- **Platform networking (2026-12-20, owner):** the dead `build:server` / `game-server` scripts and the unused
  `@codewrx/discord-game-server` were removed; multiplayer is the engine's own (plan `starter-game-server-setup`
  D5). The toolkit's game server and its Fusion-style networked sample belong to the BabylonJS, three.js and
  Phaser starters.

- **Under Construction Home and shared loading screens (2026-12-22):** the six codewrx starters share one landing page and
  one set of loading screens; only the logo and the starter scene differ.
  - Home (`src/pages/Home.tsx`, `Home.css`) is the same page in all six: the centered platform logo with the
    **PLAY** button (`.splash-play`) under it, which opens the starter scene. Its tile has the platform's
    color (`PLATFORM_COLOR` in `src/chrome/loading.tsx`) and takes the splash orange (`--splash-accent`) under the
    pointer. BabylonJS and Generic, whose own color is that orange, take purple and navy blue. Its click handler is
    the recipe for starting a game (`navigate('/play', …)`), written for this platform. Nothing else is on the page. A game
    replaces it.
  - `src/chrome/splash.css` is byte-identical in all six and styles both the preloader and the splash. Both draw
    `src/assets/platform-logo.svg` with the `.splash-logo-image` rule (180 × 208 artwork, 150 px wide, centered), so the logo does not
    move when the splash takes over. Change the logo's size or place only in that rule.
  - `index.html` links `splash.css` and marks the /play page (`play-route`), so the page has the splash background before
    React draws. The background color is the one part of that look that differs per platform: `--splash-background` in
    `src/chrome/splash-colors.css`, chosen to suit the logo. `splash.css` imports it and the viewer's CSS uses it.
  - The overlay is below the splash (z-index 1002 and 9999). `src/chrome/overlay.css` is byte-identical in
    all six. Top right: `PLATFORM_NAME` (`src/chrome/loading.tsx`), 5 px from both edges; a game puts its own title there.
    Top left: **Pause / Resume** (posts `game:pause` `{ paused }`) and **Ping** (`demo:ping`), with the answer below.
  - The starter scene behaves the same on every platform: the camera and lights are still, about 60 dust motes drift slowly
    up through the sunlight, `game:pause` freezes them, and `demo:ping` is answered, also while paused.
    The dust is a particle system in the Unity scene, and `game:pause` sets `Time.timeScale` (project `UnderConstructionWeb`, `Assets/Editor/SunlitDust.cs` and `Assets/Scripts/StarterSceneBridge.cs`).
  - The starter scene is `public/samples/under-construction/`: a Unity web player (WebGPU, with WebGL 2 as the fallback).
    `src/config/underConstruction.ts` (the same file in all six) builds its URLs. `VITE_UNDER_CONSTRUCTION_URL`, the address of
    a copy of that folder, replaces the local folder. README.md lists the headers such a host must send.
  - The logo is our own drawing of an open cube with notched corners in the starters' hexagon, after Unity's cube. It is not
    Unity's logo.

## Dependencies  _(current-state — replace/merge)_
_Runtime and build dependencies with versions, and why each is here. Nothing new
lands without an entry._

- **React 19, React DOM, React Router 7** — the app and its routes.
- **Vite 8, TypeScript 6, ESLint 10, esbuild** — build, type-check, lint, minify. No engine package: the engine runs in
  the WebGL build.

---

## How to update this spec

This file is an initial **seed scaffold**. Sections carry a mode tag in their
heading — follow it exactly when writing back:

- **`(current-state — replace/merge)`** — Architecture, Game Systems, Conventions,
  Dependencies. These describe *what is true now*. On the first real content,
  **remove the seed placeholder** and write the actual content. On later features,
  **merge/replace** so the section keeps matching the shipped code — never leave
  stale text, never let it contradict reality.
- **`(append-only log)`** — Decisions. **Append** a new entry (newest last);
  preserve history. To reverse a past decision, add a new entry that supersedes it
  — do not delete the old one.

Add a new Game System as its own subsection under Game Systems. Record every new
dependency (with version + why) under Dependencies as part of the task that
introduces it.

## How this spec stays true (the spec-driven loop)

- **bt-spec (read down):** reads this file, aligns the feature to it, flags
  conflicts, and records a `spec_impact` classification in the feature spec.
- **bt-plan (read down):** treats this file as a required analysis input; the plan
  must conform. For spec-impacting features it appends an explicit
  **`Update SPEC.md`** task so the write-back is tracked.
- **bt-execute (write up):** reads this file before each task, flags any divergence
  from reality, and runs the `Update SPEC.md` task through the same verifier gate
  as every other task — this file is never allowed to silently drift.
