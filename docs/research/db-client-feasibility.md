# Feasibility Report: A DBeaver-like Database Client

Date: 2026-12-27 · Standalone study · No product code written.

**Assumptions:** one developer, ~30 h/week; desktop-first (macOS + Windows + Linux); personal/prosumer users first; open-core or paid-indie is open; the "gap" must be earned, not assumed. Effort figures are my estimates, not measured. Market facts come from web search and are cited in §7; where sources conflicted I say so.

---

## 1. Product scope

| | (a) Full DBeaver-style | (b) Query + notes + saved connections |
|---|---|---|
| Includes | Schema browser, data editor, ER diagrams, import/export, admin tools, many engines | SQL editor, result grid, saved queries, notes, connections, projects, history, export |
| Effort | 3–5+ person-years to be competitive | 4–6 months solo to a solid MVP |
| Differentiation | None: DBeaver has had ~15 years' head start | Possible: workflow around queries and knowledge |

**Recommendation: (b), plus a read-only schema tree.** MVP scope:
- Connections (Postgres, MySQL/MariaDB, SQLite) with SSH tunnel and SSL.
- SQL editor with tabs, schema-aware autocomplete, formatting.
- Virtualized result grid (read-only), export CSV/JSON.
- Saved queries (folders, tags), markdown notes attached to queries/connections/projects, query history, projects/workspaces.
- Safety: read-only mode, destructive-statement confirmation.

Explicitly deferred: editable data grid, ER diagrams, import, Excel, non-SQL engines, team sync.

## 2. Platform options

| Option | Bundle | Driver access | Security | Updates | Dev effort |
|---|---|---|---|---|---|
| **Electron** | ~100–300 MB installers | Node drivers (`pg`, `mysql2`, `better-sqlite3`, `tedious`, `mongodb`, `redis`); native modules need per-OS rebuilds | Large attack surface; needs strict contextIsolation, no remote content. Keychain via `keytar`/`safeStorage` | Mature (electron-updater, signed) | Lowest; one language (TS) |
| **Tauri 2** | ~10–60 MB (reports vary) | Rust crates (`sqlx`, `tokio-postgres`, `rusqlite`, `mysql_async`, `tiberius`, `mongodb`, `redis`) | Smaller surface, capability-based permissions; OS keychain via `keyring` crate | Built-in signed updater | Medium; Rust backend + TS UI; WebView differences (WebKitGTK on Linux is the weak spot) |
| Native (Swift/WPF/Qt) | Small | Per-platform bindings | Best | Per-platform | Highest; one codebase per OS (or Qt/C++ with a weak editor story) |
| Web + local agent | Small UI, agent binary | Agent holds drivers | Local HTTP server is a risk (CSRF/DNS-rebinding, auth) | Easy for UI, agent still needs updating | Medium; awkward UX |
| TUI | Tiny | Any (Go/Rust) | Good | Package managers | Medium; no rich grid/notes; narrow audience |

Sources report Tauri installers roughly 10× smaller than Electron but memory gaps much smaller and disputed; treat numbers as indicative.

**Recommendation: Tauri 2** (Rust core for drivers, streaming, crypto; React/Svelte + CodeMirror 6 or Monaco UI). Rationale: a DB client's hot path (streaming rows, many connections) suits Rust, the credential/security story is better, and the small installer is a visible selling point. **Fallback:** if Linux WebKitGTK rendering or Rust velocity hurts, switch to Electron; the UI layer is reusable (the Rust code is not).

## 3. Database support and effort

| Engine | Phase | Driver (Tauri/Rust) | Effort | Notes |
|---|---|---|---|---|
| PostgreSQL | MVP | `tokio-postgres` (better for dynamic queries than `sqlx` compile-time features) | Baseline (1×) | Type mapping (arrays, jsonb, numeric, intervals) is the long tail |
| MySQL/MariaDB | MVP | `mysql_async` | 0.7× | Auth plugins, MariaDB divergences |
| SQLite | MVP | `rusqlite` (bundled) | 0.4× | Local files, trivial; good for dogfooding |
| SQL Server | v1.x | `tiberius` | 1× | TDS, Windows auth awkward off-Windows. Azure Data Studio's end of support (Feb 2026) leaves demand |
| MongoDB | v2 | official `mongodb` crate | 2× | Different UX (documents, JSON editor, no SQL) |
| Redis | v2 | `redis` crate | 1× | Key browser, not a query editor |
| Oracle | Later/likely never | OCI client or ODPI-C; Rust support is thin; JDBC thin driver needs a JVM | 2–3× | Licensing and installer pain; DBeaver covers it via JDBC |

