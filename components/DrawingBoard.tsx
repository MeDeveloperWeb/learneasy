"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSplitScreen, type DrawingTarget } from "./SplitScreenProvider";
import { useUser } from "./UserProvider";
import { useTheme } from "./ThemeProvider";
import { UsernameModal } from "./UsernameModal";
import { Modal } from "./Modal";
import type { CanvasHandle } from "./ExcalidrawCanvas";
import { boardKey, editKey, loadLocalScene, saveLocalScene, clearLocalScene } from "@/lib/drawingStore";
import { sceneByteSize, MAX_DRAWING_BYTES, type DrawingScene } from "@/lib/drawing";

const ExcalidrawCanvas = dynamic(() => import("./ExcalidrawCanvas"), {
  ssr: false,
  loading: () => <BoardSpinner label="Loading board…" />,
});

const AUTOSAVE_DELAY_MS = 800;

interface DrawingMeta {
  name: string;
  userId: string | null;
  username: string | null;
}

interface LoadedBoard {
  initialScene: DrawingScene | null;
  serverScene: DrawingScene | null; // published version (resource mode only)
  meta: DrawingMeta | null;
}

type Notice = { kind: "error" | "ok"; text: string } | null;

function BoardSpinner({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-gray-500">
      <div className="w-8 h-8 border-2 border-purple-200 border-t-purple-500 rounded-full animate-spin" />
      {label}
    </div>
  );
}

/**
 * Excalidraw board in the split panel.
 *
 * - Personal board (mode 'board'): private, autosaved per topic in this browser.
 * - Published drawing (mode 'resource'): anyone can edit; edits autosave
 *   privately under edit:<id>. The owner can push them to everyone ("Update").
 * - "Save to page" publishes the current sketch as a new DRAWING resource and
 *   switches the panel to it, clearing the private copy it came from.
 */
