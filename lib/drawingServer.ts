import { deleteFromSupabaseStorage } from './supabaseStorage';
import { isOwnStorageUrl, storagePathFromUrl } from './drawing';

/** Drawing thumbnails live in `imageUrl` (not `fileUrl`), so remove them separately. */
export async function deleteDrawingThumbnail(resource: { contentType: string; imageUrl: string | null }) {
    if (resource.contentType !== 'DRAWING' || !isOwnStorageUrl(resource.imageUrl)) return;
    const path = storagePathFromUrl(resource.imageUrl);
    if (!path) return;
    try {
        await deleteFromSupabaseStorage(path);
    } catch (storageError) {
        console.error('Error deleting drawing thumbnail:', storageError);
    }
}
