# Endsem Comeback

A direct, readable study workspace for college students: plan tasks, keep subject PDFs and past papers, run focus sessions and automatically appear on the shared study-time leaderboard. No invented progress or leaderboard data.

## Visual direction

Midnight background #080c14, navy surfaces #101a2b, white text #f4f7fd, muted text #acbad0, ice-blue actions #91baff with dark ink. DM Sans for interface copy, Manrope for headings, with system fallbacks. Main text 16–17px, secondary labels generally 14–15px, desktop page headings 36px. Clear type hierarchy and spacing carry the layout; flat task and subject rows replace nested dashboard cards. Rounded surfaces are reserved for the focus timer, hero and subject tiles. The lettermark is `e.`; literal labels replace repeated slogans and captions.

One visual signature: an original metallic Three.js orbital sculpture, with three satellite orbits, blue rim lighting and pointer rotation. Three.js 0.187.0, MIT license; https://threejs.org/docs/ informed renderer/material/geometry APIs. Dynamically imported; DPR capped at 1.6; paused offscreen and on hidden tabs; reduced-motion static render; CSS fallback when WebGL is unavailable; resources disposed on unmount. Model and planning action share one compact hero on desktop and phones.

The dashboard prioritizes today's tasks with a smaller focus rail. Detailed timer controls live in Focus room. Mobile uses bottom navigation and stacked sections; date/time inputs stack on narrow phones. Native dialogs, visible keyboard focus and reduced-motion support remain.

## Research informing the cleanup

https://www.nngroup.com/articles/aesthetic-minimalist-design/ — retain information useful to the task and reduce competing noise; use hierarchy and familiar signifiers. Applied by removing redundant explanations, decorative panels, duplicate motivational widgets and repeated introductory copy.

https://www.nngroup.com/articles/ai-prototyping/ — generic AI prototypes need specific domain context and deliberate design judgment. Applied through direct student-specific labels, a restrained navy identity, a custom lettermark and one purposeful 3D element rather than decorative treatments everywhere.

## Data and behavior

Persistent account-owned data lives in D1; PDF bytes in R2. Browser state is transient UI and breaks. Focus uses server-observed heartbeat intervals, local-day attribution and capped offline gaps. Leaderboard is optional and contains only display names and focus time. Chat agent connection is a later phase. API routes isolate reads and writes by authenticated owner.

## Verification

The visual cleanup is checked on all five views at 1440px, 390px and 320px. Browser checks cover task/edit and PDF/upload dialogs, resource tabs, text sizing, hero action fit, horizontal overflow, reduced motion and runtime errors. Production build and TypeScript checks are required before publishing.

## Task and subject focus tracking

Pomodoro sessions accept an optional task. The server validates task ownership and derives the subject from that task, preventing mismatched attribution. Task choices follow the subject filter; General study shows tasks across subjects. Task-row play shortcuts select the task and its planned duration. Active sessions lock the selectors and retain their association after refresh.

Task and subject totals sum persisted session seconds across all dates, including paused and finished sessions. The client adds only the current unpersisted heartbeat interval for live display. Breaks never create sessions. Subject-only sessions count toward the subject without a task. A task moved to another subject retains its lifetime task total; previously logged time remains with the subject studied at the time. Pre-existing sessions already contribute to subject totals; their newly nullable task_id remains null because historical task attribution is unknown.

Schema revision 0001 adds nullable sessions.task_id and a user/task index without changing existing data. Local integration checks cover owner validation, canonical subject attribution, pause/resume accounting, repeat finish, general tasks, subject-only sessions, reassignment history, daily totals, active-selection refresh persistence, breaks and responsive layouts at 1440/390/320px.

## Connected study guide

