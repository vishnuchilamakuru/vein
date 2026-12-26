# Feasibility Report: A Postman-style API Client in Blood

Date: 2026-12-27 · Follows `feasibility-report.md` (DB client) · No product code written.

**Assumptions:** one developer (~30 h/week), Blood-only stack (user decision), macOS arm64 + Linux x86-64 first, Windows later. Blood facts come from its docs as read by a fetch agent; nothing was built or run, so treat them as documented intent. Effort figures are my estimates.

---

## 1. Verdict

**Go-with-changes.** Feasible as a focused, fast, native, file-based API client. Not feasible as a Postman clone (cloud workspaces, mock servers, monitors, scripting sandbox). The two things that decide it: (1) can `pkg/ui` carry a real request/response UI, and (2) can HTTPS be done safely. Both are testable in a 2-week spike.

## 2. Market (Dec 2026)

| Tool | Notes |
|---|---|
| Postman | Incumbent. Free plan reportedly cut to one user in March 2026 (blog sources, conflicting; verify). Pushing teams to alternatives. |
| Bruno | Open source, git-native plain-file collections, Electron. Closest competitor; Pro ~ $6/user/month per G2 listing (unverified). https://www.usebruno.com/ |
| Insomnia | Commercial/open core, ~ $12/user/month per G2 (unverified). |
| Hoppscotch | Open source, web/desktop/CLI, wide protocol support, self-hostable. https://github.com/hoppscotch/hoppscotch |
| Getman, Gostman | Small Rust/Go clients. https://github.com/fzn0x/getman · https://gostman.com/ |

No Blood API client was found by search, but the Blood ecosystem list was only partly retrievable and small repos aren't indexed. Verify on GitHub before committing.

**Differentiators that are credible:** native single binary with instant startup and low memory (Bruno/Postman are Electron); plain-file collections where each request carries markdown notes (runnable docs); strong secret handling (secrets never in files, per-environment keychain refs); a headless CLI runner from the same binary for CI; optional agent/MCP access with per-request approval. "Git-friendly" alone is not a differentiator, Bruno owns that.

## 3. MVP scope

In:
1. Request builder: method, URL, query/path params, headers, body (JSON, raw, x-www-form-urlencoded; multipart if feasible), auth (bearer, basic, API key).
2. Response viewer: status, time, size, headers, pretty-printed searchable body (JSON/XML/HTML/text), raw view, save to file.
3. Collections/folders as plain files (see §6), environments + variables, `{{var}}` templating.
4. History; markdown notes per request.
5. Import Postman v2.1 and OpenAPI 3; "copy as curl".
6. CLI runner (`apiclient run collection/ --env staging`) with simple response assertions (status, JSON path, header, time), JUnit/JSON output.

Deferred: GraphQL, WebSocket, gRPC (Blood has `pkg/grpc`, so a good v1.1), SSE viewer (Blood has `HttpStream`), mock servers, scripting, OAuth2 flows (add auth-code + PKCE in v1.1), team sync, cookies UI.

## 4. Can Blood's `pkg/ui` build this UI?

What the docs say exists (`docs/guide/ui.md`, `pkg/ui/README.md`):

| Need | Blood status | Fit |
|---|---|---|
| Elm-style state model (`draw` + `on`) | Yes, keyed nodes, `ui.Cmds`, headless tests via `FakeShell` | Good |
| Layout | `ui.Box` (Fill/Hug/Fixed, gap, align, pad), `v.grid` with Fixed/Fr/Auto tracks | Good |
| Buttons, tabs, selects, dialogs, menus, popovers, tooltips, toasts, checkboxes, radio, accordions, progress (`ui.kit`) | Listed | Good |
| Scroll + virtual lists | `v.scroll`, `v.list`, `ui.VList` | Good for history, big responses |
| Single-line field with undo/selection/clipboard | `ui.TextField` | Good for URL/header cells |
| Multiline editor (request body, response body) | `v.editor` over `ui.SharedDocument`; `pkg/ui/editor.blood` exists | **Unverified**: selection model, syntax highlighting, search, line numbers |
| Tables (headers, params) | No table widget; compose from `v.grid`/`v.list` | Buildable, extra work |
| Split panes, tree view (collections sidebar), context menus, drag and drop | **Not found in docs** | Build yourself; tree is easy-ish, resizable splits and DnD harder |
| Themes | `ui.Theme.dark()/light`, tokens | Good |
| File dialogs / clipboard | `ui.desktop`, Unsupported on Linux for dialogs | Gap on Linux |
| IME, accessibility, HiDPI | Wayland: no IME; Linux: no screen reader; HiDPI unverified | Gap; acceptable for MVP, a real limitation |
| Maturity evidence | No full UI apps found in the docs read; only a checklist demo, smoke showcase, motion lab (unfetched) | **Risk** |

