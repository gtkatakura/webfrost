<p align="center">
  <a href="https://webfrost.dev"><img src=".github/assets/banner.webp" width="720" alt="WebFrost: an arctic fox asleep on a frozen archive box. Around it, five browser windows show what it keeps: readable text, a PDF, a video, a screenshot and HTML."></a>
</p>

<h3 align="center">
  <a href="https://demo.webfrost.dev/#/snapshots">▶ Try the live demo</a> · <a href="https://webfrost.dev">Read the docs</a>
</h3>
<p align="center">A read-only WebFrost with real pages and a video archived: browse, search, open any format. Nothing to install.</p>

<p align="center">
  <a href="https://github.com/gtkatakura/webfrost/actions/workflows/ci.yml"><img src="https://github.com/gtkatakura/webfrost/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/gtkatakura/webfrost/releases/latest"><img src="https://img.shields.io/github/v/release/gtkatakura/webfrost?color=7cc4ff" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1d64d8" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#what-it-does"><b>What it does</b></a> &nbsp;·&nbsp;
  <a href="#install"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#three-ways-in"><b>Three ways in</b></a> &nbsp;·&nbsp;
  <a href="#agent-skills">Skills</a> &nbsp;·&nbsp;
  <a href="#configuration">Settings</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#why-webfrost">Why</a> &nbsp;·&nbsp;
  <a href="#faq">FAQ</a> &nbsp;·&nbsp;
  <a href="#contributing">Contribute</a> &nbsp;·&nbsp;
  <a href="#license">License</a>
</p>

# WebFrost

**Keep the web pages you care about, on your own machine.** WebFrost archives a URL to every format worth
keeping and lets you search what you saved. Run it from a terminal, a script or a browser.

