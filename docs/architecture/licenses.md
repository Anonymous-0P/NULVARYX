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
| [v86](https://github.com/copy/v86) 0.5.524 | BSD-2-Clause. The runtime preparation script copies the package notice alongside the worker. |

The N mark, path illustrations and interactive diagrams are original vector components. The [homepage globe](../../apps/web/public/earth.svg) plots a dotted orthographic projection of [Natural Earth land polygons](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson). Natural Earth publishes its [map data in the public domain](https://www.naturalearthdata.com/about/terms-of-use/). The browser loads this asset locally. It uses system serif fonts for the italic part of the homepage heading.

Course source files and lab cases are original educational material. The [runtime preparation script](../../scripts/prepare-machines.mjs) obtains [SeaBIOS](https://github.com/copy/v86/tree/3b34a0f/bios) and the [Buildroot Linux 6.8 guest](https://copy.sh/v86/?profile=buildroot6) for local practice. Their binaries stay out of Git. These components include third-party software with separate licenses. Before any redistribution review the exact firmware, kernel, BusyBox and other guest components, source obligations, notices and provenance. A hosted release requires an SBOM, retained notices and binary review. The repository does not assign a license to the owner’s original work.