**Answer:** yes in principle, a Postman-class layout (sidebar tree, tabs, request form, response panel) can be composed from these primitives. The uncertain parts are exactly the hard widgets: the code editor (body + syntax-highlighted JSON response + search), resizable splits, tree view and context menus. Plan to build those as your own reusable component library. Budget: ~6–8 weeks for the widget layer, which is shared with every other tool in §8.

Linux build friction: Clang 19+, Vulkan, wgpu-native v29, Wayland/XCB, FreeType/HarfBuzz/Fontconfig. Packaging for Linux (AppImage/deb) needs care. macOS arm64 only for macOS in practice (Intel is cross-compile only).

## 5. HTTP and TLS: the main technical risk

What `pkg/http` documents: HTTP/1.1 and HTTP/2 clients, streaming bodies and SSE, redirects (max 10, strips sensitive headers cross-origin, refuses HTTPS->HTTP downgrade), retries, default safety (refuses `http://` and private IPs unless `allow_http` / `allow_private_ips`, which an API client must enable).

Gaps and problems for an API client:
- TLS 1.3 is Blood's own (`pkg/tls`), **"early pre-alpha and unaudited; do not use in production"**. An API client sends bearer tokens and production data. Also no mention of custom CA bundles, client certificates (mTLS), or "ignore cert errors" toggle, all common Postman features.
- **No proxy support found** (corporate users need it).
- Multipart upload, automatic cookie attach, and gzip/br decompression: unverified or documented as absent ("no transparent content decompression" under HTTP/2).
- ClientFetch dials IPv4 only; Reactor client pools 64 conns/host.

**Recommendation:** put a `Transport` interface between the app and HTTP.
- **Default transport: libcurl through FFI** (`allow_ffi: true`, link libs per platform). Gives proven TLS (system OpenSSL/SecureTransport), proxies, HTTP/2, HTTP/3 options, mTLS, compression, multipart, cookies. libcurl is not mentioned in Blood's docs, so FFI feasibility is unverified: spike it. libcurl's license (curl license, MIT-like) is permissive.
- Secondary transport: native `pkg/http` for plain HTTP/localhost, tests and later when TLS matures.
- Ship with a visible warning if the native transport is used for HTTPS.

## 6. Storage and sync

- App state (history, UI prefs, recent projects): one SQLite file via `pkg/bsqlite` (Blood-native SQLite, FTS5 mentioned in release notes; unverified maturity) or plain JSON.
- **Collections as plain files** in a project folder, one file per request (TOML/YAML front-matter + markdown notes body), `environments/*.toml`, `.apiclient/` for local-only state. Diffable, reviewable, git-native. Blood has TOML/YAML/JSON packages.
- Secrets: never in files. Environment files hold `secret: true` placeholders; values go in OS keychain via FFI (Security.framework on macOS, libsecret on Linux). Fallback: a gitignored `*.local.toml`.
- Sync: git. No account, no cloud.

## 7. Security and privacy

