import { LEVEL_QUERY_PARAMETER, withLevel } from "../unity/system/sceneload.ts";
import { underConstructionUrl } from "./underConstruction.ts";

/**
 * The one place scenes are listed. Home opens the first one; `GameManager.RequestScene(sceneUrlOf(entry))` opens another.
 *
 * A scene URL is a Unity WebGL build's `index.html` plus its start scene: `<base>?scene=<SceneName>`.
 * - With no settings, the list is the Under Construction starter scene, a Unity build in `public/samples/under-construction/`
 *   (`underConstruction.ts` says where it loads from).
 * - `VITE_SCENE_BASE_URL` points at a served WebGL build, for example `http://localhost:8975/index.html`.
 * - `VITE_SCENE_LIST` names its scenes: `Name|SceneName,Name|SceneName`. Only scenes in the build's scene list load.
 *   Left unset with a real build, the list is the UnityToolkit test project's three scenes ({@link TEST_PROJECT_SCENES}):
 *   build it with `UnityToolkit/Tools/build-webgl.sh`, serve it with `node UnityToolkit/Tools/serve-export.mjs`, and set
 *   `VITE_SCENE_BASE_URL` to {@link TEST_PROJECT_BASE_URL}.
 */

/** One scene. */
export interface SceneEntry {
    /** The scene's display name, for example `"Scene 2"`. */
    name: string;
    /** The scene's name in the build's scene list, for example `"Scene02"`. */
    scene: string;
}

/** The query parameter that names the start scene in a scene URL. */
export const SCENE_QUERY_PARAMETER: string = LEVEL_QUERY_PARAMETER;

/** The starter build's page, in the starter scene's folder. */
const STARTER_BUILD_PAGE: string = "index.html";

/** The starter build's scene list. */
const STARTER_SCENES: SceneEntry[] = [{ name: "Under Construction", scene: "UnderConstruction" }];

/** Where `UnityToolkit/Tools/serve-export.mjs` serves the UnityToolkit test project's WebGL build. */
export const TEST_PROJECT_BASE_URL: string = "http://localhost:8960/index.html";

/** The UnityToolkit test project's build scene list, used when `VITE_SCENE_LIST` is unset with a real build. */
export const TEST_PROJECT_SCENES: SceneEntry[] = [
    { name: "Scene 1", scene: "Scene01" },
    { name: "Scene 2", scene: "Scene02" },
    { name: "Scene 3", scene: "Scene03" },
];

/** Separates entries in `VITE_SCENE_LIST`. */
const SCENE_LIST_ENTRY_SEPARATOR: string = ",";

/** Separates a name from its scene in a `VITE_SCENE_LIST` entry. */
const SCENE_LIST_FIELD_SEPARATOR: string = "|";

/**
 * Reads `VITE_SCENE_LIST` (`Name|SceneName,Name|SceneName`).
 * @param sceneList The variable's value.
 * @returns The entries; malformed ones are skipped.
 */
function parseSceneList(sceneList: string): SceneEntry[] {
    const entries: SceneEntry[] = [];
    for (const item of sceneList.split(SCENE_LIST_ENTRY_SEPARATOR)) {
        const [name, scene] = item.split(SCENE_LIST_FIELD_SEPARATOR).map((field: string) => field.trim());
        if (name == null || name === "" || scene == null || scene === "") continue;
        entries.push({ name, scene });
    }
    return entries;
}

/** Your build's page from `VITE_SCENE_BASE_URL`, or "" while the starter scene stands in. */
const configuredBaseUrl: string = (import.meta.env.VITE_SCENE_BASE_URL ?? "").trim();

/** True while no build is configured, so the starter scene is the one that plays. */
const USES_STARTER_SCENE: boolean = configuredBaseUrl === "";

/** The configured `VITE_SCENE_LIST`, or "" when unset. */
const configuredSceneList: string = (import.meta.env.VITE_SCENE_LIST ?? "").trim();

/**
 * Chooses the listed scenes: the starter scene, the configured list, or the test project's when a build has no list.
 * @returns The scene entries.
 */
function resolveScenes(): SceneEntry[] {
    if (USES_STARTER_SCENE) return STARTER_SCENES;
    if (configuredSceneList === "") return TEST_PROJECT_SCENES;
    return parseSceneList(configuredSceneList);
}

/** The listed scenes. */
export const SCENES: SceneEntry[] = resolveScenes();

/**
 * The build page every listed scene starts from, absolute.
 * @returns The configured `VITE_SCENE_BASE_URL`, or the starter build's page.
 */
export function sceneBaseUrl(): string {
    return USES_STARTER_SCENE ? underConstructionUrl(STARTER_BUILD_PAGE) : configuredBaseUrl;
}

/**
 * The scene URL of a listed scene: the build page with the scene parameter.
 * @param entry The scene entry.
 * @returns The absolute scene URL, for example `http://localhost:8975/index.html?scene=Scene02`.
 */
export function sceneUrlOf(entry: SceneEntry): string {
    return withLevel(sceneBaseUrl(), entry.scene, window.location.href, SCENE_QUERY_PARAMETER);
}
