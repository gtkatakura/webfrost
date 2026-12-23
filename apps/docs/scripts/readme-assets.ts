/**
 * The README's section cards and diagram, light and dark: run `mise run readme-assets` after changing this
 * file, a README heading, the brand mark or the color tokens. (The fox banner comes from `mise run brand`.)
 *
 * It writes .github/assets/section-<slug>-{light,dark}.svg and diagram-<name>-{light,dark}.svg, or into the
 * directory given with `--out <dir>`. readme-assets.test.ts draws them again and fails when they differ.
 *
 * GitHub shows a README image without its web fonts, so every letter is drawn as an outline. The words are
 * in `aria-label` and `<title>`, the same text as the README's `alt`. Inputs: the site's fonts, the tokens
 * of packages/ui/src/index.css and app/assets/brand/mark.svg. The same inputs always give the same files.
 */
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { type Font, type Glyph, create } from "fontkit";

const docs = resolve(import.meta.dir, "..");
const repo = resolve(docs, "../..");
export const ASSETS_DIR = resolve(repo, ".github/assets");

// ─── Colors ──────────────────────────────────────────────────────────────────

const TOKENS = {
  ground: "bg-app",
  box: "bg-surface",
  tint: "accent-soft",
  edge: "border-strong",
  lattice: "border-default",
  wire: "text-low",
  ink: "text-high",
  soft: "text-mid",
  accent: "accent",
  onAccent: "accent-fg",
} as const;
type Palette = Record<keyof typeof TOKENS, string>;

/** The hex tokens of one block (`:root` or `.dark`) of the web UI's stylesheet. */
function palette(css: string, selector: string): Palette {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`index.css has no ${selector} block`);
  const block = css.slice(start, css.indexOf("}", start));
  const read = (token: string) => {
    const value = new RegExp(`--${token}: (#[0-9a-f]{6});`).exec(block)?.[1];
    if (!value) throw new Error(`index.css has no hex --${token} in ${selector}`);
    return value;
  };
  return Object.fromEntries(
    Object.entries(TOKENS).map(([name, token]) => [name, read(token)]),
  ) as Palette;
}

// ─── Fonts ───────────────────────────────────────────────────────────────────

const FONTS = {
  body: ["plus-jakarta-sans", 450],
  strong: ["plus-jakarta-sans", 650],
  display: ["plus-jakarta-sans", 750],
  mono: ["jetbrains-mono", 450],
  monoStrong: ["jetbrains-mono", 600],
} as const;
type FontName = keyof typeof FONTS;

function loadFonts(): Record<FontName, Font> {
  const load = ([family, weight]: readonly [string, number]) => {
    const pkg = Bun.resolveSync(`@fontsource-variable/${family}/package.json`, docs);
    const file = resolve(dirname(pkg), `files/${family}-latin-wght-normal.woff2`);
    const font = create(readFileSync(file));
    if (!("getVariation" in font)) throw new Error(`${file} is a collection, not one font`);
    return font.getVariation({ wght: weight });
  };
  return Object.fromEntries(
    Object.entries(FONTS).map(([name, spec]) => [name, load(spec)]),
  ) as Record<FontName, Font>;
}

// ─── Canvas ──────────────────────────────────────────────────────────────────

interface TextStyle {
  font: FontName;
  size: number;
  fill: string;
  align?: "start" | "middle" | "end";
  /** Extra space after each letter, in px. */
  tracking?: number;
}

/** Two decimals at most, and never "-0". */
const num = (v: number) => String(Math.round(v * 100) / 100 + 0);

const escapeXml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Ligatures off: a command such as `--json` keeps its two hyphens. */
const FEATURES = { liga: false, clig: false, calt: false };

class Canvas {
  private readonly body: string[] = [];
  private readonly outlines: string[] = [];
  private readonly outlineIds = new Map<string, string | null>();

  constructor(
    private readonly fonts: Record<FontName, Font>,
    private readonly mark: string,
    readonly c: Palette,
    readonly w: number,
    readonly h: number,
    private readonly label: string,
  ) {}

