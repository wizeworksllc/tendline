# Third-party licences

Every open-source part and outside service Tendline uses, with its licence (MSA section 5.4). None of them makes the owner publish Tendline's own code.

Made by `node tooling/checks/src/licenses.mjs --write`. Do not edit by hand: change `OTHER_PARTS` in that file, or the packages. The build fails if a package is missing here or has a licence that is not allowed.

## Licences at a glance

| Kind | Licences | What it asks of Tendline |
| --- | --- | --- |
| Permissive | MIT, MIT-0, ISC, 0BSD, BSD, Apache-2.0, Unlicense, Zlib, PostgreSQL License | Keep the copyright notices. Nothing more |
| File-level copyleft | MPL-2.0, LGPL-3.0 | Changes to those files only would be shared. Tendline uses them unchanged |
| GPL, separate programs | Nominatim, ffmpeg | Nothing for Tendline's code: each runs as its own program, unchanged |
| Data and fonts | ODbL-1.0, CC-BY-4.0, OFL-1.1 | Credit OpenStreetMap on every map; keep the font licence with the fonts |

## Programs and containers

| Part | Where Tendline uses it | Version | Licence | What it asks |
| --- | --- | --- | --- | --- |
| Node.js | Runs every app (image `node:24.16.0-alpine`) | 24.16.0 | MIT | Nothing more |
| Alpine Linux | The operating system in every container image | From the Node.js and Caddy images | Each package its own, mostly GPL-2.0 and MIT | Separate programs; Tendline's code is not affected |
| PostgreSQL | The database (Azure Database for PostgreSQL; `postgres:18` on laptops) | 18 | PostgreSQL License | Nothing more |
| Caddy | The edge: HTTPS, routes, agency domains (`deploy/images/caddy`) | 2.11.9 | Apache-2.0 | Nothing more |
| Coraza for Caddy | The web application firewall inside Caddy (D-30) | 2.6.2 | Apache-2.0 | Nothing more |
| OWASP Core Rule Set | The firewall's rules | The set Coraza ships | Apache-2.0 | Nothing more |
| Valhalla | Road miles between visits (`ghcr.io/valhalla/valhalla-scripted`) | 3.9.3 | MIT | Nothing more |
| OpenTelemetry Collector Contrib | Sends scrubbed traces and metrics on (`otel/opentelemetry-collector-contrib`) | 0.167.0 | Apache-2.0 | Nothing more |
| Nominatim | Address to map point, production only, not running yet (D-27) | To be set at production | GPL-2.0 | Runs as its own program, unchanged. Tendline's code is not affected. Its source is public |
| ffmpeg | Makes training videos play on every phone, in the worker image (Alpine package, with x264) | From Alpine | GPL-2.0-or-later | Runs as its own program, unchanged. Tendline's code is not affected. Its source is public |
| libvips | Resizes uploaded pictures, inside sharp's native part | Bundled with sharp | LGPL-3.0-or-later | Used unchanged as a library; it may be swapped for another build |
| Native builds (Next.js SWC and image optimiser, Rolldown, Lightning CSS, sharp) | The machine-specific part of each package; names change per operating system | With each package | MIT; Lightning CSS MPL-2.0; sharp Apache-2.0 | Used unchanged |
| OpenTofu | Sets up the Azure resources (`deploy/opentofu`); not shipped in the apps | 1.10 or later | MPL-2.0 | Used unchanged |
| Kubernetes (Azure Kubernetes Service) and Kustomize | Runs the containers (`deploy/k8s`) | Azure's | Apache-2.0 | Nothing more |

## Data, fonts and pictures

