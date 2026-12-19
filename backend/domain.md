# Todo v1 domain and synchronization

[OpenAPI 3.1](openapi.json) defines the JSON contract under `/v1` over HTTPS.
Breaking changes require a new major path. The health check remains separate.

## Ownership and relationships

The bearer identity selects a private account. Scope all lookups, references,
idempotency keys and cursors to that account. Hide inaccessible IDs behind
the same 404 as missing IDs. Clients allocate UUIDs offline across all kinds.

| Kind | Parent | Behavior |
| --- | --- | --- |
| group | None | Organizes lists |
| list | Optional group | A null groupId means ungrouped |
| task | Required list | Independent completion and importance flags |
| step | Required task | Independent completion flag |

Push parents before children. Move a child by replacing its parent ID.
Reject invalid relationships with 409. Deleting a group detaches its lists.
Deleting a list or task deletes descendants. Give every affected entity a
revision and feed entry in the same transaction. Completing a task leaves
its steps unchanged.

Tasks and steps each have independent optional note (plain text) and dueDate
fields. Omit either on creation or send null. On full replacement, omission
or null clears the field. Notes share the parent record revision and lifecycle.
A step does not inherit the task deadline. dueDate is a calendar date. Never shift it across time zones. reminderAt is
an absolute UTC instant ending in Z. Only its display changes when traveling.
Send explicit null to clear either field independently.

## Writes and conflicts

Use /v1/groups, /v1/lists, /v1/tasks and /v1/steps for the four resources.
POST to a collection creates revision 1. Append /{id} for GET, PUT and DELETE.
GET by ID returns the live record. The kind must match the route.
PUT replaces the entire editable state. The body ID must match the path and
kind is immutable. DELETE returns only id, kind, revision and deletedAt.

PUT and DELETE require baseRevision equal to the current revision. Increment
the revision on each successful change. The server assigns timestamps.
Order changes by server sequence, independently of client clocks.

Persist a UUID Idempotency-Key per outbox mutation. Replay the original
result for identical retries before checking revisions. Changed requests
need new keys. Reusing a key with different input, duplicate creates and stale
writes (including against tombstones) return 409. Never reuse deleted IDs.
Preserve local input on conflict and fetch remote state for user resolution.
Malformed requests return 400 and invalid or missing credentials return 401.

## Pagination and recovery

GET on each collection pages through a stable live snapshot until nextCursor is null.
GET /v1/sync without a cursor starts a consistent initial snapshot and provides
a checkpoint for incremental pulls. Use this route for initial synchronization
to avoid gaps between a standalone listing and the first pull.

Omit cursor initially. Both routes default to 50 records (limit 1-200).
Cursors are opaque and specific to the route and account. Apply ordered
changes including tombstones only for newer revisions. Save the feed cursor
atomically with each page. Continue while hasMore is true. Keep the final
cursor for subsequent polling even on empty pages. On 410 restart the
snapshot and reconcile a fresh mirror while retaining pending outbox edits.

## Contract checks

From backend/ with Node.js 22 run

    npm ci
    npm run test:contract

The backend CI job also runs these TypeScript checks through npm test.
They validate the OpenAPI document and examples against both client
fixtures without a live service. Update both fixtures when examples change.
