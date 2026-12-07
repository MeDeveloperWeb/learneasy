# Excalidraw drawing boards — design

Date: 2026-12-07
Status: approved approach, awaiting doc approval

## Intent

Students want to sketch their own notes for a topic (diagrams, flows, quick
visual summaries) right next to the topic page, and optionally share a sketch
with everyone as a resource on that page.

## Goals

- A pen ("Draw") button on the topic page opens an Excalidraw board directly in
  the right split panel — no form, no tab picking.
- The board is the student's **personal board for that topic**: autosaved in
  their browser, restored when they come back.
- "Save to page" publishes the current sketch as a new resource entry on the
  topic, visible to everyone, with a thumbnail on its card.
- Opening a published drawing shows it in the panel, editable:
  - **Owner** (resource.userId === current userId): edits update the shared
    entry for everyone (explicit "Update" action).
  - **Anyone else**: edits are saved privately in their browser only. They can
    "Save to page" to publish their version as a separate new entry.
- Works on mobile through the existing `MobileDrawer` (cramped but functional).

## Non-goals

- Real-time collaboration / multiplayer.
- Cross-device sync of private boards (there are no accounts; identity is a
  random `userId` in localStorage).
- Drawing via the + (Add Resource) modal — the pen button is the only entry.
- Version history of published drawings.

## Anti-goals (failure even if it "works")

- Topic page gets noticeably slower because Excalidraw (~1MB) or drawing JSON
  ships with every page load.
- A student loses their personal sketch silently (e.g. switching to another
  panel mode discards unsaved work).
- A non-owner's edits leak into the shared entry.

## Constraints

- Next.js 16 App Router, React 19, Prisma + Postgres (Supabase), Supabase
  Storage bucket `mission-cs` for uploads, deploy on Vercel (4.5MB body limit).
- `@excalidraw/excalidraw` 0.18.x (peer React ^19 OK). Client-only: load with
  `next/dynamic({ ssr: false })` and import its CSS.
- Schema changes are applied as manual SQL (see `prisma/sql/`,
  `manual-migration.sql`), plus `schema.prisma` update.

## Approaches considered

1. **Scene JSON in Postgres + PNG thumbnail in Supabase Storage** — chosen.
   One migration, reuses existing upload route, `imageUrl` gives the card a
   preview for free, owner update is a simple row update.
2. Scene JSON + thumbnail both as files in Supabase Storage — leaner DB, but
   updates mean overwriting files (`upsert: false` today) and CDN caching of
   public URLs shows stale versions after edits.
3. Embed excalidraw.com share links as LINK resources — rejected: data on
   their servers, cannot save back, private edits / owner update impossible.

User delegated the choice; option 1 picked by Claude.

## Design

### Data

- `ContentType` enum gains `DRAWING`.
- `Resource` gains `drawingData Json?` (Excalidraw scene:
  `{ elements, appState (subset: viewBackgroundColor), files }`).
- SQL: `ALTER TYPE "ContentType" ADD VALUE 'DRAWING';`
  `ALTER TABLE "Resource" ADD COLUMN "drawingData" JSONB;` saved as
  `prisma/sql/add-drawing.sql`.
- Topic-page resource list query (`lib/queries.ts`) must **not** select
  `drawingData` (use Prisma `omit`), so drawings don't bloat page payload.

### API

- `GET /api/resources/[id]` (new handler in existing `[id]/route.ts`): returns
  `{ id, name, userId, drawingData }` for a DRAWING resource.
- `POST /api/resources`: accept `contentType: 'DRAWING'` with `drawingData`
  (required) and `imageUrl` (thumbnail). Reject if serialized `drawingData`
  > 3MB.
- `PATCH /api/resources`: accept `drawingData` + `imageUrl` for owner updates
  (existing owner check applies). Same size cap.
- Thumbnail: client exports PNG via Excalidraw `exportToBlob`, uploads through
  existing `POST /api/upload` (already allows `image/png`), gets `fileUrl`,
  sends it as `imageUrl`. On owner update, upload a new thumbnail (new
  timestamped filename → no cache staleness); old file left in place (cleanup
  out of scope).

