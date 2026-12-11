import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CLOUD_STORAGE_KEY,
  DEFAULT_CONFIG,
  DEFAULT_GLASS,
  DEMO_BACKGROUNDS,
  MAX_BG_BYTES,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS,
  SCREEN_PRESETS,
  SNAP_STORAGE_KEY,
  STORAGE_KEY,
  TZ_PRESETS,
  UPLOAD_KEY_STORAGE_KEY,
  type WallpaperConfig,
  clamp,
  cloudWallpaperUrl,
  decodeConfig,
  defaultVariant,
  editUrl,
  encodeConfig,
  formatTz,
  isBgPath,
  isBlobUrl,
  isCloudId,
  isCloudKey,
  isDemoBg,
  isValidVariant,
  normalizeConfig,
  normalizeWidgets,
  num,
  snapFromCenter,
  wallpaperUrl,
} from "./config.ts";
import { DEFAULT_TZ_MINUTES, MAX_TZ_MINUTES, MIN_TZ_MINUTES } from "./time.ts";

const BIRTHDAY = "1990-06-15";
const BLOB_URL = "https://abc123xyz.public.blob.vercel-storage.com/bg/AbCdEfGhIjKlMnOpQrStUv.jpg";
const ORIGIN = "https://life.example";
const ID = "AbCdEfGhIjKlMnOpQrStUv";
const KEY = "0123456789abcdefghijklmnopqrstuv";

const base = (): WallpaperConfig => normalizeConfig({ birthday: BIRTHDAY });
const loose = (v: unknown) => v as Partial<WallpaperConfig>;
const b64url = (json: string) => Buffer.from(json, "utf8").toString("base64url");

describe("clamp", () => {
  it("keeps in-range values and pins the rest to the bounds", () => {
    assert.equal(clamp(5, 0, 10), 5);
    assert.equal(clamp(-1, 0, 10), 0);
    assert.equal(clamp(11, 0, 10), 10);
    assert.equal(clamp(0, 0, 10), 0);
  });
});

describe("num", () => {
  it("keeps a legitimate zero", () => {
    assert.equal(num("0", 5), 0);
    assert.equal(num(0, 5), 0);
  });

  it("falls back on blank or non-numeric input", () => {
    assert.equal(num("", 5), 5);
    assert.equal(num("   ", 5), 5);
    assert.equal(num("abc", 5), 5);
    assert.equal(num(null, 5), 5);
    assert.equal(num(undefined, 5), 5);
    assert.equal(num(true, 5), 5);
    assert.equal(num([], 5), 5);
    assert.equal(num({}, 5), 5);
  });

  it("falls back on non-finite numbers", () => {
    assert.equal(num(NaN, 5), 5);
    assert.equal(num(Infinity, 5), 5);
    assert.equal(num("NaN", 5), 5);
    assert.equal(num("Infinity", 5), 5);
  });

  it("parses numeric strings", () => {
    assert.equal(num("1e3", 5), 1000);
    assert.equal(num("-12.5", 5), -12.5);
    assert.equal(num(" 42 ", 5), 42);
  });
});