The Site exposes account-scoped MCP tools at POST /mcp with Sites-managed authentication. Planning/task mutations reuse the same validated service as the browser. Tools cover current plans/focus totals, resource metadata, bounded PDF page text, literal task writes, user-provided availability/exam/syllabus context and evidence-based quiz progress. They expose no subject/resource/task deletion or timer manipulation. PDF bytes stay in existing private R2 storage; unpdf 2.1.0 (MIT, https://github.com/unjs/unpdf) provides serverless PDF.js text extraction. Reads are bounded to five pages/36,000 characters; truncated pages provide a continuation offset. Scans, handwriting and figures require OCR or page images; source warnings make this explicit.

The guide is a chat plugin, not an embedded model/API client. Reusable routines require source/page citations, one-question-at-a-time teaching, observed quiz evidence, distinct-paper PYQ counts and honest practice-paper assumptions. Saved context never turns time spent into a mastery score. Site publishing provisions its canonical private plugin; skill updates preserve its App connection and audience. A compact /study-guide setup and quality-check page matches the established typography and navy palette.

References: Sites MCP skill contract; https://developers.openai.com/api/docs/guides/custom-mcp-server for tool descriptions and chat connection behavior; unpdf primary documentation for edge extraction and resource bounds.

## Profiles and first-visit setup

Signed-in users confirm their display name once; profiles.onboarded is an additive default-zero field. Only a valid, explicitly submitted name completes setup; background timezone updates do not. Existing names are prefilled and can be edited later. The Profile entry is in desktop navigation and the account/avatar control; mobile keeps the five task-navigation items and uses the header avatar for Profile.

Profile analytics use account-scoped saved records: lifetime focus hours/minutes (including history older than the dashboard's 370-day window), current/longest calendar-day streaks, nonzero focus-session count and mean duration, current saved-task completion, 7/30-day trends, an 84-day keyboard-accessible activity grid, lifetime subject allocation and recent sessions. General study and deleted-subject history retain their time. Comparisons use complete adjacent periods and averages include days off. A current streak may continue from yesterday until today's study happens. It measures recorded study days, not mastery. Pauses and breaks remain excluded by the existing heartbeat accounting. Empty accounts show zeroes and useful next actions, without invented progress.

Users can edit their name/goal and download their own daily focus log as CSV. Typography, navy/white/blue palette and flat sections follow the current design. No additional illustration or decorative graphics treatment is introduced. Validation includes the pure analytics test, temporary local records for long-history/streak calculations, first-visit/revisit flows, settings/export checks, empty/populated desktop and mobile layouts, and separate-account API access.

## Multiple-PDF upload

The subject upload dialog accepts a native multi-file picker and drag/drop, with a large light-blue 52px Choose files action. The initial drop area is spacious; after selection it becomes compact so filenames and actions remain prominent. Each file has size/validation feedback, transfer progress, saving state, success/error, remove and retry controls. Up to 20 files per batch, 20 MiB each, with four concurrent transfers per dialog. Study/PYQ destination is fixed after an upload starts. Stop uploads aborts active requests and leaves successful files saved; accidental dialog closing is disabled during transfer. Reduced-motion styling and desktop/phone dialog fit are preserved.

The UI sends each PDF as its own raw streamed request. The backend validates account/subject ownership, filename, declared length, PDF signature and the actual stream length before committing metadata. FixedLengthStream feeds private R2 without buffering an entire batch. A stable upload ID allows safe retries; each attempt writes a fresh object key, and an INSERT ON CONFLICT plus readback keeps one metadata row and removes the losing attempt's object. This avoids overwrites or duplicated records when a response is lost or attempts overlap. Existing one-file multipart clients remain supported. A subject removed during transfer prevents the metadata insert. If metadata verification itself is unavailable after an uncertain database failure, the object is retained for later reconciliation rather than risking deletion of a committed file.

Files are in R2; D1 holds their small indexed ownership/subject/name/size/key records. This architecture supports many stored files and concurrent users, but hosting quotas, database throughput and application load determine actual capacity. No unlimited-user or specific production concurrency guarantee is made. References: https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/r2/platform/limits/ ; https://developers.cloudflare.com/d1/platform/limits/ .

Upload throughput refinement: four independent queue workers keep more transfers in flight for larger batches. The raw upload endpoint bypasses profile creation/loading, because a verified owned subject already exists. Ownership and retry lookup share one D1 batch; metadata insert and readback share a second atomic batch. A normal new upload now uses two D1 round trips instead of six. Streaming, limits, private access, duplicate-safe retries and subject-deletion checks remain intact. This reduces queue and database latency; it cannot increase the visitor’s available uplink bandwidth. D1 batch contract: https://developers.cloudflare.com/d1/worker-api/d1-database/#batch .

Completed PDF batches replace the picker and queue with an explicit Upload complete result, saved PDF count, subject/folder destination and a large primary Done button. Done closes the dialog and returns to the subject. Focus moves to Done after the final server acknowledgement and refresh attempt. Upload more PDFs clears the completed queue without deleting saved resources. Partial batches keep their per-file errors/retry controls and show how many files still need attention, without claiming full success.

Leaderboard membership is automatic after the existing name setup is complete. Both existing and new named profiles appear without joining; saved focus history is used immediately. The legacy joined database field is retained for schema compatibility but is ignored by profile updates and leaderboard eligibility. Join/leave controls and the settings checkbox are removed. Setup/settings explain that the profile name and focus time are shown. Private plans/resources remain account-scoped. Today/7-day rankings show the first 100 and the caller’s actual row if lower, with deterministic tie ordering; only names, focus seconds, rank and a self flag are returned.

## Endsem schedule

The Endsems navigation opens a readable schedule with one date per subject, upcoming exams sorted by local calendar date, Today/Tomorrow/day countdowns, unset subjects with Add date, and a collapsible past-exam list. The dialog can save, edit or remove a date. A compact next-exam row appears on Today when an upcoming date exists. All dates are date-only values; display/countdowns use the student's server-provided local day, with UTC formatting to avoid date shifts. Mobile navigation accommodates six task destinations while Profile remains on the avatar.

Dates reuse subject_context.exam_date, already read by the agent's get_study_context. The UI and existing save_subject_study_context tool now share an owned-subject validator and atomic partial-field upsert, preserving syllabus and weak topics on date-only changes and preventing unrelated agent updates from overwriting dates. Invalid/normalized calendar dates are rejected; existing agent-saved dates appear on the site. No new schema or plugin connection is required.


## November 5 launch audit

The first visit now opens with staggered perspective type, a rising sign-in action, a faint perspective floor and an orbital fly-in. The existing silver/blue sculpture has time-based satellite motion, pointer easing and a 1.6-second depth entrance. It uses the existing Three.js dependency and branding. DPR is capped at 1.5; geometry density is reduced. Rendering stops offscreen/hidden, respects reduced motion, releases resources after partial failures and falls back to CSS if WebGL fails or loses context. Essential controls remain in the DOM. No external design resources or new graphics dependencies were added.

Chart zeroes now have exactly zero bar height. Sub-minute study totals use seconds, and subject-share rounding sums to 100%. Heatmap selections announce their date/time beside the activity grid. Focus updates compare the previous status as well as tick/seconds; duplicate starts resolve to the existing active session. Local-midnight credit uses a bounded binary split instead of one Intl formatter per second. State refreshes cannot overwrite newer responses, use server time for timer display, synchronize the planner date after initial timezone adoption, and refresh on return/online/local-day rollover. A successful write stays successful if the following read fails; a banner explains that the saved data needs refreshing. Busy dialogs cannot close mid-save. Break tabs identify the actual selected duration. Search and dialogs have accessible names. The overview no longer fetches the unused leaderboard.

`node --experimental-strip-types scripts/test-release.mjs` runs 1,000 randomized analytics datasets, 330 timezone/DST/midnight/leap-day checks, and an isolated Miniflare D1/R2 API simulation. The 662-request run includes 50 simultaneous accounts, duplicate timer requests, owner separation, file retries, offline caps, period totals, calendar validation and cleanup. Synthetic identities/time exist only in the test worker under ignored outputs. Local timings do not establish production throughput or quotas.

Browser checks covered all seven views on desktop and at actual CSS widths 390px and 320px; no horizontal overflow or clipped controls were found. Actual file-picker checks covered multiple PDFs, invalid-file feedback, completion focus and saved resources. Task checklists, task-to-timer handoff, pause/resume, refresh persistence, break selection and real PDF page-text extraction were exercised locally. Unavailable-WebGL and reduced-motion rendering branches were simulated with temporary local substitutions, then restored before the final build. Production publication preserves the existing public audience and saved user data.


## Studyroom dashboard and PDF actions

The Today view is a study command centre in the established midnight palette. A greeting and date lead into a large orbital hero, an ice-blue headline, quick focus/planner actions, and a circular daily goal. A four-part snapshot uses real focus, task and PDF data. A roomy agenda and subject tiles sit beside the timer and weekly chart; on phones the layout flows in one column. Existing planner, focus, task, exam, subject and profile operations are shared with the other views. Hero light follows fine pointers, and motion respects reduced-motion preferences. The existing Three.js scene is the single major graphics treatment; no package or remote asset was added. The signed-out page retains its opening sequence.

The [Bionis dashboard from Watermelon UI](https://ui.watermelon.sh/dashboard/bionis-dashboard) informed the personalized heading, ring progress and compact metric grouping. Its rendered preview was inspected. The palette, motion, study-specific content and implementation are original to Endsem Comeback. Main tokens are midnight `#080c14`, surface `#0e1726`, blue borders `#263a55`, accent `#91baff`, and white `#f4f7fd`; display type remains Manrope and body type DM Sans. The headline gradient endpoint, copy, controls, selected files and focus ring were checked against representative surface colors.

The upload dialog pins its destination and primary action above a separately scrolling file queue. Native selection places focus on Upload when ready. Subject folders have Select PDFs, row checkboxes, folder-level Select all, clear selection and a confirmation naming the files. Switching folders clears selection. The server checks ownership of every requested ID before touching storage, deletes both file bytes and metadata, and rejects unknown or foreign IDs. The browser splits selections over 100 and retains failed items for retry after a partial batch.

Checked at 320, 390, 561, 820, 1023 and 1440 CSS pixels. On a 390px viewport the upload action kept the same position through more than 1,100px of queue scrolling; all 12 real test PDFs saved. Browser checks covered select-all, individual rows, confirmation/cancel and folder reset. The isolated API suite passed with 669 requests, including 100-file deletion and foreign-ID rejection. The existing 50-account, focus and chart checks also passed.