> WebFrost is young (`0.x`). It works, and it is tested, but the HTTP API, the SDK and the files on disk can
> still change between minor versions. The API is versioned (`/api/v1`), and the [changelog](CHANGELOG.md)
> names every breaking change. See the [roadmap](ROADMAP.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshot-dark.webp">
  <img src=".github/assets/screenshot-light.webp" width="1280" alt="The WebFrost web UI: the snapshot list as cards, each with a screenshot, title, address, status and capture time">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-what-it-does-dark.svg">
  <img src=".github/assets/section-what-it-does-light.svg" alt="What it does: webfrost / WARC · HTML · text · PDF · screenshot · video" width="100%">
</picture>

## What it does

Give WebFrost a URL. It saves the page in up to eight formats and makes the text searchable.

```sh
webfrost add https://example.com
webfrost search "example domain"
```

The first line archives the page and waits until it is done. The second searches the address, title, text and
tags of everything you saved.

| Format | Kept in | What it is |
|---|---|---|
| WARC | `archive.warc` | The server's response and its redirects, in the standard archival format. Images, styles and scripts are not in it. |
| Raw HTML | the database | The HTML the server sent |
| Readable text | the database | Title, byline and article text. Search reads it. |
| PDF | `page.pdf` | The full page, as the browser prints it |
| Screenshot | `screenshot.png` | The full page, cut at 10,000 px |
| Rendered DOM | `dom.html` | The page after its JavaScript ran |
| Self-contained HTML | `singlefile.html` | One file with the styles, fonts and images inside, up to 100 MB of them by default |
| Video or audio | `media/` | On sites [yt-dlp](https://github.com/yt-dlp/yt-dlp) supports: an mp4, up to 1080p by default, or an mp3. Nothing over 500 MB. |

A format that fails keeps its error, and the others are still saved. Every page is fetched as an anonymous
visitor: pages behind a login cannot be archived yet, and are on the [roadmap](ROADMAP.md).

- **Keeps running on its own.** Cron schedules and RSS feeds run inside the server. Jobs survive crashes, and
  visits to one site are spaced out.
- **Safe to put on a network.** API keys, revocable sessions, rate limits, a read-only public mode, and a
  guard that stops archived pages from reaching your internal network.
- **Plain files, no lock-in.** An archive is a folder with one SQLite database and the files next to it.
  PostgreSQL or MySQL for the metadata and an S3-compatible bucket for the files are options, not
  requirements.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-install-dark.svg">
  <img src=".github/assets/section-install-light.svg" alt="Install: webfrost / install.sh · Homebrew · .deb · .rpm · Docker" width="100%">
</picture>

## Install

On macOS and Linux, WebFrost is one file, `webfrost`: the CLI, the server and the web UI.

```sh
curl -fsSL https://webfrost.dev/install.sh | sh
webfrost setup
webfrost doctor
webfrost serve
```

The first line downloads the latest release, checks it against the release's checksums and puts it in
`~/.local/bin`, without `sudo`. `setup` downloads a headless Chromium if you have none. `doctor` says what else
is missing. `serve` runs the server, the web UI and the scheduler: open http://localhost:3000 and create the
admin user.

| With | Command |
|---|---|
| Homebrew | `brew install gtkatakura/tap/webfrost` |
| Debian, Ubuntu | `sudo apt install ./webfrost_<version>_amd64.deb`, from the [latest release](https://github.com/gtkatakura/webfrost/releases/latest) |
| Fedora | `sudo dnf install ./webfrost-<version>-1.x86_64.rpm`, from the [latest release](https://github.com/gtkatakura/webfrost/releases/latest) |

The release has arm64 packages too. Video needs `yt-dlp` and `ffmpeg`, which the binary does not carry. There
is no Windows binary yet, and the Linux ones need glibc: on Windows and Alpine, use Docker. See
[Install](https://webfrost.dev/docs/getting-started/install).

### Docker

The image runs the server, the web UI and the scheduler, on amd64 and arm64. It bundles Chromium, yt-dlp and
ffmpeg, so every format works out of the box:

```sh
curl -fsSLO https://webfrost.dev/compose.yml
[ -f .env ] || echo "SESSION_SECRET=$(openssl rand -hex 32)" > .env
docker compose up -d
```

The first line downloads the Compose file. The second writes the secret that signs login sessions, unless there
is an `.env` already. The third starts the server: open http://localhost:3000 and create the admin user.

The image does not contain the `webfrost` command. For a real deployment (reverse proxy, TLS, backups) see
[Deploy](https://webfrost.dev/docs/guides/deploy).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-three-ways-in-dark.svg">
  <img src=".github/assets/section-three-ways-in-light.svg" alt="Three ways in: webfrost / web UI · CLI · HTTP API" width="100%">
</picture>

## Three ways in

| Way in | What you do there | Reference |
|---|---|---|
| **Web UI** | Dashboard, search with highlights, previews of every format, tags, schedules, imports, failures reviewed by why they failed, and a trash | [Web UI](https://webfrost.dev/docs/reference/web-ui) |
| **CLI** | Archive, import, search and schedule from a terminal, straight against an archive folder, with or without a server | [CLI](https://webfrost.dev/docs/reference/cli) |
| **HTTP API** | Everything the UI does, over REST, with API keys | [REST API](https://webfrost.dev/docs/reference/rest-api) |

```sh
webfrost import bookmarks.html
webfrost schedule add https://example.com --cron "0 * * * *"
```

The first line archives every link of a bookmarks file. `import` also takes OPML, RSS, Atom or a list of URLs,
up to 10,000 at a time by default. The second archives the page again every hour, while `webfrost serve` or
`webfrost schedule worker` is running.

`webfrost login` connects the CLI to a server. `webfrost rescue` then archives on your own machine the pages a
site refused to the server, and sends them to it.

```sh
curl -X POST http://localhost:3000/api/v1/snapshots \
  -H "Authorization: Bearer $WEBFROST_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com"}'
```

This queues the page and answers `202` with the snapshot's id. Create the key in the web UI, under Settings,
API keys.

`@webfrost/sdk`, a typed TypeScript client with no dependencies, lives in [`packages/sdk`](packages/sdk). It is
not on npm yet.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-agent-skills-dark.svg">
  <img src=".github/assets/section-agent-skills-light.svg" alt="Agent skills: webfrost / npx skills add gtkatakura/webfrost" width="100%">
</picture>

## Agent skills

Teach your coding agent (Claude Code, Codex, Cursor and others) to use and run WebFrost with
[skills](https://skills.sh):

```sh
npx skills add gtkatakura/webfrost
```

The repository has two:

| Skill | Use it to |
|---|---|
| [`webfrost`](skills/webfrost/SKILL.md) | Archive pages, search the archive, download formats, import and schedule, from the CLI or the HTTP API |
| [`webfrost-self-host`](skills/webfrost-self-host/SKILL.md) | Install, configure, secure, back up and troubleshoot your own server |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-configuration-dark.svg">
  <img src=".github/assets/section-configuration-light.svg" alt="Configuration: webfrost / WEBFROST_DIR · DATABASE_URL · S3" width="100%">
</picture>

## Configuration

Settings are environment variables. `webfrost serve` needs none of them, and the Docker image needs only
`SESSION_SECRET`.

| Setting | Default | What it does |
|---|---|---|
| `WEBFROST_DIR` | `~/.webfrost`, or `/data` in Docker | Where the archive is: `archive.db` and one folder per snapshot. Use an absolute path. |
| `DATABASE_URL` | SQLite, in `archive.db` | Keeps the metadata and the text on your PostgreSQL or MySQL server instead |
| `WEBFROST_STORAGE_BACKEND` | `filesystem` | `s3` keeps the files in an S3-compatible bucket, set with the `S3_*` variables |
| `WEBFROST_PUBLIC_READ` | `false` | `true` lets anyone browse and search. Only you can archive, delete or change settings. |
| `WEBFROST_CONCURRENCY` | `3` | How many pages are archived at the same time, each with its own Chromium |
| `WEBFROST_DOMAIN_DELAY_MS` | `1000` | Milliseconds between two visits to the same site |

To back up, stop the server and copy the folder, plus the database or the bucket if they are elsewhere. Restore
to the same path: the database points at the files by absolute path.
[Backups](https://webfrost.dev/docs/guides/backups) shows how to do it while the server runs, and
[Configuration](https://webfrost.dev/docs/reference/configuration) lists every setting.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-how-it-works-dark.svg">
  <img src=".github/assets/section-how-it-works-light.svg" alt="How it works: webfrost / one fetch · one browser navigation" width="100%">
</picture>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/diagram-one-visit-dark.svg">
  <img src=".github/assets/diagram-one-visit-light.svg" alt="How WebFrost archives one page. A URL comes from the CLI, the web UI, the HTTP API, an import or a schedule. Step 1 fetches the page once, with at most 5 redirects, 30 seconds and 50 MB. No answer, or a status of 400 or more, ends the snapshot as failed. That one response gives html and readability, stored as text in the database, and warc, stored as archive.warc. Step 2 opens the page once in headless Chromium: it waits for the network to go quiet, scrolls through the page and refuses any further request. That one open page gives page.pdf, thumbnail.webp, screenshot.png, dom.html and singlefile.html, which also downloads the page's styles, fonts and images to put them inside. Step 3 runs yt-dlp, which makes its own requests, only on sites it supports. It gives media/media.mp4, or media.mp3 for audio, media/poster.jpg and media/media-metadata.json. The formats are made at the same time, and a guard lets every request reach public addresses only. The files go to snapshots/&lt;id&gt;/ in the archive folder, or to an S3-compatible bucket. The database, archive.db by default or PostgreSQL or MySQL, also holds one row per format with its size, time or error, and the search index. A format that fails keeps its error and never stops the others. One that worked is enough for the snapshot to be done." width="100%">
</picture>

WebFrost fetches a page once and opens it in the browser once. The WARC, the raw HTML and the readable text come
from the fetch. The PDF, the screenshot, the DOM and the self-contained HTML come from the one open page, so
they all show the same load of it. Two things make more requests: the self-contained HTML downloads the page's
styles, fonts and images to put them inside, and yt-dlp fetches the video on its own.

It all runs as one Bun process with SQLite, or your PostgreSQL or MySQL, plus a headless Chromium while a page
is being archived.

There are no speed numbers against other tools yet. `mise run bench:vs-archivebox` measures time, CPU, memory
and disk against ArchiveBox 0.7.3 on the same pages under Docker, and the results will go to
[BENCHMARKS.md](BENCHMARKS.md) once it has run. That file already has the microbenchmarks, with the machine and
the command for each.

| If you want... | Read |
|---|---|
| Every step, timeout and retry | [Pipeline](https://webfrost.dev/docs/architecture/pipeline) |
| What each format holds, and when it is skipped | [Extractors](https://webfrost.dev/docs/reference/extractors) |
| Where every file is | [Disk layout](https://webfrost.dev/docs/reference/disk-layout) |
| What protects your network and your archive | [Security](https://webfrost.dev/docs/architecture/security) |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-why-webfrost-dark.svg">
  <img src=".github/assets/section-why-webfrost-light.svg" alt="Why WebFrost: webfrost / next to ArchiveBox" width="100%">
</picture>

## Why WebFrost

WebFrost is inspired by [ArchiveBox](https://archivebox.io), the most mature self-hosted web archiver, and owes
it the idea: archive every page in every format worth keeping, on your own machine. It was built for
performance, so that archiving many pages, on a schedule or from a big import, stays light enough for a small
server. It also treats the CLI and the HTTP API as first-class, so it is easy to drive from scripts and other
programs.

| | ArchiveBox | WebFrost |
|---|---|---|
| One page | Each extractor runs on its own, so the page is fetched and rendered several times | One fetch and one browser navigation, shared by the formats |
| Inputs | More: also a browser extension, browser history, Pocket and Pinboard exports | Bookmarks, OPML, RSS, Atom and lists of URLs |
| Pages behind a login | Yes, with cookies or a browser profile | Not yet |
| Real-world use | Years of it | New, `0.x` |

More in [Why WebFrost](https://webfrost.dev/docs/architecture/why-webfrost).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-faq-dark.svg">
  <img src=".github/assets/section-faq-light.svg" alt="FAQ: webfrost / telemetry · failures · size · safety" width="100%">
</picture>

## FAQ

**Does it phone home?** No. WebFrost collects no telemetry and sends nothing anywhere except the pages
you ask it to archive. If you run an OpenTelemetry collector, you can point WebFrost at it and get
traces, metrics and logs in your own tools; it is off unless you configure it. See
[Observability](https://webfrost.dev/docs/guides/observability).

**A page opens in my browser. Why did its snapshot fail?** Usually one of three things: the page is gone
(common in old bookmark files), the site's certificate comes from an authority newer than the runtime's
list of roots, or the site turns away visits from the addresses of hosting providers. The second has a
fix, the third does not depend on WebFrost. See
[Troubleshooting](https://webfrost.dev/docs/guides/troubleshooting#a-page-opens-in-my-browser-but-its-snapshot-fails).

**How much does it need?** A small VPS or a home server is enough for personal use. Lower
`WEBFROST_CONCURRENCY` to run fewer Chromiums at once.

**Can I share my archive?** Yes, read-only, with `WEBFROST_PUBLIC_READ=true`. See
[Public read](https://webfrost.dev/docs/guides/public-read).

**Is it safe to archive any URL?** By default, archived pages cannot reach private addresses through the server or
the browser, and previews run sandboxed. Read [Security](https://webfrost.dev/docs/architecture/security)
before exposing it to other people.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-contributing-dark.svg">
  <img src=".github/assets/section-contributing-light.svg" alt="Contributing: webfrost / mise run ci" width="100%">
</picture>

## Contributing

Bug reports, ideas and pull requests are welcome.

```sh
mise install
mise run setup
mise run dev
mise run ci
```

The first line installs the pinned Bun. The second installs the dependencies and Playwright's Chromium. The
third runs the API on port 3000, without a login, and the UI on port 5173. The last runs lint, types and unit
tests.

[CONTRIBUTING.md](CONTRIBUTING.md) shows what a good pull request looks like and what lives in each package.
Questions go to [Discussions](https://github.com/gtkatakura/webfrost/discussions), and security issues to
[SECURITY.md](SECURITY.md), never to a public issue.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/section-license-dark.svg">
  <img src=".github/assets/section-license-light.svg" alt="License: webfrost / MIT" width="100%">
</picture>

## License

WebFrost is MIT licensed. See [LICENSE](LICENSE).