- No telemetry; no request/response bodies leave the machine. Offline-first.
- Secrets masked in UI and history; redact `Authorization`-class headers in exported history and "copy as curl" (opt-in to include).
- Environment tagging (prod) with banner and confirmation for non-GET requests against a prod-tagged environment.
- Blood-specific: ownership checker is pre-alpha and may accept unsafe programs; a crash/bug in a networking app handling untrusted responses is a risk. Parse untrusted response bodies defensively, cap sizes, and use `std.SecureMap` where keys come from remote input.
- Auto-update: Blood tools don't self-update; design a signed update channel yourself, or rely on package managers (Homebrew tap) for MVP.

## 8. Reuse: other tools on the same foundation

The widget layer (editor, grid, tree, split panes, notes, plain-file projects) is the expensive part and is shared with:
1. Data-file explorer (CSV/JSON/Parquet + SQL via SQLite)
2. DB client (Postgres via `pkg/pg`, SQLite)
3. Redis/KV browser (`pkg/redis`)
4. Log explorer
Build the API client first because its engine is simplest (transport + files) and its UI stress-tests the shared components.

## 9. Effort and risks

| Phase | Weeks (est.) |
|---|---|
| Spike: libcurl FFI HTTPS request, JSON response in `pkg/ui`, save request file | 2 |
| Widget layer: editor w/ JSON highlight + search, tree, splits, key-value tables, tabs | 6–8 |
| Request/response core, environments, templating, auth | 4 |
| Collections/files, history, notes, import (Postman/OpenAPI), copy-as-curl | 4 |
| CLI runner + assertions | 2 |
| Packaging (macOS notarization, Linux deb/AppImage), docs, polish | 3–4 |
| **Total** | **~21–24 weeks (5–6 months)** |

Top risks:
1. **Language churn:** Blood has no compatibility before 1.0; v0.0.24 needed a 135-rule migration. Pin a compiler version per milestone; expect upgrade tax.
2. **Editor widget maturity** and missing split/tree/context-menu/DnD widgets.
3. **TLS/transport:** FFI to libcurl might be awkward (callbacks, memory ownership); fallback is the unaudited native TLS (not recommended).
4. **Upstream won't take PRs**; blocked compiler bugs can't be fixed by you.
5. **Platform reach:** Windows experimental, Linux IME/screen reader gaps, macOS Intel unsupported. Many API-client users are on Windows; this caps the audience.
6. **Market:** Bruno is free, good and git-native; you need a clear reason to switch (speed/size, notes-as-docs, CLI, agent approval).

Licensing: Blood, curl and likely all dependencies are MIT/MIT-like. Choose your own license early (MIT for community, or open-core). Don't copy Bruno code (MIT) without attribution; Postman collection format is documented and free to read.

## 10. Recommendation and first 3 milestones

**Go-with-changes:** build a native, plain-file, notes-first API client with CLI runner; use libcurl transport; treat `pkg/ui` widgets as the main investment.

1. **M0 – Spike (weeks 1–2). Gate:** HTTPS GET/POST through libcurl FFI on macOS + Linux; render pretty JSON in a scrollable `pkg/ui` view with a working text editor for the body; save/load one request file. Fail = fall back to a TUI (`pkg/tui`) version or stop.
2. **M1 – Usable core (weeks 3–12):** widget layer, request builder, response viewer, environments/templating, collections tree, history. Dogfood daily against real APIs.
3. **M2 – Ship beta (weeks 13–24):** notes, imports, copy-as-curl, CLI runner with assertions, keychain secrets, packaging/notarization, Homebrew tap, private beta with 10–15 users.

## Sources
- Blood: https://blood-lang.org/ · https://github.com/anomalyco/blood (docs/guide/ui.md, pkg/ui, pkg/http, docs/guide/ffi.md, SECURITY.md)
- Bruno: https://www.usebruno.com/ · Hoppscotch: https://github.com/hoppscotch/hoppscotch · Getman: https://github.com/fzn0x/getman · Gostman: https://gostman.com/
- Postman alternatives roundup: https://dev.to/devtoolpicks/best-api-testing-tools-for-solo-developers-in-2026-postman-vs-bruno-vs-hoppscotch-vs-insomnia-4916

*Caveats: pricing from blog aggregators and conflicting; Blood details unverified by running code; effort estimates are mine.*