Electron alternative: Node drivers are plentiful and fast to integrate; Oracle (`oracledb` thin mode) is available there. A JDBC-bridge (JVM sidecar) would give broad coverage but kills the lightweight story. Don't.

## 4. Key features and difficulty

| Feature | Difficulty | Approach / risk |
|---|---|---|
| SQL editor | Medium | CodeMirror 6 (lighter, mobile-friendly) or Monaco (richer, heavier ~MBs). Pick CodeMirror 6 + `@codemirror/lang-sql`. |
| Autocomplete | Med–High | Start with schema-aware keyword/table/column completion from the introspection cache; real parsing of aliases/CTEs is the hard part (use `sql-parser`/tree-sitter, accept imperfect). |
| Formatting | Low | `sql-formatter` library |
| Result grid, large sets | **High** | Stream from Rust in batches over IPC (channels), virtualized rendering (canvas or row virtualization), cap in-memory rows, server-side cursors/`LIMIT` paging, cancel query. IPC serialization cost is the bottleneck; use Arrow-like columnar chunks or compact JSON. |
| Schema introspection | Medium | `information_schema`/catalog queries per engine; cache; lazy tree loading |
| Saved queries/folders/tags | Low | SQLite tables, FTS5 search |
| Notes (markdown) | Low–Med | CodeMirror + markdown preview; link to queries/connections |
| Projects/workspaces | Low | Grouping entity owning connections, queries, notes |
| Query history | Low | Log SQL (locally only), timing, row count; retention setting |
| Export CSV/JSON | Low | Streamed writes. Excel: Medium (`rust_xlsxwriter`), defer |
| SSH tunnels | Medium | `russh` crate; key/agent/passphrase/known_hosts handling, jump hosts. Frequent source of bugs |
| SSL/TLS | Medium | Per-engine cert options (CA, client cert, verify modes); `rustls` vs native-tls differences |
| Cancel/timeouts, multi-statement scripts, transactions | Medium | Easy to get subtly wrong; needs real testing |

## 5. Security

- **Credentials:** OS keychain (macOS Keychain, Windows Credential Manager, libsecret) via `keyring`; the app DB stores only a reference. Note DBeaver Community relies only on OS storage and gates master-password features to PRO, so an optional master-password vault is a cheap differentiator.
- **Encryption at rest:** keychain-protected key encrypting secrets in the app DB; optionally SQLCipher for the whole store (adds a build dependency). For exported/shared project files, never include secrets; use placeholders.
- **Read-only mode:** per-connection; enforce at the session level (`SET TRANSACTION READ ONLY`, `default_transaction_read_only`, SQLite `query_only`) plus a client-side statement check. Client-side parsing alone is bypassable, so treat it as a UX guard, not a guarantee.
- **Destructive confirmation:** detect `DROP/TRUNCATE/DELETE|UPDATE without WHERE`, per-connection "production" tag with colour banner and typed confirmation.
- **Privacy:** no telemetry of query text, ever; if telemetry exists at all, opt-in, counts only; publish this as a promise. Offline-first, no account.
- **App hardening:** Tauri capability allow-list, CSP, no remote content, signed/notarised builds, signed updates.

## 6. Storage and sync

- **App data:** one local SQLite file (connections metadata, queries, notes, history, settings) with versioned migrations; secrets in keychain.
- **Sharing:** optional **project folder on disk** of plain files: `queries/*.sql` (front-matter for tags/connection ref), `notes/*.md`, `connections.json` (no secrets, name refs only). This is git-friendly, diffable, reviewable, and needs no server. SQLite stays as an index/cache rebuilt from files.
- **Sync:** defer; git or any file-sync (Dropbox/iCloud) gives it for free if the format is file-based. Team features (shared connections with secrets) is the paid-tier opportunity later.

## 7. Competitive landscape (as of Dec 2026)

