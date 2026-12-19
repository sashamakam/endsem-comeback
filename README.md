# Endsem Comeback

A study workspace for college exam prep. It brings daily study plans and checklists, subject and exam schedules, a study-resource and past-paper library, focus sessions, and a shared study leaderboard into one site.

**[Open the live study room](https://afterclass-studyroom-sasha.sashamakam22.chatgpt.site/)**

## How it works

The app tracks progress by study day. A session spanning midnight contributes its elapsed seconds to both dates in the student’s time zone. The [API guide](API.md) documents the study tools and how they connect to ChatGPT.

Run `npm test` with Node 24 to check profile statistics, leap dates, midnight splits and daylight saving transitions. The calendar checks use synthetic sessions.

## Local setup

Use Node.js 22.13 or newer. From the repository root:

```sh
npm run install:ci
npm run dev
```

Open the URL printed by the development server. The app uses Vinext and React, with a Cloudflare Worker, D1 for structured records, and R2 for uploaded files. For features that use D1, apply the SQL files under [drizzle/](drizzle/) in order to your local D1 database. Use the same local Wrangler state for migrations and preview. The development server provides a local test identity. The production deployment reads identity from ChatGPT Sites and requires its own Site association.

```sh
npm run build
node scripts/test-profile-stats.mjs
```

## Source layout

- [app/](app/) contains the study UI, the authenticated API, and the MCP study-guide route.
- [worker/](worker/) contains the worker entry point.
- [db/](db/) and [drizzle/](drizzle/) hold the data model and migrations.
- [API.md](API.md) documents the API and MCP operations.

This repository contains the application source. The study-room deployment uses its own account records, uploaded PDFs, storage, and platform configuration. The local setup starts with its own data.
