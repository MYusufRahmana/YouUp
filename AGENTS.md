# YouUp
Read PRD.md, DESIGN.md, docs/architecture.md and docs/implementation-plan.md before feature work.

- Product: YouUp. Folder name StravaRun may remain.
- Supabase starts empty. Never automatically seed users, sports, activities, dailies, programs, goals or events.
- Do not run remote migrations or reset remote databases without a verified target.
- No public signup; private operations require the verified owner and database enforcement.
- Keep prototipe.html and archives intact. Do not deploy the prototype.
- UI animation never owns business state.
- Offline mutations express desired state with stable operation IDs. Never replay toggle commands.
- Never discard unsynced workout edits because the server version is newer.
- No secrets in source, logs, fixtures or commits.
- In app/: run npm run lint, npm run typecheck, npm test, npm run build and relevant E2E tests.
- Report remote integration and deployment checks that have not actually run.