| Tool | Facts found | Implication |
|---|---|---|
| **DBeaver** | Community is free/open source (Apache-style; Wikipedia hedges on GPL parts); latest line 26.x. PRO ~$199/yr per user per aggregator sites (sources conflict: $99–$510 reported). NoSQL, master-password security and support are PRO-only. Java/Eclipse-based, heavy. | The incumbent; strong breadth, weak on lightness/UX and notes |
| **TablePlus** | Native; one-time license about $99 (Basic) with paid updates after year one; team ~$79/seat; limited free tier. | Proves people pay for fast, polished clients |
| **Beekeeper Studio** | Electron; GPLv3 Community Edition (intended for individuals/small business; larger orgs asked to pay), commercial Ultimate with team workspaces, AI shell etc. | Closest open-core model; shows the free-tier/paid-features path |
| **DbGate** | Open-source, cross-platform SQL+NoSQL, also runs in browser (license not confirmed in my results; check repo). | Broad coverage free |
| **Sqlectron** | Open source (MIT per AlternativeTo); described as less active with smaller community. | Lightweight niche is under-served |
| **Azure Data Studio** | Support ended 2026-02-28; Microsoft points to VS Code + MSSQL extension. | Displaced users, SQL Server-heavy; opportunity if SQL Server is supported |
| **Postico 2** | Mac-only Postgres client, paid ($99/device commercial; $69 personal) | Mac niche loves polish |

**Gap/differentiator.** Query tools treat saved SQL as an afterthought. Credible wedge: **a "query notebook" client where queries, notes, connections and projects are first-class, plain-file, git-friendly, local-first and private**, with safety rails for production. This competes on workflow, not engine breadth. Caveat: it is a modest wedge; DBeaver/Beekeeper could add notes folders. Validate with 10–15 target users before committing.

## 8. Effort and risks

**MVP timeline (one dev, ~30 h/week), estimate:**

| Phase | Weeks |
|---|---|
| Foundations (Tauri shell, app DB, keychain, connection manager, Postgres) | 4–5 |
| Editor, tabs, streaming grid, cancel | 5–6 |
| Saved queries/notes/projects/history | 4 |
| MySQL + SQLite, SSH/SSL | 4–5 |
| Export, safety rails, polish, packaging/signing/updater, docs | 4–5 |
| **Total** | **~21–25 weeks (5–6 months)** |

Full DBeaver parity: years; not recommended.

**Main technical risks**
1. Large-result streaming/IPC performance and memory. Prototype first.
2. Autocomplete quality (users compare against DBeaver/JetBrains).
3. SSH/SSL edge cases and per-engine type mapping long tail.
4. Tauri webview inconsistencies (esp. Linux), and Rust learning curve if new to it.
5. Signing/notarisation, auto-update, and Windows/macOS packaging cost (Apple/Microsoft certs, ~$100–300+/yr).
6. Market risk: crowded field, willingness to pay for individuals is limited; support burden for DB-compat bugs.

**Licensing**
- Drivers: Rust crates are MIT/Apache; Postgres/MySQL/SQLite wire protocols are free to implement. MySQL's official Connector/J-style GPL drivers are avoided by using `mysql_async` (MIT/Apache). Oracle OCI/JDBC redistribution has Oracle terms; avoid.
- Don't copy GPL code (Beekeeper CE is GPLv3) if you want a permissive or closed commercial licence; study behaviours only.
- Business model options: (i) closed paid indie app (TablePlus/Postico model), (ii) open-core (Beekeeper model). Open source builds trust for a privacy pitch but invites free forks; decide before writing code because it constrains dependencies (avoid GPL/AGPL deps if going closed).

## 9. Recommendation

**Go, with changes:** build the lighter query + notes + projects client (not a DBeaver clone), conditional on a quick validation of the wedge.

**Proposed stack:** Tauri 2 · Rust core (`tokio-postgres`, `mysql_async`, `rusqlite`, `russh`, `keyring`, `rustls`) · TypeScript + Svelte or React · CodeMirror 6 · `sql-formatter` · app data in SQLite (FTS5) · project folders as plain files · signed updater.

**First 3 milestones**
1. **M0/M1 – Spike & walking skeleton (weeks 1–5):** Tauri app, Postgres connect via keychain-stored credentials, run a query, stream 1M rows into a virtualized grid with cancel. Go/no-go gate: smooth scrolling and bounded memory. Run 10+ user conversations on the notes/projects wedge in parallel.
2. **M2 – Workflow core (weeks 6–14):** editor with tabs and schema autocomplete, saved queries with folders/tags, markdown notes, projects, history, project-folder file format, read-only/production safety rails.
3. **M3 – Breadth & ship (weeks 15–24):** MySQL/MariaDB + SQLite, SSH tunnel + SSL, CSV/JSON export, packaging/signing/auto-update, private beta; then decide SQL Server (the Azure Data Studio gap) vs. Excel/ER-lite for v1.1.