  private layout(text: string, { font, size, tracking = 0 }: TextStyle) {
    const face = this.fonts[font];
    const scale = size / face.unitsPerEm;
    const run = face.layout(text, FEATURES);
    let pen = 0;
    const glyphs = run.glyphs.map((glyph, i) => {
      if (glyph.id === 0) throw new Error(`${font} cannot draw every letter of "${text}"`);
      const x = pen;
      pen += run.positions[i].xAdvance + tracking / scale;
      return { glyph, x };
    });
    return { glyphs, scale, width: pen * scale - (glyphs.length > 0 ? tracking : 0) };
  }

  /** The id of a letter's outline, drawn once per picture; null for a space. */
  private outline(font: FontName, glyph: Glyph): string | null {
    const key = `${font}:${glyph.id}`;
    const known = this.outlineIds.get(key);
    if (known !== undefined) return known;
    const d = glyph.path.toSVG();
    const id = d ? `g${this.outlines.length}` : null;
    if (id) this.outlines.push(`<path id="${id}" d="${d}"/>`);
    this.outlineIds.set(key, id);
    return id;
  }

  measure(text: string, style: TextStyle): number {
    return this.layout(text, style).width;
  }

  /** One line of text; `y` is the baseline. Throws when it does not fit in `max` px. */
  text(text: string, x: number, y: number, style: TextStyle, max = this.w): void {
    const { glyphs, scale, width } = this.layout(text, style);
    if (width > max) {
      throw new Error(`"${text}" is ${Math.ceil(width)} px wide, ${Math.floor(max)} px available`);
    }
    const shift = style.align === "middle" ? width / 2 : style.align === "end" ? width : 0;
    const uses = glyphs.map(({ glyph, x: at }) => {
      const id = this.outline(style.font, glyph);
      return id ? `<use href="#${id}" x="${Math.round(at)}"/>` : "";
    });
    const k = Number(scale.toPrecision(5));
    this.add(
      `<g fill="${style.fill}" transform="translate(${num(x - shift)} ${num(y)}) scale(${k} ${-k})">${uses.join("")}</g>`,
    );
  }

  add(svg: string): void {
    this.body.push(svg);
  }

  box(
    x: number,
    y: number,
    w: number,
    h: number,
    o: { fill?: string; stroke?: string; radius?: number; dash?: boolean } = {},
  ): void {
    const { fill = this.c.box, stroke = this.c.edge, radius = 8, dash = false } = o;
    this.add(
      `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${radius}" fill="${fill}" stroke="${stroke}"${dash ? ' stroke-dasharray="6 5"' : ""}/>`,
    );
  }

