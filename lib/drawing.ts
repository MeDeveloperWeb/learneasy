/**
 * Shared helpers for Excalidraw drawing resources. Safe to import from both
 * server routes and client components (no browser-only or Excalidraw imports).
 */

/** Max serialized size of a drawing scene (stays under Vercel's 4.5MB body limit). */
export const MAX_DRAWING_BYTES = 3 * 1024 * 1024;

/** Public URL prefix of our Supabase bucket, used to recognise our own thumbnails. */
export const STORAGE_BUCKET_MARKER = '/storage/v1/object/public/mission-cs/';

// Excalidraw elements/files are opaque to us; we only touch the few fields we sanitise.
type SceneElement = Record<string, unknown> & { type?: unknown; link?: unknown; fileId?: unknown };
type SceneFile = Record<string, unknown> & { dataURL?: unknown; mimeType?: unknown };

export interface DrawingScene {
    elements: SceneElement[];
    appState: { viewBackgroundColor?: string };
    files: Record<string, SceneFile>;
}

const BLOCKED_ELEMENT_TYPES = new Set(['embeddable', 'iframe']);

/**
 * Normalise an untrusted scene payload into the minimal shape we store.
 * Published drawings are written by anonymous users and shown to everyone, so:
 * - drop embeddable/iframe elements (they load arbitrary URLs),
 * - drop element links that are not plain http(s) URLs,
 * - keep only image files carried as data URLs.
 * Returns null if the payload isn't a scene at all.
 */
export function sanitizeScene(input: unknown): DrawingScene | null {
    if (!input || typeof input !== 'object') return null;
    const raw = input as { elements?: unknown; appState?: unknown; files?: unknown };
    if (!Array.isArray(raw.elements)) return null;

    const elements = raw.elements
        .filter((el): el is SceneElement =>
            !!el && typeof el === 'object' && !BLOCKED_ELEMENT_TYPES.has(String((el as SceneElement).type)))
        .map((el) => {
            if (el.link == null) return el;
            const ok = typeof el.link === 'string' && /^https?:\/\//i.test(el.link);
            return ok ? el : { ...el, link: null };
        });

    const bg = (raw.appState as { viewBackgroundColor?: unknown } | undefined)?.viewBackgroundColor;
    const appState = typeof bg === 'string' && bg.length < 64 ? { viewBackgroundColor: bg } : {};

    // Only keep files that some remaining element actually references.
    const usedFileIds = new Set(elements.map((el) => el.fileId).filter((id): id is string => typeof id === 'string'));
    const files: Record<string, SceneFile> = {};
    if (raw.files && typeof raw.files === 'object' && !Array.isArray(raw.files)) {
        for (const [id, file] of Object.entries(raw.files as Record<string, unknown>)) {
            if (!usedFileIds.has(id) || !file || typeof file !== 'object') continue;
            const f = file as SceneFile;
            if (typeof f.dataURL === 'string' && f.dataURL.startsWith('data:image/')
                && typeof f.mimeType === 'string' && f.mimeType.startsWith('image/')) {
                files[id] = f;
            }
        }
    }

    return { elements, appState, files };
}

/** Byte size of a scene once serialized as JSON (UTF-8). */
export function sceneByteSize(scene: unknown): number {
    return new TextEncoder().encode(JSON.stringify(scene)).length;
}

/** Thumbnails must be files we uploaded to our own bucket. */
export function isOwnStorageUrl(url: unknown): url is string {
    return typeof url === 'string' && /^https:\/\//i.test(url) && url.includes(STORAGE_BUCKET_MARKER);
}

/** Path of a file inside the bucket, for deletion. */
export function storagePathFromUrl(url: string): string | null {
    const parts = url.split('/mission-cs/');
    return parts.length > 1 ? parts[1] : null;
}
