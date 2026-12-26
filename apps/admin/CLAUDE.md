@AGENTS.md

- Customer phones leave the API masked (`maskPhone`). The full number only through `POST /api/customers/[id]/reveal`; every reveal and CSV export is written with `recordAdminAudit` (`src/lib/audit.ts`) before anything is returned.
- Every admin write is recorded by `src/proxy.ts`. A route that changes money settings also records old and new with `recordAdminChange`, before writing.
