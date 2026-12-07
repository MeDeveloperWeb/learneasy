import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkAdminAccess } from '@/lib/utils';
import { deleteFromSupabaseStorage } from '@/lib/supabaseStorage';
import { bustResources, bustPaperOfTopic } from '@/lib/revalidation';
import { deleteDrawingThumbnail } from '@/lib/drawingServer';

/** Full scene of a published drawing (list endpoints omit `drawingData`). */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const resource = await prisma.resource.findUnique({
            where: { id },
            select: { id: true, name: true, contentType: true, topicId: true, userId: true, username: true, drawingData: true },
        });
        if (!resource || resource.contentType !== 'DRAWING') {
            return NextResponse.json({ error: 'Drawing not found' }, { status: 404 });
        }
        return NextResponse.json(resource);
    } catch (_error) {
        return NextResponse.json({ error: 'Failed to fetch drawing' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    if (!checkAdminAccess(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    try {
        const { id } = await params;

        // Get resource to check if it has a file to delete
        const resource = await prisma.resource.findUnique({
            where: { id },
        });

        if (!resource) {
            return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
        }

        // Delete file from Supabase Storage if it exists
        if (resource.fileUrl) {
            try {
                // Extract file path from URL
                // URL format: https://xxx.supabase.co/storage/v1/object/public/mission-cs/filename
                const urlParts = resource.fileUrl.split('/mission-cs/');
                if (urlParts.length > 1) {
                    const filePath = urlParts[1];
                    await deleteFromSupabaseStorage(filePath);
                }
            } catch (storageError) {
                console.error('Error deleting file from storage:', storageError);
                // Continue with resource deletion even if storage deletion fails
            }
        }

        await deleteDrawingThumbnail(resource);

        await prisma.resource.delete({
            where: { id },
        });

        bustResources(resource.topicId);
        await bustPaperOfTopic(resource.topicId);

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to delete resource' }, { status: 500 });
    }
}
