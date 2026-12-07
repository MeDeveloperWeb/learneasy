// Cached read paths for the page render tree. Every Prisma call a page makes on
// render goes through here, wrapped in unstable_cache + a tag. Result: the first
// request fills the Data Cache, every later request renders with zero DB round
// trip. Writes bust the matching tag (lib/revalidation.ts) so updates are instant.

import { unstable_cache } from 'next/cache';
import { prisma } from './prisma';
import { tags, REVALIDATE } from './cache-tags';

/**
 * Home: all papers + unit counts. Returned in a single (ascending) order — the
 * home grid re-sorts client-side, so the page itself can stay static (no
 * `?sort` searchParam forcing a dynamic render).
 */
export const getPapers = unstable_cache(
  async () =>
    prisma.paper.findMany({
      orderBy: { examDate: { sort: 'asc', nulls: 'last' } },
      include: { _count: { select: { units: true } } },
    }),
  ['papers'],
  { tags: [tags.papers()], revalidate: REVALIDATE }
);

/**
 * Home: semester switcher options, latest (highest number) first. Semesters are
 * filled by script, not the app, so they ride the papers tag + weekly fallback.
 */
export const getSemesters = unstable_cache(
  async () =>
    prisma.semester.findMany({
      orderBy: { number: 'desc' },
      select: { id: true, number: true, title: true },
    }),
  ['semesters'],
  { tags: [tags.papers()], revalidate: REVALIDATE }
);

/** Paper page: units -> topics -> resource counts. */
export const getPaper = (id: string) =>
  unstable_cache(
    async () =>
      prisma.paper.findUnique({
        where: { id },
        include: {
          units: {
            orderBy: { createdAt: 'asc' },
            include: {
              topics: {
                orderBy: { order: 'asc' },
                include: { _count: { select: { resources: true } } },
              },
            },
          },
        },
      }),
    ['paper', id],
    { tags: [tags.paper(id)], revalidate: REVALIDATE }
  )();

/** Topic page: the topic + its unit + paper (for breadcrumb / header). */
export const getTopic = (id: string) =>
  unstable_cache(
    async () =>
      prisma.topic.findUnique({
        where: { id },
        include: { unit: { include: { paper: true } } },
      }),
    ['topic', id],
    { tags: [tags.topic(id)], revalidate: REVALIDATE }
  )();

/**
 * Topic page: resource cards. Includes the full like-userId list (NOT
 * per-user state) — `isLiked` is derived client-side in ResourceCard, so this
 * payload is identical for every visitor and safe to share-cache.
 */
export const getTopicResources = (topicId: string) =>
  unstable_cache(
    async () =>
      prisma.resource.findMany({
        where: { topicId },
        orderBy: [{ likesCount: 'desc' }, { createdAt: 'desc' }],
        include: { likes: { select: { userId: true } } },
        // Drawing scene JSON is loaded on demand via /api/resources/[id].
        omit: { drawingData: true },
      }),
    ['resources', topicId],
    { tags: [tags.resources(topicId)], revalidate: REVALIDATE }
  )();

/** Topic page: sibling topics in the unit, for prev/next navigation. */
export const getUnitTopics = (unitId: string) =>
  unstable_cache(
    async () =>
      prisma.topic.findMany({
        where: { unitId },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, title: true },
      }),
    ['unit-topics', unitId],
    { tags: [tags.unit(unitId)], revalidate: REVALIDATE }
  )();