  line(d: string, stroke = this.c.wire): void {
    this.add(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.4"/>`);
  }

  /** A horizontal or vertical arrow. */
  arrow(x1: number, y1: number, x2: number, y2: number, color = this.c.wire): void {
    const [ux, uy] = [Math.sign(x2 - x1), Math.sign(y2 - y1)];
    const [bx, by] = [x2 - ux * 8, y2 - uy * 8];
    this.line(`M${num(x1)} ${num(y1)}L${num(bx)} ${num(by)}`, color);
    this.add(
      `<path d="M${num(x2)} ${num(y2)}L${num(bx + uy * 4.5)} ${num(by + ux * 4.5)}L${num(bx - uy * 4.5)} ${num(by - ux * 4.5)}Z" fill="${color}"/>`,
    );
  }

  /** The brand mark, `size` px square. Once per picture: its gradient has one id. */
  brandMark(x: number, y: number, size: number): void {
    this.add(
      this.mark.replace(
        /^<svg[^>]*>/,
        `<svg x="${num(x)}" y="${num(y)}" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none">`,
      ),
    );
  }

  toString(): string {
    const { w, h, c } = this;
    const label = escapeXml(this.label);
    // The ground is a faint lattice of the mark's hexagon.
    const [hexW, hexH] = [72, 124.71];
    const hexagon = `M36 0V41.57M0 62.35L36 41.57L72 62.35M0 62.35V103.92M72 62.35V103.92M0 103.92L36 ${hexH}L72 103.92`;
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">`,
      `<title>${label}</title>`,
      `<defs><pattern id="ice" width="${hexW}" height="${hexH}" patternUnits="userSpaceOnUse"><path d="${hexagon}" fill="none" stroke="${c.lattice}" stroke-opacity="0.55"/></pattern>`,
      `${this.outlines.join("")}</defs>`,
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${c.ground}"/>`,
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="url(#ice)" stroke="${c.edge}"/>`,
      `${this.body.join("")}</svg>\n`,
    ].join("");
  }
}

// ─── Section cards ───────────────────────────────────────────────────────────

interface Picture {
  name: string;
  w: number;
  h: number;
  /** What the picture says, word for word the `alt` in the README. */
  label: string;
  draw: (cv: Canvas) => void;
}

/** One card per `##` of the README: its heading and what the section is about. */
const SECTIONS: [heading: string, crumb: string][] = [
  ["What it does", "WARC · HTML · text · PDF · screenshot · video"],
  ["Install", "install.sh · Homebrew · .deb · .rpm · Docker"],
  ["Three ways in", "web UI · CLI · HTTP API"],
  ["Agent skills", "npx skills add gtkatakura/webfrost"],
  ["Configuration", "WEBFROST_DIR · DATABASE_URL · S3"],
  ["How it works", "one fetch · one browser navigation"],
  ["Why WebFrost", "next to ArchiveBox"],
  ["FAQ", "telemetry · failures · size · safety"],
  ["Contributing", "mise run ci"],
  ["License", "MIT"],
];

const sectionCards: Picture[] = SECTIONS.map(([heading, crumb]) => ({
  name: `section-${heading.toLowerCase().replaceAll(" ", "-")}`,
  w: 960,
  h: 168,
  label: `${heading}: webfrost / ${crumb}`,
  draw(cv) {
    const small: TextStyle = { font: "mono", size: 17, fill: cv.c.soft };
    const text = `webfrost  /  ${crumb}`;
    const left = (cv.w - (28 + 12 + cv.measure(text, small))) / 2;
    cv.brandMark(left, 33, 28);
    cv.text(text, left + 40, 53, small, cv.w - 96);
    cv.text(heading, cv.w / 2, 122, {
      font: "display",
      size: 48,
      fill: cv.c.ink,
      align: "middle",
      tracking: -1,
    });
  },
}));

// ─── The diagram of "How it works" ───────────────────────────────────────────

/** Drawn from packages/core/src: pipeline.ts, extractors/, storage/ and results.ts. */
const oneVisit: Picture = {
  name: "diagram-one-visit",
  w: 1200,
  h: 1046,
  label:
    "How WebFrost archives one page. A URL comes from the CLI, the web UI, the HTTP API, an import or a schedule. " +
    "Step 1 fetches the page once, with at most 5 redirects, 30 seconds and 50 MB. No answer, or a status of 400 or more, ends the snapshot as failed. " +
    "That one response gives html and readability, stored as text in the database, and warc, stored as archive.warc. " +
    "Step 2 opens the page once in headless Chromium: it waits for the network to go quiet, scrolls through the page and refuses any further request. " +
    "That one open page gives page.pdf, thumbnail.webp, screenshot.png, dom.html and singlefile.html, which also downloads the page's styles, fonts and images to put them inside. " +
    "Step 3 runs yt-dlp, which makes its own requests, only on sites it supports. It gives media/media.mp4, or media.mp3 for audio, media/poster.jpg and media/media-metadata.json. " +
    "The formats are made at the same time, and a guard lets every request reach public addresses only. " +
    "The files go to snapshots/<id>/ in the archive folder, or to an S3-compatible bucket. " +
    "The database, archive.db by default or PostgreSQL or MySQL, also holds one row per format with its size, time or error, and the search index. " +
    "A format that fails keeps its error and never stops the others. One that worked is enough for the snapshot to be done.",
  draw(cv) {
    const { c } = cv;
    const body: TextStyle = { font: "body", size: 16, fill: c.soft };
    const mono: TextStyle = { font: "mono", size: 16, fill: c.ink };
    const caps: TextStyle = { font: "monoStrong", size: 14, fill: c.accent, tracking: 1 };

    cv.brandMark(46, 34, 28);
    cv.text("webfrost  /  how it works", 86, 54, { font: "mono", size: 16, fill: c.soft });
    cv.text("One visit, every format.", 48, 108, {
      font: "display",
      size: 38,
      fill: c.ink,
      tracking: -0.8,
    });
    const lede: TextStyle = { ...body, size: 18 };
    cv.text(
      "The page is fetched once and opened in a browser once. Its formats come from those two.",
      48,
      144,
      lede,
    );
    cv.text(
      "Two make more requests: singlefile for the page's assets, and yt-dlp for the video.",
      48,
      170,
      lede,
    );

    // Three columns: the steps, the formats each one gives, and where they are kept.
    const steps = { x: 64, w: 316 };
    const bus = 400;
    const formats = { x: 420, w: 330 };
    const store = { x: 812, w: 340 };
    const row = 38;
    const tile = 32;

    /** Formats of one step, from `y`; returns the y after the last one. */
    const rows = (y: number, list: [name: string, what: string, kept: string][], own = false) => {
      list.forEach(([name, what, kept], i) => {
        const top = y + i * row;
        const mid = top + tile / 2;
        cv.line(`M${bus} ${mid}H${formats.x}`);
        cv.box(formats.x, top, formats.w, tile, {
          radius: 6,
          ...(own ? { fill: c.tint, stroke: c.accent } : {}),
        });
        cv.text(name, formats.x + 12, mid + 5.5, mono);
        const room = formats.w - 24 - cv.measure(name, mono) - 12;
        cv.text(
          what,
          formats.x + formats.w - 12,
          mid + 5.5,
          { ...body, size: 15, align: "end" },
          room,
        );
        cv.arrow(formats.x + formats.w, mid, store.x + 14, mid, own ? c.accent : c.wire);
        cv.text(kept, store.x + 26, mid + 5.5, mono, store.w - 40);
      });
      return y + (list.length - 1) * row + tile;
    };

    const step = (n: number, title: string, lines: string[], top: number, bottom: number) => {
      cv.box(steps.x, top, steps.w, bottom - top);
      cv.add(`<circle cx="${steps.x + 28}" cy="${top + 30}" r="14" fill="${c.accent}"/>`);
      cv.text(String(n), steps.x + 28, top + 36, {
        font: "monoStrong",
        size: 16,
        fill: c.onAccent,
        align: "middle",
      });
      cv.text(title, steps.x + 52, top + 36, { font: "strong", size: 18, fill: c.ink }, 252);
      lines.forEach((l, i) => cv.text(l, steps.x + 16, top + 68 + i * 23, body, steps.w - 28));
    };

    // Heights first: the boxes behind the rows are drawn before them.
    const top = 258;
    const y1 = top + 44; // html, readability
    const databaseEnd = y1 + row + tile + 64;
    const filesTop = databaseEnd + 20;
    const y1b = filesTop + 44; // warc
    const y2 = y1b + tile + 26;
    const y3 = y2 + 4 * row + tile + 26;
    const end = y3 + 2 * row + tile;

    // Where a page comes from.
    cv.box(48, 200, 78, 34, { radius: 17, fill: c.tint, stroke: c.accent });
    cv.text("A URL", 87, 223, { font: "strong", size: 16, fill: c.ink, align: "middle" });
    cv.text("from the CLI, the web UI, the API, an import or a schedule", 140, 223, body);

    cv.box(48, top, 348, end + 16 - top, { fill: "none", stroke: c.wire, radius: 12, dash: true });
    cv.text("GUARD: PUBLIC ADDRESSES ONLY", 64, top + 28, { ...caps, fill: c.soft });
    cv.arrow(87, 234, 87, top, c.accent);

    // Where it is kept.
    cv.box(store.x, top, store.w, databaseEnd - top, { stroke: c.accent, radius: 12 });
    cv.text("DATABASE", store.x + 16, top + 28, caps);
    cv.text("archive.db", store.x + store.w - 16, top + 28, { ...mono, size: 15, align: "end" });
    cv.text("+ one row per format: size, time, error", store.x + 16, databaseEnd - 36, body, 316);
    cv.text("+ the full-text search index", store.x + 16, databaseEnd - 13, body, 316);
    cv.box(store.x, filesTop, store.w, end + 16 - filesTop, { radius: 12 });
    cv.text("FILES", store.x + 16, filesTop + 28, caps);
    cv.text("snapshots/<id>/", store.x + store.w - 16, filesTop + 28, {
      ...mono,
      size: 15,
      align: "end",
    });

    // Step 1: one response.
    const from = (a: number, b: number, mid: number) =>
      cv.line(`M${steps.x + steps.w} ${mid}H${bus}M${bus} ${a}V${b}`);
    from(y1 + tile / 2, y1b + tile / 2, (y1 + y1b + tile) / 2);
    step(
      1,
      "Fetch the page once",
      [
        "One GET with a browser's headers.",
        "At most 5 redirects, 30 s, 50 MB.",
        "",
        "No answer, or a status of 400 or",
        "more: the snapshot fails here.",
      ],
      y1,
      y1b + tile,
    );
    rows(
      y1,
      [
        ["html", "what the server sent", "text"],
        ["readability", "title and article", "text"],
      ],
      true,
    );
    rows(y1b, [["warc", "the raw response", "archive.warc"]]);

    // Step 2: one page load.
    from(y2 + tile / 2, y2 + 4 * row + tile / 2, y2 + 2 * row + tile / 2);
    step(
      2,
      "Open it once in Chromium",
      [
        "One navigation, headless.",
        "Waits for the network to go quiet,",
        "scrolls through the page, then",
        "refuses any further request.",
      ],
      y2,
      y2 + 4 * row + tile,
    );
    cv.arrow(steps.x + 28, y1b + tile, steps.x + 28, y2, c.accent);
    rows(y2, [
      ["pdf", "the full page", "page.pdf"],
      ["thumbnail", "the first screen", "thumbnail.webp"],
      ["screenshot", "the full page", "screenshot.png"],
      ["dom-snapshot", "after JavaScript", "dom.html"],
      ["singlefile", "downloads the assets", "singlefile.html"],
    ]);

    // Step 3: yt-dlp, on its own.
    from(y3 + tile / 2, y3 + 2 * row + tile / 2, y3 + row + tile / 2);
    step(
      3,
      "yt-dlp, for video",
      ["Its own requests, and only on", "sites it supports."],
      y3,
      y3 + 2 * row + tile,
    );
    rows(y3, [
      ["media", "video, or audio", "media/media.mp4"],
      ["media-poster", "a still", "media/poster.jpg"],
      ["media-metadata", "title, length", "media/media-metadata.json"],
    ]);

    // What the picture cannot show.
    const facts: [string, string[]][] = [
      [
        "WHEN A FORMAT FAILS",
        [
          "Its error is kept and the others go",
          "on. One that worked is enough for",
          "the snapshot to be done.",
        ],
      ],
      ["ANOTHER DATABASE", ["PostgreSQL or MySQL instead of", "archive.db, with DATABASE_URL."]],
      ["ANOTHER PLACE FOR FILES", ["An S3-compatible bucket, with the", "same file names."]],
    ];
    const factX = [48, 420, 812];
    facts.forEach(([title, lines], i) => {
      cv.text(title, factX[i], end + 58, caps);
      lines.forEach((l, j) => cv.text(l, factX[i], end + 86 + j * 23, body, 340));
    });
  },
};

export const PICTURES: Picture[] = [...sectionCards, oneVisit];

/** Every picture in both themes: file name → SVG. */
export function render(): Map<string, string> {
  const css = readFileSync(resolve(repo, "packages/ui/src/index.css"), "utf8");
  const mark = readFileSync(resolve(docs, "app/assets/brand/mark.svg"), "utf8")
    .trim()
    .replace(/\n\s*/g, "");
  const fonts = loadFonts();
  const themes = { light: palette(css, ":root"), dark: palette(css, ".dark") };
  const out = new Map<string, string>();
  for (const picture of PICTURES) {
    for (const [theme, colors] of Object.entries(themes)) {
      const cv = new Canvas(fonts, mark, colors, picture.w, picture.h, picture.label);
      picture.draw(cv);
      out.set(`${picture.name}-${theme}.svg`, cv.toString());
    }
  }
  return out;
}

if (import.meta.main) {
  const flag = process.argv.indexOf("--out");
  const dir = flag > 0 ? resolve(process.argv[flag + 1]) : ASSETS_DIR;
  await mkdir(dir, { recursive: true });
  const files = render();
  for (const [name, svg] of files) await Bun.write(resolve(dir, name), svg);
  console.log(`${files.size} README images written to ${dir}`);
}
