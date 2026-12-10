/**
 * The game frame's attributes, kept in plain TypeScript so the feature tests check them in Node.
 */

/**
 * What the game frame may use. `cross-origin-isolated` lets a build that needs `SharedArrayBuffer` (a multithreaded
 * WebGL build) stay isolated inside this page; the page itself is isolated (COOP / COEP in `vite.config.ts`), and the
 * build's server must send `Cross-Origin-Resource-Policy: cross-origin` so this page may frame it.
 */
export const GAME_FRAME_ALLOW: string = "fullscreen; gamepad; autoplay; cross-origin-isolated";

/** The attributes the viewer gives the game frame. */
export interface GameFrameAttributes {
    /** The frame's `src`: the scene URL exactly as given. */
    src: string;
    /** The frame's `allow` list. */
    allow: string;
}

/**
 * The attributes of the frame that runs a Unity WebGL build. The scene URL is passed through unchanged: its query (the start
 * level or scene) belongs to the game page.
 * @param sceneUrl The scene URL.
 * @returns The frame's `src` and `allow`.
 */
export function gameFrameAttributes(sceneUrl: string): GameFrameAttributes {
    return { src: sceneUrl, allow: GAME_FRAME_ALLOW };
}