| Part | Where Tendline uses it | Licence | What it asks |
| --- | --- | --- | --- |
| OpenStreetMap data | Map pictures, Valhalla's roads, Nominatim's addresses | ODbL-1.0 | The credit "© OpenStreetMap contributors" on every map. It is in the code (`OSM_CREDIT` in `@tendline/adapter-map`), and a test fails without it |
| Protomaps basemap | Production map pictures: one PMTiles file in our storage (D-47) | Data ODbL-1.0 (from OpenStreetMap); style BSD-3-Clause | The OpenStreetMap credit above |
| Fonts: DM Sans, DM Mono, Nunito | Every app, served from the app itself (D-122) | OFL-1.1 | Keep the licence with the files. Fontsource ships it |
| Can I use (caniuse-lite) | Browser data used when the apps are built | CC-BY-4.0 | Credit in this list |
| Stock photos | Agency websites and tendline.app (D-51) | Each photo its own (CC0, public domain or paid) | Credits on each site's Photo credits page |

## Outside services

Not open source. Used over the network.

| Service | What for | Who pays | Business associate agreement |
| --- | --- | --- | --- |
| Microsoft Azure | Hosting, database, storage, vault, and email (Azure Communication Services) | T&K, in its own subscription | Yes, Microsoft's BAA with T&K |
| Text message provider | Portal sign-in codes and reminders | T&K chooses it and holds the account (D-123) | Yes, T&K signs it |
| Cloudflare | DNS for tendline.app | Whoever holds the domain | No: sees no client data |
| WizeLens | Monitoring. Optional: any OpenTelemetry tool can replace it | $29 a month, if T&K keeps it | Gets scrubbed data only; covered by the WizeWorks BAA |
| Google Calendar, Microsoft 365 | Calendar add-on only (CAL, D-86) | Each person's own account | No: an event names no client |
| OpenFreeMap | Map pictures on dev and staging only (made-up data) | Free | No: never used with real data |

## Every package (179)

The npm packages the apps run, from `pnpm licenses list --prod`. Native builds per operating system are in the programs table.

| Licence | Packages |
| --- | --- |
| MIT | 119 |
| Apache-2.0 | 28 |
| ISC | 14 |
| BSD-3-Clause | 6 |
| OFL-1.1 | 3 |
| BSD-2-Clause | 2 |
| (MIT OR Apache-2.0) | 1 |
| CC-BY-4.0 | 1 |
| MPL-2.0 | 1 |
| MIT-0 | 1 |
| (MIT AND Zlib) | 1 |
| Unlicense | 1 |
| 0BSD | 1 |

