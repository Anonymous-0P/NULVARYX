# Component license review

The direct package manifests and installed Python distribution metadata were inspected for the versions in package-lock.json and the Python requirement files. Preserve upstream notices when packaging software. This inventory covers the current foundation and does not replace a transitive distribution or legal review.

| Components | Declared licenses |
| --- | --- |
| Next.js, React, React DOM, Motion, Radix, TanStack Query, Zustand, Tailwind, clsx, tailwind-merge, ESLint, Prettier | MIT |
| Lucide React | ISC, retain its bundled icon notices |
| class-variance-authority, TypeScript, Playwright | Apache-2.0 |
| Geist, Space Grotesk, JetBrains Mono via Fontsource | SIL OFL-1.1 |
| axe-core Playwright integration | MPL-2.0 |
| FastAPI, SQLAlchemy, Alembic, Pydantic Settings, argon2-cffi | MIT |
| Uvicorn | BSD-3-Clause |
| psycopg 3 | LGPL-3.0-only. Keep it replaceable and review the binary wheel’s included libraries and notices before redistribution. |
| email-validator | Unlicense |
| @embedded-postgres/windows-x64 launcher package | MIT. Development-only binary distribution. PostgreSQL itself uses the [PostgreSQL License](https://www.postgresql.org/about/licence/). |

The N mark, network scene, course illustrations and interactive diagrams are original vector components. Course source files are original educational material with primary references. No third-party course, VM, lab image, payload, model weights or music ships here. A hosted release requires an SBOM, retained notices, binary and base-image review and verification of any future model or guest-image redistribution rights. The repository does not assign a license to the owner’s original work.
