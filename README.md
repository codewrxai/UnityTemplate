# Unity WebGL Starter

The Unity WebGL game platform of the codewrx multi-platform starters. Your game is a **Unity WebGL (WASM) player build**
that runs in an iframe on `/play`; Home, the splash, the overlay and the menus are React. The React code talks to the
game through one message bus with the same API on every game platform (BabylonJS, three.js, Unreal Engine WASM,
Unity WebGL).

Unity plays two roles in the multi-platform starters, kept apart: on the BabylonJS game platform it is the asset editor
(glTF export, never a player build); here it is the game platform itself (a WebGL player build).

## Run it

```bash
npm install
npm run dev            # http://localhost:5173 — PLAY opens the starter scene
npm run build          # type-check and build into dist/
npm run lint
```

A **mock game** (`dev/mock-game/`, served at `/mock-game/`) is there for testing: a plain page that plays the game side of
the bridge with no engine.
`/play?scene=/mock-game/index.html?scene=Courtyard` opens it, and adding `%26nobridge=1` plays it as a build without the bridge.

## The starter scene

Home's **PLAY** button opens the starter scene in `public/samples/under-construction/`: a Unity web player (WebGPU, with WebGL 2 as the fallback).

To load it from somewhere else, such as an S3 bucket, copy that folder there and set its address in `.env` (see
`.env.example`), then restart the dev server or build again:

```bash
VITE_UNDER_CONSTRUCTION_URL=https://your-bucket.example.com/under-construction/
```

The scene runs in a frame, so the host must send `Cross-Origin-Resource-Policy: cross-origin` on every file and
`Cross-Origin-Embedder-Policy: credentialless` on `index.html`; without them the browser blocks it. An S3 bucket cannot send
these two headers by itself: put CloudFront in front of it with a response headers policy that adds them.

The player talks to this app only from its own address and the addresses in its bridge settings (`AllowedOrigins`). From this
app's folder that always matches. On another host, add your site's address to the Unity project's list and build again;
otherwise the scene still shows, but after a long wait, and the overlay's buttons do nothing.

To start your own game instead, change the `navigate('/play', …)` call in `src/pages/Home.tsx`.

## Play a Unity WebGL build

1. Add the `com.codewrx.webmessagebus` package to the Unity project (in `Packages/manifest.json`:
   `"com.codewrx.webmessagebus": "https://github.com/codewrxai/UnityToolkit.git?path=Packages/com.codewrx.webmessagebus"`; source at https://github.com/codewrxai/UnityToolkit), install its `CodewrxBridge` WebGL template (menu
   command) and choose it in Player Settings, so the build's page reports loading to this app and connects the bridge.
   Put every scene you want to open in the build's scene list.
2. Build the WebGL player (`unity build "$PROJ" --profile WebGL --output-path <dir>`), then serve the output folder with
   the headers below (any static server that can set headers; see the table).
3. Point the template at it and list its scenes (or use a `.env.<mode>` file and `npx vite --mode <mode>`):

   ```bash
   VITE_SCENE_BASE_URL=http://localhost:8975/index.html \
   VITE_SCENE_LIST="Scene 1|Scene01,Scene 2|Scene02,Scene 3|Scene03" \
   npm run dev
   ```

### What the hosts must send

| Where | Header or attribute |
|---|---|
| This app (`vite.config.ts`, dev and preview; your host in production) | `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless` (or `require-corp`) |
| The frame (`src/unity/system/frame.ts`) | `allow="fullscreen; gamepad; autoplay; cross-origin-isolated"` |
| The build's host, every file | `Cross-Origin-Resource-Policy: cross-origin` — this page is cross-origin isolated, so it may frame the build, and the build may load its files, only when they allow it. Without it the browser blocks the frame with no message |
| `.wasm` | `Content-Type: application/wasm` (streaming compile) |
| `.js` (`*.loader.js`, `*.framework.js`) | `Content-Type: application/javascript` |
| Brotli build (`*.br`) | `Content-Encoding: br` and the type of the file without `.br` (for example `*.wasm.br` → `application/wasm`). Browsers accept `br` only over HTTPS or `localhost` |
| Gzip build (`*.gz`) | `Content-Encoding: gzip` and the type of the file without `.gz` |
| A multithreaded build | the build's own `index.html` also needs COOP `same-origin` and COEP `require-corp` (`SharedArrayBuffer`) |
| The build on another origin than the page | `Access-Control-Allow-Origin` for the page's origin (or `*`) |