export function DrawingBoard({
  target,
  onClose,
  isMobile = false,
}: {
  target: DrawingTarget;
  onClose: () => void;
  isMobile?: boolean;
}) {
  const router = useRouter();
  const { openDrawingInSplitScreen } = useSplitScreen();
  const { userId, username, setUsername } = useUser();
  const { theme } = useTheme();

  const resourceId = target.mode === "resource" ? target.resourceId : null;
  const localKey = resourceId ? editKey(resourceId) : boardKey(target.topicId);

  const [loaded, setLoaded] = useState<LoadedBoard | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canvasKey, setCanvasKey] = useState(0);
  const [hasLocalCopy, setHasLocalCopy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [nameDialog, setNameDialog] = useState<string | null>(null);
  const [showUsernameModal, setShowUsernameModal] = useState(false);

  const handleRef = useRef<CanvasHandle | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingScene = useRef<DrawingScene | null>(null);
  const afterUsername = useRef<((name: string) => void) | null>(null);

  const isOwner = !!(resourceId && loaded?.meta?.userId && loaded.meta.userId === userId);

  // ---- Load: local copy first, published version as fallback ---------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = await loadLocalScene(localKey);
      if (!resourceId) {
        if (!cancelled) setLoaded({ initialScene: local, serverScene: null, meta: null });
        return;
      }
      try {
        const res = await fetch(`/api/resources/${resourceId}`);
        if (!res.ok) {
          throw new Error(res.status === 404 ? "This drawing no longer exists." : "Could not load the drawing.");
        }
        const data = await res.json();
        if (cancelled) return;
        setLoaded({
          initialScene: local ?? data.drawingData,
          serverScene: data.drawingData,
          meta: { name: data.name, userId: data.userId, username: data.username },
        });
        setHasLocalCopy(!!local);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Could not load the drawing.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [localKey, resourceId]);

  // ---- Autosave (debounced) -------------------------------------------------
  const flushSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const scene = pendingScene.current;
    pendingScene.current = null;
    if (!scene) return;
    if (!resourceId && scene.elements.length === 0) {
      void clearLocalScene(localKey);
    } else {
      void saveLocalScene(localKey, scene);
    }
  }, [localKey, resourceId]);

  const cancelPendingSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    pendingScene.current = null;
  };

  const handleSceneChange = (scene: DrawingScene) => {
    pendingScene.current = scene;
    if (resourceId) setHasLocalCopy(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, AUTOSAVE_DELAY_MS);
  };

  // Never lose the last strokes: flush on unmount (panel closed / switched)
  // and when the tab is hidden or closed.
  useEffect(() => {
    const onHide = () => flushSave();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      flushSave();
    };
  }, [flushSave]);

  // ---- Publishing ------------------------------------------------------------
  const withUsername = (action: (name: string) => void) => {
    if (username) {
      action(username);
    } else {
      afterUsername.current = action;
      setShowUsernameModal(true);
    }
  };

  /** Snapshot the board, validate it, and upload a PNG thumbnail. */
  const prepare = async (): Promise<{ scene: DrawingScene; imageUrl: string } | null> => {
    const handle = handleRef.current;
    if (!handle) return null;
    const scene = handle.getScene();
    if (scene.elements.length === 0) {
      setNotice({ kind: "error", text: "Draw something first." });
      return null;
    }
    const size = sceneByteSize(scene);
    if (size > MAX_DRAWING_BYTES) {
      setNotice({
        kind: "error",
        text: `Drawing is too large (${(size / 1048576).toFixed(1)} MB, max 3 MB). Remove or shrink some images.`,
      });
      return null;
    }
    const blob = await handle.exportPng();
    const form = new FormData();
    form.append("file", new File([blob], "drawing.png", { type: "image/png" }));
    const upload = await fetch("/api/upload", { method: "POST", body: form });
    if (!upload.ok) throw new Error("Could not upload the preview image.");
    const { fileUrl } = await upload.json();
    return { scene, imageUrl: fileUrl };
  };

  const publishNew = async (name: string, author: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const prepared = await prepare();
      if (!prepared) return;
      const res = await fetch("/api/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contentType: "DRAWING",
          drawingData: prepared.scene,
          imageUrl: prepared.imageUrl,
          topicId: target.topicId,
          userId,
          username: author,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save the drawing.");
      }
      const created = await res.json();
      // The copy we published from is now on the page; drop it.
      cancelPendingSave();
      await clearLocalScene(localKey);
      router.refresh();
      openDrawingInSplitScreen({ mode: "resource", resourceId: created.id, topicId: target.topicId, title: name });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Failed to save the drawing." });
    } finally {
      setBusy(false);
    }
  };

  const updateShared = async () => {
    if (!resourceId) return;
    setBusy(true);
    setNotice(null);
    try {
      const prepared = await prepare();
      if (!prepared) return;
      const res = await fetch("/api/resources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: resourceId, userId, drawingData: prepared.scene, imageUrl: prepared.imageUrl }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update the drawing.");
      }
      cancelPendingSave();
      await clearLocalScene(localKey);
      setHasLocalCopy(false);
      setLoaded((prev) => (prev ? { ...prev, serverScene: prepared.scene } : prev));
      setNotice({ kind: "ok", text: "Updated for everyone." });
      router.refresh();
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Failed to update the drawing." });
    } finally {
      setBusy(false);
    }
  };

  const resetToPublished = async () => {
    if (!loaded?.serverScene) return;
    cancelPendingSave();
    await clearLocalScene(localKey);
    setHasLocalCopy(false);
    setLoaded({ ...loaded, initialScene: loaded.serverScene });
    setCanvasKey((k) => k + 1); // remount the editor with the published scene
    setNotice(null);
  };

  const openNameDialog = () => {
    const base = loaded?.meta?.name;
    setNameDialog(
      !resourceId ? `${target.title} sketch` : isOwner ? `${base} (copy)` : `${base} (my version)`,
    );
  };

  const submitName = (e: React.FormEvent) => {
    e.preventDefault();
    const name = nameDialog?.trim();
    if (!name) return;
    setNameDialog(null);
    withUsername((author) => void publishNew(name, author));
  };

  // ---- Header copy -----------------------------------------------------------
  const title = resourceId ? loaded?.meta?.name ?? target.title : `My sketch · ${target.title}`;
  const subtitle = !resourceId
    ? "Private · autosaved in this browser"
    : isOwner
      ? hasLocalCopy
        ? "Unsaved changes · click Update to share"
        : "Your drawing"
      : hasLocalCopy
        ? "Your private edits · only you see them"
        : `by ${loaded?.meta?.username || "Anonymous"}`;

  const btnBase =
    "flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";
  const primaryBtn = `${btnBase} bg-gradient-to-r from-purple-500 to-teal-400 text-white hover:from-purple-600 hover:to-teal-500`;
  const secondaryBtn = `${btnBase} bg-purple-100 text-purple-700 hover:bg-purple-200`;

  return (
    <div className="relative h-full bg-white flex flex-col">
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 bg-white border-b border-gray-200">
        <svg className="w-5 h-5 text-purple-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-gray-900 truncate text-sm">{title}</h2>
          <p className="text-xs text-gray-500 truncate">{subtitle}</p>
        </div>

        {loaded && !loadError && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {resourceId && hasLocalCopy && (
              <button type="button" onClick={resetToPublished} disabled={busy} className={secondaryBtn}
                title="Discard your edits and show the published version">
                Reset
              </button>
            )}
            {isOwner ? (
              <>
                {!isMobile && (
                  <button type="button" onClick={openNameDialog} disabled={busy} className={secondaryBtn}
                    title="Publish this as a separate entry">
                    Save as new
                  </button>
                )}
                <button type="button" onClick={() => void updateShared()} disabled={busy || !hasLocalCopy}
                  className={primaryBtn} title="Update the drawing for everyone">
                  {busy ? "Saving…" : "Update"}
                </button>
              </>
            ) : (
              <button type="button" onClick={openNameDialog} disabled={busy} className={primaryBtn}
                title="Publish this drawing as a new entry on the page">
                {busy ? "Saving…" : isMobile ? "Save" : "Save to page"}
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
          aria-label="Close drawing board"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex-shrink-0 flex items-center justify-between gap-2 px-3 py-2 text-sm border-b ${
            notice.kind === "error" ? "bg-red-50 text-red-700 border-red-100" : "bg-teal-50 text-teal-700 border-teal-100"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      {/* Canvas */}
      <div className="relative flex-1 min-h-0">
        {loadError ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-gray-600">
            {loadError}
          </div>
        ) : !loaded ? (
          <BoardSpinner label="Loading drawing…" />
        ) : (
          <ExcalidrawCanvas
            key={canvasKey}
            initialScene={loaded.initialScene}
            theme={theme}
            onSceneChange={handleSceneChange}
            onReady={(handle) => {
              handleRef.current = handle;
            }}
          />
        )}
      </div>

      {/* Name the drawing before publishing */}
      <Modal isOpen={nameDialog !== null} onClose={() => setNameDialog(null)} title="Save drawing to page">
        <form onSubmit={submitName} className="space-y-4">
          <div>
            <label htmlFor="drawing-name" className="block text-sm font-medium text-gray-700 mb-2">
              Drawing name
            </label>
            <input
              id="drawing-name"
              type="text"
              value={nameDialog ?? ""}
              onChange={(e) => setNameDialog(e.target.value)}
              className="input-modern"
              maxLength={120}
              autoFocus
              required
            />
            <p className="mt-2 text-xs text-gray-500">Everyone visiting this topic will be able to see it.</p>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="flex-1 btn-primary">Save to page</button>
            <button type="button" onClick={() => setNameDialog(null)} className="flex-1 btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <UsernameModal
        isOpen={showUsernameModal}
        onClose={() => {
          setShowUsernameModal(false);
          afterUsername.current = null;
        }}
        onSave={(name) => {
          setUsername(name);
          const action = afterUsername.current;
          afterUsername.current = null;
          action?.(name);
        }}
        currentUsername={username}
      />
    </div>
  );
}
