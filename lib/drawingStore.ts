/**
 * Browser-only storage for private drawings (IndexedDB via idb-keyval).
 * There are no accounts — identity is a per-browser userId — so private
 * boards live in the browser too.
 *
 * Keys:
 *   board:<topicId>   the student's personal board for a topic
 *   edit:<resourceId> private edits (or the owner's unsaved draft) of a published drawing
 */
import { get, set, del } from 'idb-keyval';
import type { DrawingScene } from './drawing';

export const boardKey = (topicId: string) => `board:${topicId}`;
export const editKey = (resourceId: string) => `edit:${resourceId}`;

export async function loadLocalScene(key: string): Promise<DrawingScene | null> {
    try {
        return ((await get(key)) as DrawingScene | undefined) ?? null;
    } catch (error) {
        console.error('[drawingStore] load failed', error);
        return null;
    }
}

export async function saveLocalScene(key: string, scene: DrawingScene): Promise<void> {
    try {
        await set(key, scene);
    } catch (error) {
        console.error('[drawingStore] save failed', error);
    }
}

export async function clearLocalScene(key: string): Promise<void> {
    try {
        await del(key);
    } catch (error) {
        console.error('[drawingStore] clear failed', error);
    }
}