A host that cannot set `Content-Encoding` can use a build made with **Decompression Fallback** (Player Settings >
Publishing Settings): the loader then decompresses in JavaScript, more slowly. Never let the host compress the already
compressed files again.

## Scenes

`src/config/scenes.ts` is the one place scenes are listed, as `{ name, scene }`. A scene URL is the build's `index.html`
plus its start scene, `…/index.html?scene=<SceneName>`; Home opens the first one. To offer the
others, call `GameManager.RequestScene(sceneUrlOf(entry))` from a menu of your own.

Changing scene (`src/unity/system/sceneload.ts`):

- **Same build, bridge connected:** the frame stays; the host posts `bridge:open-level` `{ level: "<SceneName>" }`, the
  package loads it with `SceneManager.LoadSceneAsync`, and the splash shows until the game posts `bridge:level-changed`.
- **Different build, or no bridge:** the frame is created again with the new URL.

From the game, post `SceneLoad` with `{ level }` or `{ sceneUrl }`; from React code, call `GameManager.RequestScene(url)`.

## The message bus

`GameManager.EventBus` (`src/unity/globals.ts`) is a `FrameMessageBus` (`src/messaging/FrameMessageBus.ts`) while a game
is mounted. The contract is `src/messaging/protocol.ts`, identical in every multi-platform template.

```ts
GameManager.EventBus.OnMessage("game:score", (data) => setScore(data as number));
GameManager.EventBus.PostMessage("game:pause", { paused: true });
const reply = await GameManager.EventBus.Request("demo:ping");
```

- Posts go only to the frame's window, with the game's origin as the target — never `*` — and only messages from that
  window at that origin are accepted.
- Posts made before the game says `bridge:ready` wait and are sent in order after the host answers `bridge:hello`
  (`{ protocol, gameMode, auxiliaryData }`).
- Binary travels as a transferred `ArrayBuffer`.
- A build without the bridge still plays: when the frame has loaded and the game stays silent for 4 seconds, the React
  splash lifts (the build's own loading bar then shows), the bus stays disconnected and one console warning says so.
- Per-frame HUD values never cross the bridge: the in-game HUD is the player's own uGUI / UI Toolkit; React draws menus
  and overlays.

The overlay (`src/chrome/overlay.tsx`): **Pause** posts `game:pause` `{ paused }` (subscribe to it in
your game, for example to set `Time.timeScale`; the starter scene does); **Ping** sends the `demo:ping` request and shows the answer. A
menu of your own should post `bridge:pointer-lock` `{ wanted: false }` while it is open, so the game releases the mouse, and
`{ wanted: true }` when it closes.

## Multiplayer

Multiplayer in this template is Unity's own networking (Netcode for GameObjects, Unity Gaming Services, or any library
the Unity project builds in). This template has no `server/` folder and no `npm run game-server`: the toolkit's
networked game server, with its Fusion-style `NetworkRunner` sample, belongs to the BabylonJS (AppTemplate), three.js
(ThreeTemplate) and Phaser (PhaserTemplate) starters. Player services — sign-in, saves, leaderboards, the shop and the
room hand-over — still come from the Discord Game Client (`src/config/gameClient.ts`), which the game reaches through
the bridge. A project made from this template before 2026-12-20 may still list `build:server` and `game-server` scripts
and `@codewrx/discord-game-server`: delete them; never recreate a `server/` folder.

## Layout

| Path | What it is |
|---|---|
| `src/unity/system/viewer.tsx`, `frame.ts` | `BaseUnityViewer`: the iframe, its attributes and focus |
| `src/unity/system/unity.tsx` | `UnitySceneViewer`: bus, scene changer, splash, frame, overlay |
| `src/unity/system/sceneload.ts` | Scene change rules (D16) |
| `src/unity/system/platform.tsx` | Router-agnostic navigation context |
| `src/unity/globals.ts` | Engine-free `GameManager` |
| `src/unity/mount.tsx` | SSR-safe mount for other hosts |
| `src/messaging/` | The bridge contract and the frame bus |
| `src/config/scenes.ts`, `underConstruction.ts` | The scene list, and where the starter scene loads from |
| `public/samples/under-construction/` | The starter scene |
| `src/chrome/` | Splash, preloader, overlay |
| `dev/mock-game/`, `vite-mock-game.ts` | The mock game and its dev server plugin |

`vite.config.ts` notes: the relative `base` lets a build boot under any serving prefix; the hosted-preview HMR setting
(`wss` on 443) applies only when `REPL_ID` is set or `VITE_HOSTED_PREVIEW=on`.
