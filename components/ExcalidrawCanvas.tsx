"use client";

/**
 * Thin wrapper around Excalidraw. Loaded only via next/dynamic (ssr: false)
 * from DrawingBoard, so the ~1MB editor and its CSS never ship with the
 * topic page itself.
 */
import { useEffect, useRef } from "react";
import { Excalidraw, exportToBlob, getSceneVersion } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawImperativeAPI, BinaryFiles, AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { DrawingScene } from "@/lib/drawing";

/** What DrawingBoard needs from the editor, without importing Excalidraw itself. */
export interface CanvasHandle {
  getScene: () => DrawingScene;
  exportPng: () => Promise<Blob>;
}

interface ExcalidrawCanvasProps {
  initialScene: DrawingScene | null;
  theme: "light" | "dark";
  onSceneChange: (scene: DrawingScene) => void;
  onReady: (handle: CanvasHandle) => void;
}

function toScene(
  elements: readonly ExcalidrawElement[],
  appState: Pick<AppState, "viewBackgroundColor">,
  files: BinaryFiles,
): DrawingScene {
  const live = elements.filter((el) => !el.isDeleted);
  // Only keep image files still referenced by a live element.
  const used = new Set(live.map((el) => ("fileId" in el ? el.fileId : null)).filter(Boolean) as string[]);
  const keptFiles: DrawingScene["files"] = {};
  for (const id of used) {
    if (files[id]) keptFiles[id] = { ...files[id] } as unknown as DrawingScene["files"][string];
  }
  return {
    // Plain copies so the scene is safe to structured-clone into IndexedDB.
    elements: live.map((el) => ({ ...el })) as unknown as DrawingScene["elements"],
    appState: { viewBackgroundColor: appState.viewBackgroundColor },
    files: keptFiles,
  };
}

export default function ExcalidrawCanvas({ initialScene, theme, onSceneChange, onReady }: ExcalidrawCanvasProps) {
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  // Fingerprint of the last scene we reported; onChange also fires for pure
  // UI changes (selection, scrolling), which we don't want to autosave.
  const lastKeyRef = useRef<string | null>(null);

  // The split panel is resizable; tell Excalidraw to re-measure its offsets
  // or pointer coordinates drift after a resize.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => apiRef.current?.refresh());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleApi = (api: ExcalidrawImperativeAPI) => {
    apiRef.current = api;
    onReady({
      getScene: () => toScene(api.getSceneElements(), api.getAppState(), api.getFiles()),
      exportPng: () =>
        exportToBlob({
          elements: api.getSceneElements(),
          appState: { ...api.getAppState(), exportBackground: true },
          files: api.getFiles(),
          mimeType: "image/png",
          maxWidthOrHeight: 1000,
          exportPadding: 24,
        }),
    });
  };

  const handleChange = (elements: readonly ExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
    const key = `${getSceneVersion(elements)}|${appState.viewBackgroundColor}|${Object.keys(files).length}`;
    if (lastKeyRef.current === null) {
      // First call is Excalidraw loading the initial data, not a user edit.
      lastKeyRef.current = key;
      return;
    }
    if (key === lastKeyRef.current) return;
    lastKeyRef.current = key;
    onSceneChange(toScene(elements, appState, files));
  };

  return (
    <div ref={containerRef} className="absolute inset-0">
      <Excalidraw
        initialData={{
          elements: (initialScene?.elements ?? []) as unknown as ExcalidrawElement[],
          appState: { viewBackgroundColor: initialScene?.appState.viewBackgroundColor ?? "#ffffff" },
          files: (initialScene?.files ?? {}) as unknown as BinaryFiles,
          scrollToContent: true,
        }}
        theme={theme}
        excalidrawAPI={handleApi}
        onChange={handleChange}
        // Published drawings are untrusted; never render embedded web pages.
        validateEmbeddable={false}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: null,
            export: false,
          },
        }}
      />
    </div>
  );
}