| Package | Version | Licence | Home page |
| --- | --- | --- | --- |
| @babel/runtime | 8.1.5 | MIT | https://babel.dev/docs/en/next/babel-runtime |
| @base-ui/react | 1.9.0 | MIT | https://base-ui.com |
| @base-ui/utils | 0.5.0 | MIT | https://github.com/mui/base-ui#readme |
| @better-auth/core | 1.7.30 | MIT | https://www.better-auth.com |
| @better-auth/drizzle-adapter | 1.7.30 | MIT | https://www.better-auth.com/docs/adapters/drizzle |
| @better-auth/kysely-adapter | 1.7.30 | MIT | https://www.better-auth.com/docs/adapters/kysely |
| @better-auth/memory-adapter | 1.7.30 | MIT | https://www.better-auth.com |
| @better-auth/mongo-adapter | 1.7.30 | MIT | https://www.better-auth.com/docs/adapters/mongodb |
| @better-auth/prisma-adapter | 1.7.30 | MIT | https://www.better-auth.com/docs/adapters/prisma |
| @better-auth/telemetry | 1.7.30 | MIT | https://www.better-auth.com |
| @better-auth/utils | 0.5.2 | MIT | https://github.com/better-auth/utils#readme |
| @better-fetch/fetch | 1.3.3 | MIT | https://github.com/better-auth/better-fetch#readme |
| @floating-ui/core | 1.8.0 | MIT | https://floating-ui.com |
| @floating-ui/dom | 1.8.0 | MIT | https://floating-ui.com |
| @floating-ui/react-dom | 2.1.9 | MIT | https://floating-ui.com/docs/react-dom |
| @floating-ui/utils | 0.2.12 | MIT | https://floating-ui.com |
| @fontsource/dm-mono | 5.3.1 | OFL-1.1 | https://fontsource.org/fonts/dm-mono |
| @fontsource/dm-sans | 5.3.1 | OFL-1.1 | https://fontsource.org/fonts/dm-sans |
| @fontsource/nunito | 5.3.1 | OFL-1.1 | https://fontsource.org/fonts/nunito |
| @hono/node-server | 1.19.19 | MIT | https://github.com/honojs/node-server |
| @img/colour | 1.1.0 | MIT | https://github.com/lovell/colour#readme |
| @jridgewell/resolve-uri | 3.1.3 | MIT | https://github.com/jridgewell/resolve-uri#readme |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | https://github.com/jridgewell/sourcemaps/tree/main/packages/sourcemap-codec |
| @jridgewell/trace-mapping | 0.3.31 | MIT | https://github.com/jridgewell/sourcemaps/tree/main/packages/trace-mapping |
| @mapbox/jsonlint-lines-primitives | 2.0.3 | MIT | https://github.com/mapbox/jsonlint#readme |
| @mapbox/point-geometry | 1.1.0 | ISC | https://github.com/mapbox/point-geometry |
| @mapbox/tiny-sdf | 2.3.0 | BSD-2-Clause | https://github.com/mapbox/tiny-sdf#readme |
| @mapbox/unitbezier | 0.0.1, 1.0.0 | BSD-2-Clause | https://github.com/mapbox/unitbezier |
| @mapbox/vector-tile | 2.0.5 | BSD-3-Clause | https://github.com/mapbox/vector-tile-js#readme |
| @mapbox/whoots-js | 3.1.0 | ISC | https://github.com/mapbox/whoots-js#readme |
| @maplibre/geojson-vt | 6.3.3 | ISC | https://github.com/maplibre/geojson-vt#readme |
| @maplibre/maplibre-gl-style-spec | 24.10.0 | ISC | https://maplibre.org/maplibre-style-spec/ |
| @maplibre/mlt | 1.4.0 | (MIT OR Apache-2.0) | https://github.com/maplibre/maplibre-tile-spec/#readme |
| @maplibre/vt-pbf | 4.3.4 | MIT | https://github.com/maplibre/vt-pbf#readme |
| @next/env | 16.5.1 | MIT | https://github.com/vercel/next.js#readme |
| @next/safe-image-optimization | 0.0.5 | MIT | https://github.com/vercel-labs/next-safe-image-optimization#readme |
| @noble/ciphers | 2.5.0 | MIT | https://paulmillr.com/noble/ |
| @noble/hashes | 2.5.0 | MIT | https://paulmillr.com/noble/ |
| @opentelemetry/api | 1.10.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/api |
| @opentelemetry/api-config | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/api-config |
| @opentelemetry/context-async-hooks | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/opentelemetry-context-async-hooks |
| @opentelemetry/core | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/opentelemetry-core |
| @opentelemetry/exporter-metrics-otlp-http | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/opentelemetry-exporter-metrics-otlp-http |
| @opentelemetry/exporter-trace-otlp-http | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/exporter-trace-otlp-http |
| @opentelemetry/instrumentation | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/opentelemetry-instrumentation |
| @opentelemetry/instrumentation-http | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/opentelemetry-instrumentation-http |
| @opentelemetry/instrumentation-undici | 0.36.1 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js-contrib/tree/main/packages/instrumentation-undici#readme |
| @opentelemetry/otlp-exporter-base | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/otlp-exporter-base |
| @opentelemetry/otlp-transformer | 0.302.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/experimental/packages/otlp-transformer |
| @opentelemetry/resources | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/opentelemetry-resources |
| @opentelemetry/sdk-logs | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/sdk-logs |
| @opentelemetry/sdk-metrics | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/sdk-metrics |
| @opentelemetry/sdk-trace | 3.1.2 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/packages/sdk-trace |
| @opentelemetry/semantic-conventions | 1.45.0 | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-js/tree/main/semantic-conventions |
| @oxc-project/types | 0.161.0 | MIT | https://oxc.rs |
| @pdf-lib/standard-fonts | 1.0.0 | MIT | https://github.com/Hopding/standard-fonts |
| @pdf-lib/upng | 1.0.1 | MIT | https://github.com/Hopding/upng#readme |
| @playwright/test | 1.66.0 | Apache-2.0 | https://playwright.dev |
| @rolldown/pluginutils | 1.1.2 | MIT | https://github.com/rolldown/plugins/tree/main/packages/pluginutils#readme |
| @standard-schema/spec | 1.1.0 | MIT | https://standardschema.dev |
| @swc/helpers | 0.5.24 | Apache-2.0 | https://swc.rs |
| @types/chai | 5.2.3 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/chai |
| @types/deep-eql | 4.0.2 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/deep-eql |
| @types/estree | 1.0.11 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/estree |
| @types/geojson | 7946.0.16 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/geojson |
| @types/node | 26.6.11 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node |
| @types/pg | 8.15.6 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/pg |
| @types/react | 19.3.3 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react |
| @vitest/mocker | 5.1.2 | MIT | https://github.com/vitest-dev/vitest/tree/main/packages/mocker |
| @vitest/spy | 5.1.2 | MIT | https://vitest.dev/api/mock |
| @wizeworks/lens-browser | 1.0.0-rc.2 | MIT | https://github.com/wizeworksllc/wizelens#readme |
| @wizeworks/lens-core | 1.0.0-rc.2 | MIT | https://github.com/wizeworksllc/wizelens#readme |
| @wizeworks/lens-react | 1.0.0-rc.2 | MIT | https://github.com/wizeworksllc/wizelens#readme |
| @wizeworks/silicaui | 0.62.0 | MIT | https://silicaui.com |
| @wizeworks/silicaui-builder | 0.62.0 | MIT | https://silicaui.com |
| @wizeworks/silicaui-charts | 0.62.0 | MIT | https://silicaui.com |
| @wizeworks/silicaui-html | 0.62.0 | MIT | https://silicaui.com |
| @wizeworks/silicaui-panels | 0.62.0 | MIT | https://silicaui.com |
| @wizeworks/silicaui-react | 0.62.0 | MIT | https://silicaui.com |
| assertion-error | 2.0.1 | MIT | https://github.com/chaijs/assertion-error#readme |
| baseline-browser-mapping | 2.11.43 | Apache-2.0 | https://github.com/web-platform-dx/baseline-browser-mapping#readme |
| better-auth | 1.7.30 | MIT | https://better-auth.com |
| better-call | 1.4.6 | MIT | https://github.com/better-auth/better-call#readme |
| caniuse-lite | 1.0.30001832 | CC-BY-4.0 | https://github.com/browserslist/caniuse-lite#readme |
| chai | 6.3.0 | MIT | http://chaijs.com |
| cjs-module-lexer | 2.3.0 | MIT | https://github.com/nodejs/cjs-module-lexer#readme |
| client-only | 0.0.1 | MIT | https://reactjs.org/ |
| csstype | 3.2.4 | MIT | https://github.com/frenic/csstype#readme |
| debug | 4.4.3 | MIT | https://github.com/debug-js/debug#readme |
| defu | 6.1.7 | MIT | https://github.com/unjs/defu#readme |
| detect-libc | 2.1.2 | Apache-2.0 | https://github.com/lovell/detect-libc#readme |
| drizzle-orm | 0.45.4 | Apache-2.0 | https://orm.drizzle.team |
| earcut | 3.2.4 | ISC | https://github.com/mapbox/earcut#readme |
| echarts | 5.6.0 | Apache-2.0 | https://echarts.apache.org |
| es-module-lexer | 2.3.2, 3.0.5 | MIT | https://github.com/guybedford/es-module-lexer#readme |
| estree-walker | 3.0.3 | MIT | https://github.com/Rich-Harris/estree-walker#readme |
| expect-type | 1.4.0 | Apache-2.0 | https://github.com/mmkal/expect-type#readme |
| fdir | 6.5.0 | MIT | https://github.com/thecodrr/fdir#readme |
| fflate | 0.8.4 | MIT | https://101arrowz.github.io/fflate |
| forwarded-parse | 2.2.0 | MIT | https://github.com/lpinca/forwarded-parse |
| gl-matrix | 3.4.4 | MIT | http://glmatrix.net |
| hono | 4.13.24 | MIT | https://hono.dev |
| import-in-the-middle | 3.7.1 | Apache-2.0 | https://github.com/nodejs/import-in-the-middle#readme |
| jiti | 2.7.0 | MIT | https://github.com/unjs/jiti#readme |
| jose | 6.3.1 | MIT | https://github.com/panva/jose |
| json-stringify-pretty-compact | 4.0.0 | MIT | https://github.com/lydell/json-stringify-pretty-compact#readme |
| jsqr | 1.4.0 | Apache-2.0 | https://github.com/cozmo/jsQR#readme |
| kdbush | 4.1.0 | ISC | https://github.com/mourner/kdbush#readme |
| kysely | 0.29.9 | MIT | https://kysely.dev |
| lightningcss | 1.33.0 | MPL-2.0 | https://github.com/parcel-bundler/lightningcss#readme |
| lucide-react | 1.89.0 | ISC | https://lucide.dev |
| magic-string | 1.4.5 | MIT | https://github.com/Rich-Harris/magic-string#readme |
| maplibre-gl | 5.24.1 | BSD-3-Clause | https://maplibre.org/ |
| minimist | 1.2.8 | MIT | https://github.com/minimistjs/minimist |
| module-details-from-path | 1.0.4 | MIT | https://github.com/watson/module-details-from-path#readme |
| ms | 2.1.3 | MIT | https://github.com/vercel/ms#readme |
| murmurhash-js | 1.0.0 | MIT | https://github.com/mikolalysenko/murmurhash-js#readme |
| nanoid | 3.3.20 | MIT | https://github.com/ai/nanoid#readme |
| nanostores | 1.5.5 | MIT | https://github.com/nanostores/nanostores#readme |
| napi-windows-process-start-time | 0.1.0 | MIT | https://github.com/sapphi-red/napi-windows-process-start-time#readme |
| next | 16.5.1 | MIT | https://nextjs.org |
| nodemailer | 7.0.13 | MIT-0 | https://nodemailer.com/ |
| obug | 3.0.0 | MIT | https://github.com/sxzz/obug#readme |
| pako | 1.0.11 | (MIT AND Zlib) | https://github.com/nodeca/pako |
| pbf | 4.0.2, 5.2.1 | BSD-3-Clause | https://github.com/mapbox/pbf |
| pdf-lib | 1.17.1 | MIT | https://pdf-lib.js.org |
| pg | 8.23.1 | MIT | https://github.com/brianc/node-postgres |
| pg-cloudflare | 1.4.1 | MIT | https://github.com/brianc/node-postgres#readme |
| pg-connection-string | 2.14.1 | MIT | https://github.com/brianc/node-postgres/tree/master/packages/pg-connection-string |
| pg-int8 | 1.0.1 | ISC | https://github.com/charmander/pg-int8#readme |
| pg-pool | 3.14.0 | MIT | https://github.com/brianc/node-postgres/tree/master/packages/pg-pool#readme |
| pg-protocol | 1.16.1 | MIT | https://github.com/brianc/node-postgres#readme |
| pg-types | 2.2.0 | MIT | https://github.com/brianc/node-pg-types |
| pgpass | 1.0.5 | MIT | https://github.com/hoegaarden/pgpass#readme |
| picocolors | 1.1.1 | ISC | https://github.com/alexeyraspopov/picocolors#readme |
| picomatch | 4.0.7 | MIT | https://github.com/micromatch/picomatch |
| playwright | 1.66.0 | Apache-2.0 | https://playwright.dev |
| playwright-core | 1.66.0 | Apache-2.0 | https://playwright.dev |
| pmtiles | 4.5.0 | BSD-3-Clause | https://github.com/protomaps/pmtiles |
| postcss | 8.5.23, 8.5.34 | MIT | https://postcss.org/ |
| postgres | 4.3.0 | Unlicense | https://github.com/porsager/postgres#readme |
| postgres-array | 2.0.0 | MIT | https://github.com/bendrucker/postgres-array#readme |
| postgres-bytea | 1.0.1 | MIT | https://github.com/bendrucker/postgres-bytea#readme |
| postgres-date | 1.0.7 | MIT | https://github.com/bendrucker/postgres-date#readme |
| postgres-interval | 1.2.0 | MIT | https://github.com/bendrucker/postgres-interval#readme |
| potpack | 2.1.0 | ISC | https://mapbox.github.io/potpack/ |
| protocol-buffers-schema | 3.6.1 | MIT | https://github.com/mafintosh/protocol-buffers-schema |
| quickselect | 3.0.0 | ISC | https://github.com/mourner/quickselect#readme |
| react | 19.3.1 | MIT | https://react.dev/ |
| react-dom | 19.3.1 | MIT | https://react.dev/ |
| react-resizable-panels | 2.1.9 | MIT | https://github.com/bvaughn/react-resizable-panels#readme |
| require-in-the-middle | 8.0.1 | MIT | https://github.com/nodejs/require-in-the-middle#readme |
| reselect | 5.3.0 | MIT | https://github.com/reduxjs/reselect#readme |
| resolve-protobuf-schema | 2.1.0 | MIT | https://github.com/mafintosh/resolve-protobuf-schema |
| rolldown | 1.4.0 | MIT | https://rolldown.rs/ |
| rou3 | 0.9.2 | MIT | https://github.com/h3js/rou3#readme |
| scheduler | 0.28.0 | MIT | https://react.dev/ |
| semver | 7.8.6 | ISC | https://github.com/npm/node-semver#readme |
| set-cookie-parser | 3.2.3 | MIT | https://github.com/nfriedly/set-cookie-parser |
| sharp | 0.35.6 | Apache-2.0 | https://sharp.pixelplumbing.com |
| source-map-js | 1.3.0 | BSD-3-Clause | https://github.com/7rulnik/source-map-js |
| split2 | 4.2.0 | ISC | https://github.com/mcollina/split2#readme |
| std-env | 4.3.0 | MIT | https://github.com/unjs/std-env#readme |
| styled-jsx | 5.1.6 | MIT | https://github.com/vercel/styled-jsx#readme |
| tailwindcss | 4.3.5 | MIT | https://tailwindcss.com |
| tinybench | 6.2.5 | MIT | https://github.com/tinylibs/tinybench#readme |
| tinyexec | 1.5.1 | MIT | https://github.com/tinylibs/tinyexec#readme |
| tinyglobby | 0.2.17 | MIT | https://superchupu.dev/tinyglobby |
| tinyqueue | 3.0.0 | ISC | https://github.com/mourner/tinyqueue |
| tslib | 1.14.1, 2.3.0 | 0BSD | https://www.typescriptlang.org/ |
| undici-types | 8.9.0 | MIT | https://undici.nodejs.org |
| uqr | 0.1.3 | MIT | https://github.com/unjs/uqr#readme |
| use-sync-external-store | 1.7.0 | MIT | https://github.com/react/react#readme |
| vite | 8.4.2 | MIT | https://vite.dev |
| vitest | 5.1.2 | MIT | https://vitest.dev |
| why-is-node-running | 3.2.1 | MIT | https://github.com/mafintosh/why-is-node-running |
| xtend | 4.0.2 | MIT | https://github.com/Raynos/xtend |
| zod | 4.6.7 | MIT | https://zod.dev |
| zrender | 5.6.1 | BSD-3-Clause | https://github.com/ecomfe/zrender#readme |