### Private storage (browser)

- IndexedDB via a tiny wrapper (`lib/drawingStore.ts`, using `idb-keyval` or a
  ~30-line hand-rolled helper — builder's call).
- Keys:
  - `board:<topicId>` — personal board for the topic.
  - `edit:<resourceId>` — a non-owner's private edits of a published drawing.
- Autosave on Excalidraw `onChange`, debounced (~800ms). Owner's unsaved edits
  to their own published drawing are also autosaved under `edit:<resourceId>`
  as a draft until they click Update (then the draft is cleared).
- Load precedence when opening a published drawing: `edit:<resourceId>` if
  present, else server `drawingData`. Show a small "Your private edits" badge +
  "Reset to original" when a private copy is loaded.

### Split panel

- `SplitScreenProvider`: new state `drawing: { mode: 'board'; topicId } |
  { mode: 'resource'; resourceId; topicId } | null`, an
  `openDrawingInSplitScreen(...)` action; it clears other content the same way
  `openGeminiInSplitScreen` does, and other open* actions clear `drawing`.
  `hasContent` checks in `SplitScreenLayout`, `AddResourceButton`, and
  `MobileDrawer` include `drawing`.
- Not added to back/forward navigation history (keeps history logic
  unchanged).
- New `components/DrawingBoard.tsx` (dynamic import of Excalidraw, ssr off):
  top bar matching existing panel style — title, private-edits badge, actions,
  close. Actions:
  - Personal board: **Save to page** (prompts for a name, default
    "<topic> sketch"), **Clear**.
  - Own published drawing: **Update** (save to shared), **Save as new**.
  - Others' published drawing: **Save to page** (as new entry),
    **Reset to original**.
- Save to page / Update uses existing `UserProvider` username flow
  (`UsernameModal`) like `AddResourceForm` does, then `router.refresh()`.
- Because autosave is continuous, switching panel modes never loses work.

### Entry points

- `TopicSearchButtons`: add a pen icon "Draw" button next to "Ask Gemini"
  → `openDrawingInSplitScreen({ mode: 'board', topicId })`. Needs `topicId`
  prop (topic page passes it).
- `ResourceCard`: DRAWING resources are clickable → open
  `{ mode: 'resource', resourceId, topicId }`. Card thumbnail comes from
  `imageUrl`; `ResourcePlaceholder` gets a DRAWING variant (pen icon) as
  fallback. Card's inline edit (name) still works; text-edit branch untouched.
- `ContentType` TS unions across components gain `'DRAWING'`.

## Decisions from builder check (Claude's calls; user delegated)

- **Images in drawings:** allowed. Excalidraw already downsizes inserted
  images. Client computes serialized size before save; over 3MB shows
  "Drawing is too large (X MB). Remove or shrink some images." Server enforces
  the same cap.
- **Untrusted scene content:** server strips `embeddable`/`iframe` elements
  and drops any element `link` that is not `http(s)://`.
- **After publishing:**
  - Personal board "Save to page" → personal board cleared, panel switches to
    the new entry (owner mode, so further edits use Update — no duplicates).
  - Non-owner "Save to page" → `edit:<resourceId>` cleared, panel switches to
    their new entry.
  - Owner "Save as new" → draft on original cleared, panel switches to new
    entry.
  - Owner "Update" → draft cleared, stays on entry.
- **Deleted drawings:** orphaned private copies are accepted (not reachable).
  DELETE also removes the drawing's thumbnail (`imageUrl`) from Storage.

## Left to the builder

- Exact icon SVG, button copy, toast/feedback styling (match existing).
- Whether to use `idb-keyval` dependency or a hand-rolled IndexedDB helper.
- Excalidraw UI options (hide collaboration/library/export-to-link menu items
  that don't apply).
- Dark-mode handling: pass `theme` from existing `ThemeProvider` if
  straightforward.