describe("normalizeConfig", () => {
  it("turns {} into DEFAULT_CONFIG with fresh nested objects", () => {
    const c = normalizeConfig({});
    assert.deepEqual(c, DEFAULT_CONFIG);
    assert.notEqual(c.glass, DEFAULT_CONFIG.glass);
    assert.notEqual(c.widgets, DEFAULT_CONFIG.widgets);
    assert.notEqual(c.widgets[0], DEFAULT_CONFIG.widgets[0]);
  });

  it("never throws on non-object input", () => {
    for (const v of [null, undefined, 42, "x", true, [], () => {}]) {
      assert.deepEqual(normalizeConfig(loose(v)), DEFAULT_CONFIG);
    }
  });

  it("leaves DEFAULT_CONFIG unchanged", () => {
    assert.deepEqual(normalizeConfig(DEFAULT_CONFIG), DEFAULT_CONFIG);
  });

  it("is idempotent", () => {
    const once = normalizeConfig(loose({ birthday: BIRTHDAY, life: 999, width: 5, tz: 99999, bgScale: 7, glass: { on: 0, x: -3, w: 500 }, widgets: [{ id: "quote" }, { id: "quote" }] }));
    assert.deepEqual(normalizeConfig(once), once);
  });

  it("blanks an invalid birthday", () => {
    assert.equal(normalizeConfig({ birthday: "2023-02-30" }).birthday, "");
    assert.equal(normalizeConfig({ birthday: "9999-99-99" }).birthday, "");
    assert.equal(normalizeConfig(loose({ birthday: 123 })).birthday, "");
    assert.equal(normalizeConfig({ birthday: BIRTHDAY }).birthday, BIRTHDAY);
  });

  it("keeps zeros instead of replacing them with defaults", () => {
    const c = normalizeConfig(loose({
      bgX: 0,
      bgY: 0,
      glass: { x: 0, y: 0, radius: 0, noise: 0 },
      widgets: [{ id: "quote", variant: "card", x: 0, y: 0, z: 0 }],
    }));
    assert.equal(c.bgX, 0);
    assert.equal(c.bgY, 0);
    assert.equal(c.glass.x, 0);
    assert.equal(c.glass.y, 0);
    assert.equal(c.glass.radius, 0);
    assert.equal(c.glass.noise, 0);
    assert.deepEqual(c.widgets, [{ id: "quote", variant: "card", x: 0, y: 0, z: 0, align: "left", size: 1, color: "", opacity: 1 }]);
  });

  it("keeps zeros that arrive as strings", () => {
    const c = normalizeConfig(loose({ tz: "0", bgX: "0", glass: { x: "0", radius: "0" } }));
    assert.equal(c.tz, 0);
    assert.equal(c.bgX, 0);
    assert.equal(c.glass.x, 0);
    assert.equal(c.glass.radius, 0);
  });

  it("clamps out-of-range values", () => {
    const c = normalizeConfig(loose({
      life: 999,
      width: 99999,
      height: 99999,
      bgScale: 10,
      bgX: 150,
      bgY: -5,
      glass: { x: 95, y: -1, w: 200, h: 0, radius: 500, opacity: 5, noise: 2 },
      widgets: [{ id: "quote", x: 100, y: -10 }],
    }));
    assert.equal(c.life, 120);
    assert.equal(c.width, MAX_CANVAS_WIDTH);
    assert.equal(c.height, MAX_CANVAS_HEIGHT);
    assert.equal(c.bgScale, 3);
    assert.equal(c.bgX, 100);
    assert.equal(c.bgY, 0);
    assert.deepEqual(c.glass, { on: false, x: 90, y: 0, w: 100, h: 8, radius: 120, opacity: 0.9, noise: 1 });
    assert.equal(c.widgets[0].x, 100);
    assert.equal(c.widgets[0].y, 0);
  });

  it("clamps from below too", () => {
    const c = normalizeConfig(loose({ life: 0, width: 10, height: 1, bgScale: 0.1, glass: { w: 1, opacity: 0 } }));
    assert.equal(c.life, 1);
    assert.equal(c.width, MIN_CANVAS);
    assert.equal(c.height, MIN_CANVAS);
    assert.equal(c.bgScale, 1);
    assert.equal(c.glass.w, 8);
    assert.equal(c.glass.opacity, 0.05);
  });

  it("rounds life, tz, width and height to integers but not bgScale", () => {
    const c = normalizeConfig(loose({ life: 80.6, tz: 419.6, width: 1170.4, height: 2532.5, bgScale: 1.5 }));
    assert.equal(c.life, 81);
    assert.equal(c.tz, 420);
    assert.equal(c.width, 1170);
    assert.equal(c.height, 2533);
    assert.equal(c.bgScale, 1.5);
  });

  it("falls back to defaults for non-numeric fields", () => {
    const c = normalizeConfig(loose({ life: "abc", width: null, glass: { x: "nope" } }));
    assert.equal(c.life, DEFAULT_CONFIG.life);
    assert.equal(c.width, DEFAULT_CONFIG.width);
    assert.equal(c.glass.x, DEFAULT_GLASS.x);
  });

  describe("tz", () => {
    it("defaults to 420", () => {
      assert.equal(normalizeConfig({}).tz, 420);
      assert.equal(normalizeConfig({}).tz, DEFAULT_TZ_MINUTES);
      assert.equal(normalizeConfig(loose({ tz: "abc" })).tz, 420);
      assert.equal(normalizeConfig(loose({ tz: null })).tz, 420);
    });

    it("clamps to the supported range", () => {
      assert.equal(normalizeConfig({ tz: 9999 }).tz, MAX_TZ_MINUTES);
      assert.equal(normalizeConfig({ tz: -9999 }).tz, MIN_TZ_MINUTES);
    });

    it("keeps GMT+0 and numeric strings", () => {
      assert.equal(normalizeConfig({ tz: 0 }).tz, 0);
      assert.equal(normalizeConfig(loose({ tz: "-300" })).tz, -300);
    });
  });

  describe("glass.on", () => {
    it("defaults to off (the redesigned default layout has no glass)", () => {
      assert.equal(normalizeConfig({}).glass.on, false);
      assert.equal(normalizeConfig(loose({ glass: {} })).glass.on, false);
    });

    it("honours false and coerces other values", () => {
      assert.equal(normalizeConfig(loose({ glass: { on: false } })).glass.on, false);
      assert.equal(normalizeConfig(loose({ glass: { on: 0 } })).glass.on, false);
      assert.equal(normalizeConfig(loose({ glass: { on: 1 } })).glass.on, true);
    });
  });

  describe("bg", () => {
    it("keeps demo ids and Blob URLs", () => {
      assert.equal(normalizeConfig({ bg: "/demo/ember.svg" }).bg, "/demo/ember.svg");
      assert.equal(normalizeConfig({ bg: BLOB_URL }).bg, BLOB_URL);
    });

    it("replaces anything else with the default demo", () => {
      assert.equal(normalizeConfig({ bg: "http://evil.example/x.jpg" }).bg, DEFAULT_CONFIG.bg);
      assert.equal(normalizeConfig({ bg: "" }).bg, DEFAULT_CONFIG.bg);
      assert.equal(normalizeConfig(loose({ bg: 42 })).bg, DEFAULT_CONFIG.bg);
    });
  });

  describe("widgets", () => {
    it("dedupes by id, drops unknown entries, repairs variants and numbers z", () => {
      const widgets = normalizeWidgets([
        { id: "quote", variant: "nope", x: 10, y: 20 },
        { id: "quote", variant: "card", x: 0, y: 0 },
        { id: "bogus", x: 1, y: 1 },
        null,
        "str",
        { id: "gridYear", variant: "months", x: 30, y: 40, z: 9 },
      ]);
      assert.deepEqual(widgets, [
        { id: "quote", variant: "classic", x: 10, y: 20, z: 1, align: "left", size: 1, color: "", opacity: 1 },
        { id: "gridYear", variant: "months", x: 30, y: 40, z: 9, align: "left", size: 1, color: "", opacity: 1 },
      ]);
    });

    it("uses a copy of the default layout when the input is not an array", () => {
      const widgets = normalizeWidgets("x");
      assert.deepEqual(widgets, DEFAULT_CONFIG.widgets);
      assert.notEqual(widgets[0], DEFAULT_CONFIG.widgets[0]);
    });

    it("keeps an empty layout empty", () => {
      assert.deepEqual(normalizeConfig({ widgets: [] }).widgets, []);
    });
  });
});

