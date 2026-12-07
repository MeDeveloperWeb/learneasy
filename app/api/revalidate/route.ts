import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { checkAdminAccess } from '@/lib/utils';

// Admin-only, targeted cache purge for DB edits made outside the API routes
// (seed scripts, --sync-dates, direct SQL), which never bust any cache tag.
// Only what is named is purged; everything else keeps its cache.
//
//   POST /api/revalidate   header: x-admin-code
//   { "tags": ["papers"], "paths": ["/"] }
//
// Tags must be ones lib/cache-tags.ts actually produces:
//   papers | paper-<id> | topic-<id> | resources-<id> | unit-<id>

const TAG_PATTERN = /^(papers|(paper|topic|resources|unit)-[A-Za-z0-9-]{1,64})$/;
const PATH_PATTERN = /^\/[A-Za-z0-9\-_/]{0,200}$/;
const MAX_ITEMS = 50;

// Same purge profile as lib/revalidation.ts: expire now, so the next request rebuilds.
const PURGE = { expire: 0 } as const;

function asStringList(value: unknown): string[] | null {
    if (value === undefined) return [];
    if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) return null;
    return value;
}

export async function POST(request: Request) {
    if (!checkAdminAccess(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 });
    }

    const { tags: rawTags, paths: rawPaths } = (body ?? {}) as { tags?: unknown; paths?: unknown };
    const tags = asStringList(rawTags);
    const paths = asStringList(rawPaths);

    if (!tags || !paths) {
        return NextResponse.json({ error: 'tags and paths must be arrays of strings' }, { status: 400 });
    }
    if (tags.length === 0 && paths.length === 0) {
        return NextResponse.json({ error: 'Nothing to revalidate: pass tags and/or paths' }, { status: 400 });
    }
    if (tags.length + paths.length > MAX_ITEMS) {
        return NextResponse.json({ error: `At most ${MAX_ITEMS} tags + paths per request` }, { status: 400 });
    }

    const badTags = tags.filter((t) => !TAG_PATTERN.test(t));
    const badPaths = paths.filter((p) => !PATH_PATTERN.test(p) || p.includes('//'));
    if (badTags.length || badPaths.length) {
        return NextResponse.json({ error: 'Unknown tag or invalid path', badTags, badPaths }, { status: 400 });
    }

    for (const tag of tags) revalidateTag(tag, PURGE);
    for (const path of paths) revalidatePath(path);

    return NextResponse.json({ revalidated: { tags, paths } });
}
