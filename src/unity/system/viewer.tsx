"use client";

import { useEffect, type RefObject } from "react";
import { gameFrameAttributes, type GameFrameAttributes } from "./frame.ts";

/** Props of {@link BaseUnityViewer}. */
export type BaseUnityViewerProps = {
  /** The scene URL: a Unity WebGL build's `index.html`, optionally with `?scene=<SceneName>`. Passed through unchanged. */
  sceneUrl: string;
  /** Receives the iframe element, for the message bus. */
  frameRef: RefObject<HTMLIFrameElement | null>;
  /** True once the splash has lifted: the frame then takes keyboard focus. */
  isFocused: boolean;
  /** Called when the frame's document has loaded. */
  onFrameLoad: () => void;
  /** The frame's accessible title. */
  title?: string;
  /** CSS class of the frame. */
  className?: string;
};

/** The accessible title of the frame when none is given. */
const DEFAULT_FRAME_TITLE: string = "Game";

/**
 * Gives keyboard focus to the frame and, when the browser allows it, to the game window inside it.
 * @param frame The game frame.
 */
function focusGameFrame(frame: HTMLIFrameElement): void {
  frame.focus({ preventScroll: true });
  try {
    frame.contentWindow?.focus();
  } catch {
    // A cross-origin window may refuse focus(); focusing the iframe element already routes keys into it.
  }
}

/**
 * Owns the iframe that runs a Unity WebGL build: the scene URL as its `src`, the `allow` list the build needs,
 * focus once the splash lifts. Unmounting removes the frame, which ends the game; the message bus is disposed by
 * `UnitySceneViewer`, which owns it.
 */
function BaseUnityViewer({ sceneUrl, frameRef, isFocused, onFrameLoad, title, className }: BaseUnityViewerProps) {
  useEffect(() => {
    const frame: HTMLIFrameElement | null = frameRef.current;
    if (!isFocused || frame == null) return;
    focusGameFrame(frame);
  }, [isFocused, frameRef]);

  const frameAttributes: GameFrameAttributes = gameFrameAttributes(sceneUrl);
  return (
    <iframe
      ref={frameRef}
      src={frameAttributes.src}
      title={title ?? DEFAULT_FRAME_TITLE}
      allow={frameAttributes.allow}
      tabIndex={0}
      className={className ?? "game-frame"}
      onLoad={onFrameLoad}
    />
  );
}

export default BaseUnityViewer;