describe("encodeConfig / decodeConfig", () => {
  it("round-trips a normalized config exactly", () => {
    const cfg = normalizeConfig(loose({
      birthday: BIRTHDAY,
      tz: -300,
      life: 72,
      bg: BLOB_URL,
      bgScale: 2.25,
      bgX: 12,
      bgY: 88,
      glass: { ...DEFAULT_GLASS, on: false, radius: 0, x: 0, opacity: 0.3 },
      widgets: [
        { id: "gridYear", variant: "months", x: 5, y: 60, z: 3 },
        { id: "quote", variant: "italic", x: 0, y: 0, z: 1 },
      ],
    }));
    assert.deepEqual(decodeConfig(encodeConfig(cfg)), cfg);
  });

  it("decode(encode(cfg)) equals normalizeConfig(cfg) for an un-normalized input", () => {
    const raw: WallpaperConfig = {
      ...DEFAULT_CONFIG,
      birthday: BIRTHDAY,
      life: 999,
      width: 5,
      tz: 99999,
      bgScale: 7,
      glass: { ...DEFAULT_GLASS, on: false, radius: 0, x: 0, w: 500 },
      widgets: [
        { id: "quote", variant: "nope", x: 120, y: -4, z: 2, align: "left", size: 1, color: "", opacity: 1 },
        { id: "quote", variant: "card", x: 1, y: 1, z: 3, align: "left", size: 1, color: "", opacity: 1 },
      ],
    };
    assert.deepEqual(decodeConfig(encodeConfig(raw)), normalizeConfig(raw));
  });

  it("normalizes before encoding", () => {
    assert.equal(encodeConfig({ ...base(), life: 999 }), encodeConfig({ ...base(), life: 120 }));
  });

  it("emits URL-safe base64url with no padding", () => {
    assert.match(encodeConfig(base()), /^[A-Za-z0-9_-]+$/);
  });

  it("round-trips glass.on = false", () => {
    const off = { ...base(), glass: { ...DEFAULT_GLASS, on: false } };
    assert.equal(decodeConfig(encodeConfig(off))?.glass.on, false);
  });

  it("returns null for garbage", () => {
    for (const bad of ["", "!!!", "not base64", b64url("nope"), b64url("[1,2]"), b64url("null"), b64url("42"), b64url('"str"'), b64url("{}")]) {
      assert.equal(decodeConfig(bad), null, bad);
    }
  });

  it("returns null without a valid birthday", () => {
    assert.equal(decodeConfig(encodeConfig(DEFAULT_CONFIG)), null);
    assert.equal(decodeConfig(b64url(JSON.stringify({ ...DEFAULT_CONFIG, birthday: "2023-02-30" }))), null);
    assert.equal(decodeConfig(b64url(JSON.stringify({ ...DEFAULT_CONFIG, birthday: 123 }))), null);
    assert.equal(decodeConfig(b64url(JSON.stringify({ life: 80 }))), null);
  });

  it("normalizes a hand-crafted payload", () => {
    const decoded = decodeConfig(b64url(JSON.stringify({ birthday: BIRTHDAY, life: 999, bg: "http://evil.example/x.jpg" })));
    assert.deepEqual(decoded, { ...DEFAULT_CONFIG, birthday: BIRTHDAY, life: 120 });
  });
});

