# Endsem Comeback data surface

All personal `/api` operations require a Sites-authenticated visitor. The server derives ownership from the platform identity; client-supplied user IDs are never used. A public site audience does not expose personal plans, subjects or PDFs. Mutations reject cross-origin requests.

- `GET /api/state`: own profile, subjects/exam dates, tasks/checklists, PDF metadata, recent daily focus totals, active timer, local date and server time.
- `PATCH /api/profile`: display name, daily goal (15–720 minutes), IANA timezone. Submitting a valid name completes setup. Named profiles appear on the shared leaderboard automatically.
- `GET /api/profile-stats?days=7|30`: lifetime totals, calendar streaks, daily chart, 84-day activity grid, subject allocation and recent sessions.
- `GET /api/profile-export`: own daily focus log as CSV.
- `POST /api/subjects`; `PATCH|DELETE /api/subjects/:id`: owned subject creation, rename or deletion. Deletion removes associated PDFs, planned tasks and study context while retaining historical focus time.
- `PATCH /api/exam-schedule/:subjectId`: set or clear a real calendar date. Partial updates preserve the guide's syllabus and weak topics.
- `POST /api/tasks`; `PATCH|DELETE /api/tasks/:id`: title, owned subject, real calendar day, optional HH:MM time, optional planned duration (5–600 minutes), checklist and completion. An unset duration is returned as `null`. Send `null` to clear it.
- `POST /api/resources/upload`: raw streamed PDF with `X-Upload-Id`, encoded `X-File-Name`, `X-File-Size`, `X-Subject-Id` and `X-Resource-Kind: study|pyq`. Maximum 20 MiB per PDF, owned destination, signature and actual-length validation, stable-ID retry deduplication. Legacy single-file multipart `POST /api/resources` remains supported.
- `POST /api/resources/delete`: delete 1–100 selected PDFs by `ids` after validating ownership of the entire batch. Returns deleted IDs; the browser splits larger selections into batches.
- `GET /api/resources/:id/file`; `DELETE /api/resources/:id`: authorized private PDF access/removal.
- `POST /api/focus`: start (whole minutes 1–120, optional owned subject/task), heartbeat, pause, resume or finish. Existing sessions require their ID. One active session per account; atomic conditional credits; local-midnight splits; 45-second offline gap cap. Concurrent starts return the same active session. Breaks are transient client state and earn no credit.
- `GET /api/leaderboard?range=week|today`: names and observed focus time for named profiles. Returns the first 100 and the caller's actual rank if lower; exposes no account IDs, emails, tasks or resource metadata. Week is a rolling seven-calendar-day window.

`POST /mcp` exposes the connected study guide's account-scoped tools. Reads cover study context, resource metadata, bounded page-numbered PDF text and routines. Requested writes cover tasks, availability/preferences, subject exam/syllabus/weak topics and evidence-backed topic progress. The guide reuses the validated task and subject-context services; it exposes no subject/PDF deletion or timer manipulation. Text extraction does not perform OCR or interpret embedded figures.

Synthetic identity/time headers are accepted only by the isolated test worker generated under ignored `outputs/`; production code has no such route or identity bypass.