---

## Sources
- DBeaver: [dbeaver.io](https://dbeaver.io/), [Wikipedia](https://en.wikipedia.org/wiki/DBeaver), [pricing aggregator (Toolradar)](https://toolradar.com/tools/dbeaver/pricing), [Lite Edition wiki](https://github.com/dbeaver/dbeaver/wiki/Lite-Edition)
- Beekeeper Studio: [GPL/Ultimate announcement](https://www.beekeeperstudio.io/blog/ultimate-and-gpl), [pricing](https://beekeeperstudio.io/pricing), [open source docs](https://docs.beekeeperstudio.io/support/open-source)
- Azure Data Studio: [Microsoft Learn](https://learn.microsoft.com/en-us/azure-data-studio/whats-happening-azure-data-studio), [devblog](https://devblogs.microsoft.com/azure-sql/azure-data-studio-is-retired-move-your-azure-sql-workflow-to-vs-code-in-10-minutes/)
- TablePlus: [pricing](https://tableplus.com/pricing); Postico 2: [buy page](https://eggerapps.at/postico2/buy.html)
- DbGate: [GitHub](https://github.com/dbgate/dbgate); Sqlectron: [AlternativeTo](https://alternativeto.net/software/sqlectron/)
- Tauri vs Electron: [DEV Community comparison](https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4), [Better Stack](https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/)

*Caveats: prices and some licence details come from third-party aggregators and conflict; verify on vendor pages. Crate/library suggestions and effort estimates come from my own knowledge, not from the searches.*

---

## Addendum (2026-12-27): Blood-only variant and BloodQL

**New competitor:** BloodQL (MIT, Blood language, macOS arm64 + Linux x86-64; Postgres/MySQL/SQLite/ClickHouse; built-in MCP server; ~3 days old, v0.9.15, speed claims self-reported). See https://github.com/UrosNikolic/bloodql and https://bloodql.com/. It covers schema browser, ERD, import/export, dashboards. No saved-queries/notes/projects feature seen, so the notes + projects + plain-file wedge in §7 stays open, but safety rails and MCP-with-approval are now table stakes.

**Blood as the stack (user decision: Blood only).** Facts from https://blood-lang.org/ and https://github.com/anomalyco/blood (via fetch; some unverified):
- v0.0.19 was the first public pre-alpha (2026-12-22); v0.0.24 latest (2026-12-26). MIT, self-hosting, LLVM native + WASM, no GC, ownership checking. 13.4k stars.
- "No backward compatibility before 1.0"; patch releases break things (v0.0.24 needed a 135-rule `blood rewrite` migration). No outside PRs accepted.
- Ownership checker is pre-alpha and can accept unsafe programs. Crypto/TLS (`pkg/tls`) is **unaudited**; upstream advises not using in production.
- Libraries: `pkg/pg` (Postgres), `pkg/bsqlite` (SQLite in Blood), `pkg/redis`, `sql`, `pkg/http`, `pkg/ui` (GPU native windows), `pkg/tui`, FFI/C interop, git, CSV/JSON/YAML/TOML, compress. **No official MySQL/ClickHouse driver found.**
- `pkg/ui` on Linux needs Clang 19+, Vulkan, wgpu-native, Wayland/XCB, FreeType/HarfBuzz/Fontconfig. macOS arm64 tier-1; Windows experimental.

**Impact on the plan**
- Replace Tauri/Rust with Blood + `pkg/ui` (or `pkg/tui` for a lower-risk first cut). Drop the Rust crate list; Postgres + SQLite are the MVP engines. MySQL needs a self-written wire-protocol driver (or FFI to libmysqlclient/libmariadb).
- TLS to remote databases is the main security problem: do not rely on `pkg/tls`. Options: FFI to OpenSSL/libpq, SSH tunnel first, or localhost-only until TLS matures.
- Keychain access needs FFI (Security.framework / libsecret).
- Editor widget, autocomplete and grid must be built on `pkg/ui` (no CodeMirror). Largest effort increase vs the Tauri plan: estimate +8-12 weeks.
- Pin one compiler version per milestone; budget ~1 day per upgrade for breaking changes.
- Windows: not in scope for MVP.
- Revised first milestone: 2-week spike: connect to Postgres via `pkg/pg`, stream 1M rows into a `pkg/ui` virtual grid, save a query + note to `bsqlite`. Go/no-go on API stability and text-editing widget availability.