describe("isBgPath", () => {
  it("accepts every demo id", () => {
    for (const d of DEMO_BACKGROUNDS) {
      assert.equal(isBgPath(d.src), true, d.src);
      assert.equal(isDemoBg(d.src), true, d.src);
      assert.equal(isBlobUrl(d.src), false, d.src);
    }
  });

  it("accepts a public Vercel Blob URL", () => {
    assert.equal(isBgPath(BLOB_URL), true);
    assert.equal(isBlobUrl(BLOB_URL), true);
    assert.equal(isDemoBg(BLOB_URL), false);
    assert.equal(isBgPath("HTTPS://ABC.PUBLIC.BLOB.VERCEL-STORAGE.COM/bg/x.jpg"), true);
  });

  it("rejects every other host and scheme", () => {
    for (const bad of [
      "http://evil.example/x.jpg",
      "https://evil.example/x.jpg",
      "data:image/png;base64,AAAA",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "//abc.public.blob.vercel-storage.com/bg/x.jpg",
      "http://abc.public.blob.vercel-storage.com/bg/x.jpg",
      "https://public.blob.vercel-storage.com/bg/x.jpg",
      "https://abc.public.blob.vercel-storage.com.evil.example/bg/x.jpg",
      "https://evil.example/abc.public.blob.vercel-storage.com/bg/x.jpg",
      "https://abc.evil.example/x.public.blob.vercel-storage.com/bg/x.jpg",
    ]) {
      assert.equal(isBgPath(bad), false, bad);
    }
  });

  it("rejects Blob URLs with an empty path, query, fragment or whitespace", () => {
    for (const bad of [
      "https://abc.public.blob.vercel-storage.com/",
      "https://abc.public.blob.vercel-storage.com",
      "https://abc.public.blob.vercel-storage.com/bg/x.jpg?x=1",
      "https://abc.public.blob.vercel-storage.com/bg/x.jpg#f",
      "https://abc.public.blob.vercel-storage.com/bg/x.jpg\n",
      "https://abc.public.blob.vercel-storage.com/bg/a b.jpg",
      " https://abc.public.blob.vercel-storage.com/bg/x.jpg",
    ]) {
      assert.equal(isBgPath(bad), false, JSON.stringify(bad));
    }
  });

  it("rejects local paths that are not demo ids", () => {
    for (const bad of ["/demo/noise.svg", "/demo/night.svg/../x", "night", "demo/night.svg", ""]) {
      assert.equal(isBgPath(bad), false, bad);
    }
  });
});

describe("isCloudId / isCloudKey", () => {
  it("accept the generated shapes", () => {
    assert.equal(isCloudId(ID), true);
    assert.equal(isCloudKey(KEY), true);
    assert.equal(ID.length, 22);
    assert.equal(KEY.length, 32);
  });

  it("enforce length bounds", () => {
    assert.equal(isCloudId("a".repeat(12)), true);
    assert.equal(isCloudId("a".repeat(11)), false);
    assert.equal(isCloudId("a".repeat(40)), true);
    assert.equal(isCloudId("a".repeat(41)), false);
    assert.equal(isCloudKey("a".repeat(12)), true);
    assert.equal(isCloudKey("a".repeat(11)), false);
    assert.equal(isCloudKey("a".repeat(80)), true);
    assert.equal(isCloudKey("a".repeat(81)), false);
  });

  it("reject anything outside the base64url alphabet", () => {
    for (const bad of ["abcdefghijk+", "abcdefghijk/", "abcdefghijk=", "abcdefghijk.", "abcdefghijk ", "../configs/x", "configs/x.json", ""]) {
      assert.equal(isCloudId(bad), false, bad);
      assert.equal(isCloudKey(bad), false, bad);
    }
  });

  it("reject non-strings", () => {
    for (const bad of [null, undefined, 42, {}, [ID]]) {
      assert.equal(isCloudId(bad), false);
      assert.equal(isCloudKey(bad), false);
    }
  });
});

describe("formatTz", () => {
  it("formats whole hours", () => {
    assert.equal(formatTz(420), "GMT+7");
    assert.equal(formatTz(0), "GMT+0");
    assert.equal(formatTz(840), "GMT+14");
    assert.equal(formatTz(-300), "GMT−5");
    assert.equal(formatTz(-720), "GMT−12");
  });

  it("formats partial hours with zero-padded minutes", () => {
    assert.equal(formatTz(330), "GMT+5:30");
    assert.equal(formatTz(345), "GMT+5:45");
    assert.equal(formatTz(-210), "GMT−3:30");
  });
});

describe("TZ_PRESETS", () => {
  it("are sorted, unique integers inside the supported range", () => {
    assert.deepEqual(TZ_PRESETS, [...new Set(TZ_PRESETS)].sort((a, b) => a - b));
    for (const tz of TZ_PRESETS) {
      assert.ok(Number.isInteger(tz) && tz >= MIN_TZ_MINUTES && tz <= MAX_TZ_MINUTES, String(tz));
    }
  });

  it("include the default zone", () => {
    assert.ok(TZ_PRESETS.includes(DEFAULT_TZ_MINUTES));
  });

  it("all survive normalizeConfig unchanged", () => {
    for (const tz of TZ_PRESETS) assert.equal(normalizeConfig({ tz }).tz, tz);
  });
});

describe("SCREEN_PRESETS", () => {
  it("include iPhone 16 Pro Max", () => {
    assert.ok(SCREEN_PRESETS.some((p) => p.width === 1320 && p.height === 2868));
  });

  it("all fit inside the canvas bounds", () => {
    for (const p of SCREEN_PRESETS) {
      const c = normalizeConfig({ width: p.width, height: p.height });
      assert.equal(c.width, p.width, p.name);
      assert.equal(c.height, p.height, p.name);
    }
  });
});

describe("limits and keys", () => {
  it("cap backgrounds at 4 MB", () => {
    assert.equal(MAX_BG_BYTES, 4 * 1024 * 1024);
  });

  it("use distinct localStorage keys", () => {
    assert.equal(new Set([STORAGE_KEY, SNAP_STORAGE_KEY, CLOUD_STORAGE_KEY, UPLOAD_KEY_STORAGE_KEY]).size, 4);
  });
});

describe("URL builders", () => {
  it("wallpaperUrl carries the config in ?c= and parses back unchanged", () => {
    const cfg = base();
    const url = wallpaperUrl(ORIGIN, cfg);
    assert.equal(url, `${ORIGIN}/api/life?c=${encodeConfig(cfg)}`);
    assert.deepEqual(decodeConfig(new URL(url).searchParams.get("c") ?? ""), cfg);
  });

  it("cloudWallpaperUrl carries the id in ?u=", () => {
    assert.equal(cloudWallpaperUrl(ORIGIN, ID), `${ORIGIN}/api/life?u=${ID}`);
    assert.equal(cloudWallpaperUrl(ORIGIN, "a b&c"), `${ORIGIN}/api/life?u=a%20b%26c`);
  });

  it("editUrl points at /settings with both parts", () => {
    const url = editUrl(ORIGIN, { id: ID, editKey: KEY });
    assert.equal(url, `${ORIGIN}/settings?u=${ID}&k=${KEY}`);
    const params = new URL(url).searchParams;
    assert.equal(params.get("u"), ID);
    assert.equal(params.get("k"), KEY);
  });
});

describe("catalog helpers", () => {
  it("defaultVariant is the first listed variant", () => {
    assert.equal(defaultVariant("gridLife"), "squares");
    assert.equal(defaultVariant("daysWeek"), "pills");
  });

  it("isValidVariant checks the catalog", () => {
    assert.equal(isValidVariant("gridLife", "dots"), true);
    assert.equal(isValidVariant("gridLife", "nope"), false);
  });

  it("snapFromCenter snaps to the 5% grid around 50 and clamps", () => {
    assert.equal(snapFromCenter(50, 90), 50);
    assert.equal(snapFromCenter(52, 90), 50);
    assert.equal(snapFromCenter(53, 90), 55);
    assert.equal(snapFromCenter(100, 90), 90);
    assert.equal(snapFromCenter(-3, 90), 0);
  });
});
