"use strict";

/* ================================================================== *
 * 个人主页 · SWC Homepage（swc-homepage）
 * 思源笔记插件：与「项目管家」同一套三栏仪表盘风格的个人主页
 *   顶栏（品牌标 + 分段导航 + 搜索） / 问候条 / 浅紫灰主区 / 右侧信息栏
 * 功能：全文搜索、最近文档、常用文档（分组 / 拖拽）、随手记、
 *       日历与日记、今日统计、项目管家节点联动、外观皮肤与深夜模式
 * ================================================================== */

const siyuan = require("siyuan");
const { Plugin, openTab, fetchSyncPost, Setting, getFrontend } = siyuan;

const TAB_TYPE = "swh-tab";
const DOCK_TYPE = "swh-dock";
const BM_TAB_PREFIX = "bm-";
const CONFIG_FILE = "config.json";
const QUICK_FILE = "quick.json";
const NOTES_FILE = "notes.json";
const USAGE_FILE = "usage.json";
const TODOS_FILE = "todos.json";
const SEEN_FILE = "seen.json";
const FOCUS_FILE = "focus.json";
const BOOKMARKS_FILE = "bookmarks.json";
const WEATHER_FILE = "weather.json";
const SUBS_FILE = "subscriptions.json";
const TEMPLATES_FILE = "templates.json";
const ASSETS_FILE = "assets.json";
const HABITS_FILE = "habits.json";
const COUNTDOWNS_FILE = "countdowns.json";
const MOVIES_FILE = "movies.json";
const WEATHER_DEFAULT_CITY = "成都";
const WEATHER_TTL = 30 * 60 * 1000;
const PLUGIN_TITLE = "个人主页";
const VERSION = "1.5.13"; // 与 plugin.json 的 version 保持一致

/* ------------------------------------------------------------------ *
 * 常量
 * ------------------------------------------------------------------ */

const WEEKDAY_CN = ["日", "一", "二", "三", "四", "五", "六"];

/* 主页卡片开关（设置 → 卡片） */
const CARDS = [
    { key: "quick", label: "常用文档", desc: "固定的常用文档，可分组、可拖动排序" },
    { key: "recent", label: "最近文档", desc: "最近打开过的文档，可一键固定" },
    { key: "notes", label: "随手记", desc: "随手记下的想法，保存在本地" },
    { key: "todos", label: "待办清单", desc: "今天要做的事：勾选即完成，没做完的可移到明天" },
    { key: "spaces", label: "常去笔记本", desc: "近 30 天写得最多的笔记本，点开看最近的文档" },
    { key: "bookmarks", label: "网页书签", desc: "常用网站快捷入口，点一下在思源内打开；可添加、编辑和自定义图标" },
    { key: "reader", label: "书房", desc: "联动书房：书籍封面排成拱形书廊，自动循环滑动；点击书封直接打开阅读；需启用或下载书房插件" },
    { key: "weather", label: "天气", desc: "右栏天气卡片：当前天气与未来 3 天预报；在设置里改城市，数据来自 Open-Meteo" },
    { key: "calendar", label: "日历", desc: "右栏月历：有文档的日期带圆点，点开可看当天文档或新建日记" },
    { key: "usage", label: "今日统计", desc: "笔记总数、今日写作字数与今日使用时长" },
    { key: "project", label: "项目节点", desc: "联动项目管家：逾期与 7 日内到期的节点，可直接勾选完成；需启用或下载项目管家插件" },
    { key: "heatmap", label: "写作热力图", desc: "右栏近 12 周每日写作字数，点格子看当天文档或新建日记" },
    { key: "focus", label: "专注计时", desc: "右栏正计时或 25 分钟番茄钟，自动累计今日专注时长" },
    { key: "gallery", label: "光影图库", desc: "联动光影图库：最近照片墙，点开看大图或进入图库；需启用或下载光影图库插件" },
    { key: "subscriptions", label: "订阅管理", desc: "螺旋日历式订阅管理：顶部本月剩余待付、日历展示扣费日与应用图标、下方即将扣费清单" },
    { key: "templates", label: "快捷模板", desc: "一键按思源模板或自定义 Markdown 在指定笔记本新建文档，支持日期占位符" },
    { key: "assets", label: "我的装备", desc: "记录数码设备与大件物品购入价、服役天数、日均折旧成本与保修到期提醒" },
    { key: "habits", label: "习惯打卡", desc: "每日微习惯与本周 7 天圆点打卡，自动统计连续打卡天数" },
    { key: "countdowns", label: "倒数日", desc: "右栏重要节点倒数与正数日：支持焦点置顶、进度条与按年/按月循环" },
    { key: "movies", label: "影视库", desc: "电影与剧集海报墙：支持豆瓣搜索/链接导入、评分、追剧进度与观影短评" }
];

/* Pro 收费功能：联动与高级卡片需要激活码才能开启和显示 */
const PRO_CARD_KEYS = ["project", "gallery", "reader", "subscriptions", "assets", "movies"];
/* Ed25519 公钥（可公开，对应 swc-license/public-key.txt；私钥不随插件分发） */
const PRO_PUBKEY_B64 = "jmeVRq1I4Ckq7nSoGEJgsHB8-LDK2oBlGCJqKZ8-V1c";
const PRO_CODE_PREFIX = "SWC1";

/* 光影图库（swc-gallery）联动：图片目录、访问前缀与元数据路径，与图库插件保持一致 */
const GALLERY_ROOT = "/data/public/swc-gallery";
const GALLERY_URL_PREFIX = "/public/swc-gallery";
const GALLERY_META_PATH = "/data/storage/petal/swc-gallery/gallery-meta.json";
const GALLERY_IMG_RE = /\.(png|jpe?g|jfif|pjpeg|pjp|webp|avif|apng|gif|bmp|svg|tiff?|heic)$/i;
const GALLERY_TAB_ID = "swc-gallery" + "swc-gallery-tab";
const GALLERY_PETALS_PATH = "/data/storage/petal/petals.json"; // 光影图库注册的自定义页签 id：插件名 + 页签类型
const galleryEmpty = () => ({ photos: [], total: 0, albums: 0, favs: 0, albumNames: [], exists: false, pluginOn: true });
const nodesEmpty = () => ({ items: [], overdue: 0, soon: 0, docs: 0, pluginOn: true });
/* 书房（swc-reader）联动：书籍数据、统计、封面访问前缀与页签 id，与书房插件保持一致 */
const READER_BOOKS_PATH = "/data/storage/petal/swc-reader/books.json";
const READER_STATS_PATH = "/data/storage/petal/swc-reader/stats.json";
const READER_MARKS_PATH = "/data/storage/petal/swc-reader/marks.json";
const READER_URL_PREFIX = "/public/swc-reader";
const READER_TAB_ID = "swc-reader" + "swc-reader-tab";
const READER_HL_COLORS = { yellow: "#f2bf3f", green: "#5fc084", blue: "#5c9ce8", pink: "#ec7aa4", purple: "#a58ae4" };
const READER_COVER_PALETTES = [
    ["#4b55c8", "#8d96f0"], ["#0f766e", "#3fb8a8"], ["#b45309", "#f0a94c"],
    ["#be185d", "#f085b0"], ["#166534", "#4fbb7a"], ["#6d28d9", "#a78bfa"],
    ["#0e7490", "#4fb3d4"], ["#7c4a2d", "#c48b62"], ["#334155", "#7b8ba6"], ["#9d174d", "#e07b9d"]
];
const readerEmpty = () => ({ books: [], ideas: [], total: 0, reading: 0, finished: 0, todayMin: 0, ideaTotal: 0, markTotal: 0, exists: false, pluginOn: true });
/* 图库卡片图片展示风格 */
const GALLERY_STYLES = [
    { key: "collage", label: "拼贴", desc: "一大四小拼贴画报，最多 5 张" },
    { key: "grid", label: "九宫格", desc: "整齐方格，半列最多 9 张、整行最多 12 张" },
    { key: "cover", label: "杂志", desc: "大图封面加一排缩略图，最多 5 张" },
    { key: "strip", label: "影带", desc: "横向滑动浏览更多照片，最多 16 张" },
    { key: "spotlight", label: "轮播", desc: "大图自动轮播，可点箭头或圆点切换" }
];
const GALLERY_STYLE_KEYS = GALLERY_STYLES.map((s) => s.key);

/* 皮肤（与项目管家同一套配色，面板结构不变，只换强调色与浅色底） */
const SKINS = [
    { key: "mono", name: "黑白", color: "#111112" },
    { key: "indigo", name: "靛紫", color: "#4b55c8" },
    { key: "teal", name: "青绿", color: "#0d9488" },
    { key: "ocean", name: "海蓝", color: "#0284c7" },
    { key: "amber", name: "琥珀", color: "#d97706" },
    { key: "rose", name: "玫红", color: "#e11d48" },
    { key: "slate", name: "石墨", color: "#475569" },
    { key: "violet", name: "紫藤", color: "#7c3aed" },
    { key: "forest", name: "松绿", color: "#16a34a" },
    { key: "pink", name: "桃粉", color: "#db2777" },
    { key: "mocha", name: "摩卡", color: "#8b5e3c" },
    { key: "fog", name: "雾蓝", color: "#6f8fa6" },
    { key: "sage", name: "豆绿", color: "#7f9a8a" },
    { key: "mauve", name: "藕紫", color: "#8d7f9e" },
    { key: "clay", name: "豆沙", color: "#a97b82" },
    { key: "oat", name: "燕麦", color: "#a89a82" }
];

const THEME_MODES = [
    { key: "light", label: "浅色" },
    { key: "dark", label: "夜间" },
    { key: "auto", label: "跟随思源" }
];

/* 前 6 个原始主题色固定不可删；其余内置皮肤与自定义皮肤可删（与项目管家一致） */
const FIXED_SKIN_KEYS = ["mono", "indigo", "teal", "ocean", "amber", "rose", "slate"];
const isFixedSkin = (key) => FIXED_SKIN_KEYS.indexOf(key) !== -1;
const SYSTEM_SKIN_KEY = "system";
const isLockedSkin = (key) => isFixedSkin(key) || key === SYSTEM_SKIN_KEY;

/* 把颜色字符串换算成 #rrggbb；认不出来返回 "" */
function cssColorToHex(raw) {
    const s = String(raw || "").trim();
    let m = s.match(/^#([0-9a-f]{3,8})$/i);
    if (m) {
        let h = m[1];
        if (h.length === 3) h = h.split("").map((c) => c + c).join("");
        if (h.length < 6) return "";
        return "#" + h.slice(0, 6).toLowerCase();
    }
    m = s.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
        const parts = m[1].split(/[,\s/]+/).map((x) => parseFloat(x)).filter((x) => !isNaN(x));
        if (parts.length < 3) return "";
        return "#" + parts.slice(0, 3).map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
    }
    return "";
}

/* 用探针元素 + canvas 把任意 CSS 颜色（含 oklch/lab/color-mix/嵌套 var）解析成 #rrggbb */
let _swhColorProbe = null;
function resolveCssColor(expr) {
    try {
        const raw = String(expr || "").trim();
        if (!raw) return "";
        const quick = cssColorToHex(raw);
        if (quick) return quick;
        if (!_swhColorProbe || !_swhColorProbe.parentNode) {
            _swhColorProbe = document.createElement("span");
            _swhColorProbe.style.cssText = "position:absolute;left:-9999px;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;";
            (document.body || document.documentElement).appendChild(_swhColorProbe);
        }
        _swhColorProbe.style.color = "";
        _swhColorProbe.style.color = raw;
        const col = getComputedStyle(_swhColorProbe).color;
        if (!col || col === "rgba(0, 0, 0, 0)" || col === "transparent") return "";
        const parsed = cssColorToHex(col);
        if (parsed) return parsed;
        const cv = document.createElement("canvas");
        cv.width = cv.height = 1;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        if (!ctx) return "";
        ctx.fillStyle = "#010203";
        ctx.fillStyle = col;
        if (ctx.fillStyle === "#010203") return "";
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return "#" + [d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, "0")).join("");
    } catch (e) { return ""; }
}
const resolveThemeVar = (name) => resolveCssColor(`var(${name})`);

/* 思源当前主题的底色/卡片/文字（用于「跟随思源」皮肤）：都走 resolveThemeVar 解析 oklch 等格式 */
const systemBaseColors = () => {
    let bg0 = "", sf0 = "", tx0 = "";
    try {
        bg0 = resolveThemeVar("--b3-theme-background");
        if (!bg0) { try { bg0 = resolveCssColor(getComputedStyle(document.body || document.documentElement).backgroundColor); } catch (e) { bg0 = ""; } }
        sf0 = resolveThemeVar("--b3-theme-surface");
        tx0 = resolveThemeVar("--b3-theme-on-background") || resolveThemeVar("--b3-theme-on-surface");
    } catch (e) { /* ignore */ }
    let page = "#f4f5f8", card = "#ffffff";
    const lum = (hx) => {
        const h = String(hx || "").replace("#", "");
        if (h.length !== 6) return null;
        const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
        if ([r, g, b].some((x) => isNaN(x))) return null;
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    };
    if (bg0 && sf0) {
        const l0 = lum(bg0), l1 = lum(sf0);
        if (l0 !== null && l1 !== null && l0 !== l1) {
            page = l0 < l1 ? bg0 : sf0;
            card = l0 < l1 ? sf0 : bg0;
        } else { page = bg0; card = sf0; }
    } else if (bg0) { page = bg0; card = "#ffffff"; }
    else if (sf0) { page = sf0; card = "#ffffff"; }
    return { page, card, tx: tx0 };
};

/* 颜色换算：hex → HSL / HSL → hex */
function hexToHsl(hex) {
    const h = String(hex || "").replace("#", "");
    if (h.length !== 6) return null;
    const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
    if ([r, g, b].some((x) => isNaN(x))) return null;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hue = 0;
    if (d) {
        if (mx === r) hue = ((g - b) / d + (g < b ? 6 : 0));
        else if (mx === g) hue = (b - r) / d + 2;
        else hue = (r - g) / d + 4;
        hue *= 60;
    }
    const l = (mx + mn) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    return { h: hue, s, l };
}
function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    let rgb;
    if (h < 60) rgb = [c, x, 0]; else if (h < 120) rgb = [x, c, 0]; else if (h < 180) rgb = [0, c, x];
    else if (h < 240) rgb = [0, x, c]; else if (h < 300) rgb = [x, 0, c]; else rgb = [c, 0, x];
    return "#" + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}
/* 强调色 = 从底色取色相，只拉开明度/饱和度：浅色压深、夜间提亮，和底色同一色系 */
function accentFromBase(baseHex, dark) {
    const o = hexToHsl(baseHex);
    if (!o) return "";
    const s = o.s < 0.012 ? 0.05 : Math.max(0.15, Math.min(0.34, o.s * 3));
    return hslToHex(o.h, s, dark ? 0.72 : 0.42);
}

/* 思源当前主题的主色（「跟随思源」皮肤色块显示用：与底色同色相的强调色） */
const systemThemeColor = () => {
    try {
        const b = systemBaseColors();
        const a = accentFromBase(b.page, false);
        if (a) return a;
    } catch (e) { /* ignore */ }
    try { const p = resolveThemeVar("--b3-theme-primary"); if (p) return p; } catch (e) { /* ignore */ }
    return "#3575f0";
};

const allSkinsOf = (cfg) => {
    const hidden = new Set((cfg && Array.isArray(cfg.hiddenSkins)) ? cfg.hiddenSkins : []);
    const custom = (cfg && Array.isArray(cfg.customSkins)) ? cfg.customSkins.filter((x) => x && x.key && x.color) : [];
    const builtin = SKINS.filter((s) => isFixedSkin(s.key) || !hidden.has(s.key));
    return [{ key: SYSTEM_SKIN_KEY, name: "跟随思源", color: systemThemeColor(), system: true }]
        .concat(builtin, custom.map((x) => ({ key: x.key, name: x.name || "自定义", color: x.color, custom: true })));
};

/* 自定义皮肤：用所选强调色 + color-mix 推导整套浅色变量；夜间只改强调色，底交给夜间变量 */
const CUSTOM_SKIN_VARS = ["--swh-accent", "--swh-accent-2", "--swh-accent-soft", "--swh-accent-soft-2",
    "--swh-brand-deep", "--swh-brand-mid", "--swh-brand-3", "--swh-bg", "--swh-rail-bg", "--swh-panel-bg",
    "--swh-banner-1", "--swh-banner-2", "--swh-banner-3", "--swh-line", "--swh-line-2", "--swh-line-3",
    "--swh-track", "--swh-track-2"];
const applySkinVars = (skinDef, dark) => {
    const root = document.documentElement;
    CUSTOM_SKIN_VARS.forEach((name) => root.style.removeProperty(name));
    (typeof SYSTEM_EXTRA_VARS !== "undefined" ? SYSTEM_EXTRA_VARS : []).forEach((name) => root.style.removeProperty(name));
    if (!skinDef || !skinDef.custom) return;
    const c = /^#[0-9a-fA-F]{6}$/.test(skinDef.color || "") ? skinDef.color : "#4b55c8";
    if (dark) {
        root.style.setProperty("--swh-accent", `color-mix(in srgb, ${c} 76%, #ffffff)`);
        return;
    }
    const mix = (pct, base) => `color-mix(in srgb, ${c} ${pct}%, ${base})`;
    const set = (name, val) => root.style.setProperty(name, val);
    set("--swh-accent", c);
    set("--swh-accent-2", mix(68, "#ffffff"));
    set("--swh-accent-soft", mix(12, "#ffffff"));
    set("--swh-accent-soft-2", mix(6, "#ffffff"));
    set("--swh-brand-deep", mix(62, "#000000"));
    set("--swh-brand-mid", mix(82, "#000000"));
    set("--swh-brand-3", mix(52, "#ffffff"));
    set("--swh-bg", mix(4, "#f7f8fb"));
    set("--swh-rail-bg", mix(9, "#f1f3f7"));
    set("--swh-panel-bg", mix(6, "#f3f4f8"));
    set("--swh-banner-1", mix(16, "#ffffff"));
    set("--swh-banner-2", mix(9, "#ffffff"));
    set("--swh-banner-3", mix(4, "#ffffff"));
    set("--swh-line", mix(8, "#eef0f4"));
    set("--swh-line-2", mix(13, "#e2e5eb"));
    set("--swh-line-3", mix(22, "#d0d5de"));
    set("--swh-track", mix(13, "#e6e9ef"));
    set("--swh-track-2", mix(22, "#d4d9e2"));
};

/* 「跟随思源」：不再只拿主色硬推一套底，而是直接读思源当前主题的背景/卡片/文字色，
   底保持和思源一样的灰白/深灰，强调色及浅染只按主色调和；切走平台皮肤时这些覆盖会一并清掉 */
const SYSTEM_EXTRA_VARS = ["--swh-surface", "--swh-card", "--swh-soft", "--swh-text", "--swh-text-2", "--swh-text-3", "--swh-text-4"];
const hexLum = (hx) => {
    const h = String(hx || "").replace("#", "");
    if (h.length !== 6) return null;
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    if ([r, g, b].some((x) => isNaN(x))) return null;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
const applySystemSkinVars = (dark) => {
    const root = document.documentElement;
    CUSTOM_SKIN_VARS.concat(SYSTEM_EXTRA_VARS).forEach((name) => root.style.removeProperty(name));
    let { page, card, tx: tx0 } = systemBaseColors();
    /* 浅色模式下若启动瞬间读到思源尚未切换完的深色底（亮度 < 0.5），绝不把深色底写进浅色主页 */
    if (!dark) {
        const pLum = hexLum(page);
        const cLum = hexLum(card);
        if ((pLum !== null && pLum < 0.5) || (cLum !== null && cLum < 0.5)) {
            let cached = null;
            try { cached = JSON.parse(localStorage.getItem("swc-homepage-syslight-v1") || "null"); } catch (e) { cached = null; }
            page = (cached && cached.page) || "#f4f5f8";
            card = (cached && cached.card) || "#ffffff";
            tx0 = (cached && cached.tx) || "";
        } else {
            try { localStorage.setItem("swc-homepage-syslight-v1", JSON.stringify({ page, card, tx: tx0 || "" })); } catch (e) { /* ignore */ }
        }
    }
    /* 强调色跟底色同色系，只差深浅：浅色取更深一档，夜间取更亮一档 */
    const c = accentFromBase(page, dark) || systemThemeColor();
    if (dark) {
        /* 夜间：底色沿用插件夜间中性色，只把强调色换成与底色同色系的亮色 */
        root.style.setProperty("--swh-accent", c);
        return;
    }
    const mix = (pct, base) => `color-mix(in srgb, ${c} ${pct}%, ${base})`;
    const set = (name, val) => root.style.setProperty(name, val);
    set("--swh-accent", c);
    set("--swh-accent-2", mix(70, card));
    set("--swh-accent-soft", mix(12, page));
    set("--swh-accent-soft-2", mix(6, page));
    set("--swh-brand-deep", mix(62, "#000000"));
    set("--swh-brand-mid", mix(82, "#000000"));
    set("--swh-brand-3", mix(52, "#ffffff"));
    set("--swh-bg", page);
    set("--swh-surface", card);
    set("--swh-card", card);
    set("--swh-soft", `color-mix(in srgb, ${card} 82%, ${page})`);
    set("--swh-rail-bg", mix(8, page));
    set("--swh-panel-bg", mix(5, page));
    set("--swh-banner-1", mix(14, page));
    set("--swh-banner-2", mix(8, page));
    set("--swh-banner-3", mix(4, page));
    set("--swh-line", mix(7, page));
    set("--swh-line-2", mix(13, page));
    set("--swh-line-3", mix(22, page));
    set("--swh-track", mix(11, page));
    set("--swh-track-2", mix(20, page));
    if (tx0) {
        set("--swh-text", tx0);
        set("--swh-text-2", `color-mix(in srgb, ${tx0} 70%, ${page})`);
        set("--swh-text-3", `color-mix(in srgb, ${tx0} 54%, ${page})`);
        set("--swh-text-4", `color-mix(in srgb, ${tx0} 40%, ${page})`);
    }
};

/* 皮肤选项：内置 + 自定义，自定义可重命名，非固定皮肤可删，末尾「＋ 自定义」 */
const skinsHTML = (cfg) => allSkinsOf(cfg).map((s) => `<span class="swh-skin-item">
    <button type="button" class="swh-skin${(cfg.skin || "indigo") === s.key ? " is-on" : ""}" data-act="set-skin" data-skin="${esc(s.key)}" title="${esc(s.name)} ${esc(s.color)}"><i style="background:${esc(s.color)}"></i><span>${esc(s.name)}</span></button>
    ${s.custom ? `<button type="button" class="swh-skin__edit" data-act="skin-rename" data-skin="${esc(s.key)}" title="重命名「${esc(s.name)}」">${ICON.edit}</button>` : ""}
    ${isLockedSkin(s.key) ? "" : `<button type="button" class="swh-skin__del" data-act="skin-del" data-skin="${esc(s.key)}" title="删除「${esc(s.name)}」">${ICON.close}</button>`}
</span>`).join("") + `<button type="button" class="swh-skin-add" data-act="skin-add" title="自定义一种主题色"><span>＋ 自定义</span></button>`;

const FOCUS_POMO = 25; // 番茄钟时长（分钟）

/* 主页卡片分区与默认顺序（可拖动排序，存 config.cardOrder / railOrder） */
const CARD_KEYS = ["quick", "templates", "recent", "notes", "todos", "habits", "spaces", "bookmarks", "movies", "subscriptions", "assets", "reader", "gallery"];
const RAIL_KEYS = ["weather", "calendar", "countdowns", "usage", "heatmap", "project", "focus"];
/* 顶栏导航可自定义的中间页面（总览固定首位、设置固定末位） */
const NAV_MID_KEYS = ["quick", "notes", "todos", "bookmarks", "movies", "subscriptions", "assets"];
const NAV_META = {
    home: { label: "总览", desc: "今日总览与主页卡片" },
    quick: { label: "常用", desc: "自定义分组与置顶文档" },
    notes: { label: "随记", desc: "所有随手记与追加设置" },
    todos: { label: "待办", desc: "待办增删、今天与明天安排" },
    bookmarks: { label: "网页书签", desc: "书签分组、置顶与访问统计" },
    subscriptions: { label: "订阅", desc: "螺旋日历、月度汇总与全部订阅" },
    assets: { label: "资产", desc: "装备清单、日均折旧与保修提醒" },
    movies: { label: "影视库", desc: "电影与剧集海报墙、豆瓣导入与观影记录" },
    settings: { label: "设置", desc: "外观、导航、卡片与数据" }
};

function normalizeOrder(list, keys) {
    const src = Array.isArray(list) ? list : [];
    const out = [];
    src.forEach((k) => { if (keys.includes(k) && !out.includes(k)) out.push(k); });
    keys.forEach((k) => { if (!out.includes(k)) out.push(k); });
    return out;
}

const AMBIENCES = [
    { key: "theme", label: "主题光" },
    { key: "pure", label: "纯色" },
    { key: "aurora", label: "极光" },
    { key: "stars", label: "星点" },
    { key: "paper", label: "纸纹" }
];

const PETS = [
    { key: "cat", label: "小猫" },
    { key: "dog", label: "小狗" },
    { key: "owl", label: "猫头鹰" },
    { key: "tree", label: "小树" },
    { key: "weather", label: "天气宠物" },
    { key: "none", label: "不显示" }
];

/* 第二行文案：内置句子池（每日一句按日期轮换） */
const QUOTES = [
    "把今天过成自己喜欢的样子。",
    "一件一件来，时间会给出答案。",
    "先坐下来，灵感会自己找上门。",
    "慢一点，也是在往前走。",
    "把重要的事放在前面。",
    "写下来的，才算真正开始。",
    "今天也要好好工作，好好吃饭。",
    "别急，路是走出来的。",
    "做完一事，再想下一事。",
    "此刻就是最好的时机。",
    "认真生活的人，运气都不会差。",
    "山高路远，来日方长。",
    "记录本身，就是意义。",
    "安静地努力，悄悄地发光。",
    "不慌不忙，来日方长。",
    "每天进步一点点。"
];

/* ------------------------------------------------------------------ *
 * 工具函数
 * ------------------------------------------------------------------ */

const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const stripTags = (s) => String(s == null ? "" : s).replace(/<[^>]*>/g, "");
/* 思源搜索高亮会把 <mark> 混在文本里：先整体转义，再只放行 <mark> */
const richText = (s) => esc(s).replace(/&lt;mark&gt;/g, "<mark>").replace(/&lt;\/mark&gt;/g, "</mark>");
const sqlEsc = (s) => String(s == null ? "" : s).replace(/'/g, "''");
const pad2 = (n) => String(n).padStart(2, "0");
const fmtDateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const sqlDay = (d) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
const todayStart = () => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const parseDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "").trim());
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
};
const daysLeft = (s) => {
    const t = parseDate(s);
    if (t === null) return null;
    return Math.round((t - todayStart()) / 86400000);
};
const clampInt = (v, min, max, def) => {
    const n = parseInt(v, 10);
    if (!isFinite(n)) return def;
    return Math.max(min, Math.min(max, n));
};
const uid = (p) => (p || "g") + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const fmtNum = (n) => Number(n || 0).toLocaleString("zh-CN");
const fmtUsage = (sec) => {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return "不到 1 分钟";
    const mins = Math.round(s / 60);
    if (mins < 60) return `${mins} 分钟`;
    return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分`;
};
const fmtNoteTime = (ts) => {
    const d = new Date(Number(ts) || Date.now());
    const now = new Date();
    const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    if (fmtDateKey(d) === fmtDateKey(now)) return `今天 ${hm}`;
    if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
};
const hmNow = () => {
    const d = new Date();
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const isMac = () => {
    try { return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || ""); } catch (e) { return true; }
};
const kbdText = () => (isMac() ? "⌘K" : "Ctrl K");

/* ------------------------------------------------------------------ *
 * 天气（Open-Meteo 免费接口，无需密钥；本地缓存 30 分钟）
 * ------------------------------------------------------------------ */

const WEATHER_CODES = {
    0: ["晴", "clear"],
    1: ["晴间多云", "partly"],
    2: ["多云", "partly"],
    3: ["阴", "cloud"],
    45: ["有雾", "fog"],
    48: ["雾凇", "fog"],
    51: ["小毛毛雨", "drizzle"],
    53: ["毛毛雨", "drizzle"],
    55: ["大毛毛雨", "drizzle"],
    56: ["冻毛毛雨", "drizzle"],
    57: ["强冻毛毛雨", "drizzle"],
    61: ["小雨", "rain"],
    63: ["中雨", "rain"],
    65: ["大雨", "rain"],
    66: ["冻雨", "rain"],
    67: ["强冻雨", "rain"],
    71: ["小雪", "snow"],
    73: ["中雪", "snow"],
    75: ["大雪", "snow"],
    77: ["米雪", "snow"],
    80: ["阵雨", "rain"],
    81: ["中阵雨", "rain"],
    82: ["强阵雨", "rain"],
    85: ["阵雪", "snow"],
    86: ["强阵雪", "snow"],
    95: ["雷阵雨", "storm"],
    96: ["雷阵雨伴冰雹", "storm"],
    99: ["强雷阵雨伴冰雹", "storm"]
};

const weatherEmpty = () => ({ city: "", place: "", region: "", geoSource: "", lat: null, lon: null, current: null, daily: [], updatedAt: 0, error: "", loading: false });

function weatherLabel(code, isDay = true) {
    const hit = WEATHER_CODES[Number(code)];
    if (!hit) return "多云";
    if (Number(code) === 0 && !isDay) return "晴朗";
    return hit[0];
}

function weatherKind(code) {
    const hit = WEATHER_CODES[Number(code)];
    return hit ? hit[1] : "cloud";
}

const numOrNull = (v) => {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
};

/* 天气请求超时保护：避免接口慢时一直停在「更新中」 */
async function wxFetch(url, ms = 9000) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) { /* ignore */ } }, ms) : null;
    try {
        return await fetch(url, ctl ? { cache: "no-store", signal: ctl.signal } : { cache: "no-store" });
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function normalizeWeather(raw) {
    const w = weatherEmpty();
    if (!raw || typeof raw !== "object") return w;
    w.city = String(raw.city || "").slice(0, 24);
    w.place = String(raw.place || raw.city || "").slice(0, 40);
    w.region = String(raw.region || "").slice(0, 60);
    w.geoSource = String(raw.geoSource || "").slice(0, 16);
    w.lat = numOrNull(raw.lat);
    w.lon = numOrNull(raw.lon);
    if (raw.current && typeof raw.current === "object") {
        const temp = numOrNull(raw.current.temp);
        if (temp !== null) {
            w.current = {
                temp: Math.round(temp),
                feels: numOrNull(raw.current.feels) === null ? null : Math.round(Number(raw.current.feels)),
                humidity: numOrNull(raw.current.humidity) === null ? null : Math.round(Number(raw.current.humidity)),
                wind: numOrNull(raw.current.wind) === null ? null : Math.round(Number(raw.current.wind)),
                code: Math.round(numOrNull(raw.current.code) ?? 0),
                isDay: raw.current.isDay !== false
            };
        }
    }
    if (Array.isArray(raw.daily)) {
        w.daily = raw.daily.map((d) => {
            if (!d || typeof d !== "object") return null;
            const mx = numOrNull(d.max);
            const mn = numOrNull(d.min);
            if (mx === null || mn === null) return null;
            return {
                date: String(d.date || ""),
                code: Math.round(numOrNull(d.code) ?? 0),
                max: Math.round(mx),
                min: Math.round(mn),
                pop: numOrNull(d.pop) === null ? null : Math.round(Number(d.pop))
            };
        }).filter(Boolean).slice(0, 4);
    }
    w.updatedAt = Number(raw.updatedAt) || 0;
    w.error = String(raw.error || "").slice(0, 120);
    w.loading = false;
    return w;
}

/* 天气图标：48 视窗、主题色描边 + 淡填充，外框 font-size 控制大小 */
function weatherIcon(code, isDay, size = 40, cls = "swh-wxglyph") {
    const kind = weatherKind(code);
    const line = `fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"`;
    let art = "";
    const sunArt = (cx, cy, r, inner, outer, rays = 8) => {
        let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="2.4"/>`;
        for (let i = 0; i < rays; i++) {
            const a = (Math.PI * 2 * i) / rays;
            const x1 = (cx + Math.cos(a) * (r + inner)).toFixed(1);
            const y1 = (cy + Math.sin(a) * (r + inner)).toFixed(1);
            const x2 = (cx + Math.cos(a) * (r + outer)).toFixed(1);
            const y2 = (cy + Math.sin(a) * (r + outer)).toFixed(1);
            s += `<path d="M${x1} ${y1}L${x2} ${y2}" ${line}/>`;
        }
        return s;
    };
    const moonArt = (cx, cy, r) => {
        const n = (v) => Math.round(v * 10) / 10;
        const spark = (x, y, k) => `<path d="M${n(x)} ${n(y - k)}Q${n(x)} ${n(y)} ${n(x + k)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + k)}Q${n(x)} ${n(y)} ${n(x - k)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y - k)}Z" fill="currentColor"/>`;
        const inner = r * 0.667;
        return `<path d="M${n(cx)} ${n(cy - r)}a${n(inner)} ${n(inner)} 0 0 0 ${n(r)} ${n(r)}a${n(r)} ${n(r)} 0 1 1 ${n(-r)} ${n(-r)}z" fill="currentColor" fill-opacity=".26" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>` +
            spark(cx + r * 0.86, cy - r * 0.74, r * 0.30) +
            spark(cx + r * 1.26, cy - r * 0.18, r * 0.14);
    };
    const cloudD = "M16 34h17a8.2 8.2 0 0 0 1.5-16.3A11.4 11.4 0 0 0 12.3 19.5 7.6 7.6 0 0 0 16 34z";
    const cloudMask = `<path d="${cloudD}" fill="var(--swh-surface, #ffffff)" stroke="none"/>`;
    const cloudArt = `<path d="${cloudD}" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>`;
    const drop = (x, y1, y2) => `<path d="M${x} ${y1}l-2.2 ${y2 - y1}" ${line}/>`;
    if (kind === "clear") {
        art = isDay ? sunArt(24, 24, 7.6, 4.4, 8.4) : moonArt(23, 24, 11.5);
    } else if (kind === "partly") {
        /* 太阳/月亮偏右上，云朵放低并加实底遮罩，避免云朵线条和太阳光线叠在一起 */
        art = isDay ? sunArt(34, 13, 4.6, 2.6, 4.8, 8) : moonArt(34, 12, 5.8);
        art += `<g transform="translate(-1,4)">${cloudMask}${cloudArt}</g>`;
    } else if (kind === "cloud") {
        art = cloudArt;
    } else if (kind === "fog") {
        art = `<g transform="translate(0,-5)">${cloudArt}</g><path d="M11 35h26M14 40h20M17 45h12" ${line} stroke-opacity=".7"/>`;
    } else if (kind === "rain" || kind === "drizzle") {
        art = `<g transform="translate(0,-4)">${cloudArt}</g>`;
        art += kind === "drizzle" ? drop(19, 38, 43) + drop(29, 38, 43) : drop(17, 37, 44) + drop(24, 37, 44) + drop(31, 37, 44);
    } else if (kind === "snow") {
        art = `<g transform="translate(0,-5)">${cloudArt}</g>`;
        [16, 24, 32].forEach((x, i) => {
            const y = i === 1 ? 42 : 39;
            art += `<path d="M${x - 2.6} ${y}h5.2M${x} ${y - 2.6}v5.2M${x - 1.8} ${y - 1.8}l3.6 3.6M${x + 1.8} ${y - 1.8}l-3.6 3.6" ${line} stroke-width="1.7"/>`;
        });
    } else if (kind === "storm") {
        art = `<g transform="translate(0,-5)">${cloudArt}</g><path d="M25 29l-5.5 9h5.2l-2.8 7.5 8.8-10.5h-5.2l3.2-6z" fill="currentColor" fill-opacity=".75" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`;
    } else {
        art = cloudArt;
    }
    return `<span class="${esc(cls)}" style="font-size:${Number(size) || 40}px" aria-hidden="true"><svg viewBox="0 0 48 48">${art}</svg></span>`;
}

/* 桌宠 · 天气宠物：与右栏天气共用同一份实时数据，按天气代码切换动态小场景
 * 晴（太阳转光晕）/ 夜（月亮星星）/ 多云 / 阴 / 雾 / 毛毛雨 / 雨 / 雪 / 雷雨 */
const WX_PET_CLOUD = "M16 34h17a8.2 8.2 0 0 0 1.5-16.3A11.4 11.4 0 0 0 12.3 19.5 7.6 7.6 0 0 0 16 34z";
const WX_PET_DROP = "M0 -3.2C0 -3.2 -2.4 0 -2.4 1.4a2.4 2.4 0 0 0 4.8 0C2.4 0 0 -3.2 0 -3.2z";
const WX_PET_FLAKE = "M0 -3.3L0 3.3M-2.85 -1.65L2.85 1.65M2.85 -1.65L-2.85 1.65";
const WX_PET_STAR = "M0 -3.2L0.9 -0.9L2.3 0L0.9 0.9L0 3.2L-0.9 0.9L-2.3 0L-0.9 -0.9Z";
const wxPetN = (v) => Math.round(Number(v) * 10) / 10;

function wxPetFace(cx, cy, rx = 3.5, bl = 6.8) {
    const n = wxPetN;
    return `<g class="swh-wxpet__face">
        <ellipse class="swh-wxpet__eye" cx="${n(cx - rx)}" cy="${n(cy)}" rx="1.5" ry="1.9"/>
        <ellipse class="swh-wxpet__eye" cx="${n(cx + rx)}" cy="${n(cy)}" rx="1.5" ry="1.9"/>
        <path class="swh-wxpet__mouth" d="M${n(cx - 2.2)} ${n(cy + 3.2)}c1.1 1.5 3.3 1.5 4.4 0"/>
        <ellipse class="swh-wxpet__blush" cx="${n(cx - bl)}" cy="${n(cy + 2.6)}" rx="2.1" ry="1.25"/>
        <ellipse class="swh-wxpet__blush" cx="${n(cx + bl)}" cy="${n(cy + 2.6)}" rx="2.1" ry="1.25"/>
    </g>`;
}

function wxPetRays(cx, cy, r1, r2, count = 8) {
    const n = wxPetN;
    let s = "";
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        s += `<path class="swh-wxpet__ray" d="M${n(cx + Math.cos(a) * r1)} ${n(cy + Math.sin(a) * r1)}L${n(cx + Math.cos(a) * r2)} ${n(cy + Math.sin(a) * r2)}"/>`;
    }
    return `<g class="swh-wxpet__rays" style="transform-origin:${n(cx)}px ${n(cy)}px">${s}</g>`;
}

function wxPetStars(points) {
    return points.map((p, i) => `<g transform="translate(${p[0]},${p[1]})"><path class="swh-wxpet__star" style="animation-delay:${(i * 0.55).toFixed(2)}s" d="${WX_PET_STAR}"/></g>`).join("");
}

function weatherPetHTML(rawWeather) {
    const raw = rawWeather || {};
    const loading = !!raw.loading;
    const w = normalizeWeather(raw);
    const cur = w.current;
    if (!cur) {
        const tip = loading ? "天气宠物 · 正在获取天气…" : `天气宠物 · ${w.error || "暂无天气数据"}`;
        return `<span class="swh-cat swh-wxpet swh-wxpet--empty${loading ? " is-loading" : ""}" title="${esc(tip)}" aria-label="${esc(tip)}">
<svg class="swh-cat__art swh-wxpet__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-wxpet__inner">
        <g transform="translate(9,2)"><g class="swh-wxpet__cloudg"><path class="swh-wxpet__cloud" d="${WX_PET_CLOUD}"/>${wxPetFace(23.4, 23.4)}</g></g>
        <circle class="swh-wxpet__dot" cx="26" cy="44" r="1.7"/>
        <circle class="swh-wxpet__dot" cx="32" cy="44" r="1.7" style="animation-delay:.18s"/>
        <circle class="swh-wxpet__dot" cx="38" cy="44" r="1.7" style="animation-delay:.36s"/>
    </g>
</svg>
</span>`;
    }
    const kind = weatherKind(cur.code);
    const isDay = cur.isDay !== false;
    const label = weatherLabel(cur.code, isDay);
    const tip = `天气宠物 · ${label} ${cur.temp}°`;
    const cloudMain = (tx, ty) => `<g transform="translate(${tx},${ty})"><g class="swh-wxpet__cloudg"><path class="swh-wxpet__cloud" d="${WX_PET_CLOUD}"/>${wxPetFace(23.4, 23.4)}</g></g>`;
    let art = "";
    if (kind === "clear") {
        if (isDay) {
            art = `<g class="swh-wxpet__sunwrap">${wxPetRays(32, 27, 15.4, 21.4)}<circle class="swh-wxpet__sun" cx="32" cy="27" r="11"/>${wxPetFace(32, 26, 3.9, 7.1)}</g>`;
        } else {
            art = `<g class="swh-wxpet__moonwrap"><g transform="translate(10,5) scale(1.8)"><path class="swh-wxpet__moon" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></g>${wxPetStars([[10, 11], [52, 12], [50, 44], [15, 44]])}</g>`;
        }
    } else if (kind === "partly") {
        if (isDay) {
            art = `<g class="swh-wxpet__sunwrap">${wxPetRays(43, 16, 9.4, 13.2)}<circle class="swh-wxpet__sun" cx="43" cy="16" r="6.4"/></g>`;
        } else {
            art = `<g class="swh-wxpet__moonwrap"><g transform="translate(31,1)"><path class="swh-wxpet__moon" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></g>${wxPetStars([[12, 13], [53, 31]])}</g>`;
        }
        art += cloudMain(3, 7);
    } else if (kind === "cloud") {
        art = `<g transform="translate(40,2) scale(.5)"><g class="swh-wxpet__puff"><path class="swh-wxpet__cloud" d="${WX_PET_CLOUD}"/></g></g>
        ${cloudMain(7, 4)}`;
    } else if (kind === "fog") {
        art = `${cloudMain(9, 0)}
        <path class="swh-wxpet__fog" d="M15 41h30"/>
        <path class="swh-wxpet__fog" d="M21 46h28" style="animation-delay:.6s"/>
        <path class="swh-wxpet__fog" d="M17 51h20" style="animation-delay:1.1s"/>`;
    } else if (kind === "drizzle" || kind === "rain" || kind === "storm") {
        art = cloudMain(9, kind === "storm" ? -1 : 0);
        if (kind === "drizzle") {
            art += `<g transform="translate(24,41)"><path class="swh-wxpet__drop" d="${WX_PET_DROP}"/></g>
            <g transform="translate(39,42)"><path class="swh-wxpet__drop" style="animation-delay:.55s" d="${WX_PET_DROP}"/></g>`;
        } else if (kind === "rain") {
            art += `<g transform="translate(21,40)"><path class="swh-wxpet__drop" d="${WX_PET_DROP}"/></g>
            <g transform="translate(32,42)"><path class="swh-wxpet__drop" style="animation-delay:.45s" d="${WX_PET_DROP}"/></g>
            <g transform="translate(43,40)"><path class="swh-wxpet__drop" style="animation-delay:.22s" d="${WX_PET_DROP}"/></g>`;
        } else {
            art += `<g transform="translate(19,40)"><path class="swh-wxpet__drop" style="animation-delay:.1s" d="${WX_PET_DROP}"/></g>
            <g transform="translate(26,39)"><path class="swh-wxpet__drop" style="animation-delay:.62s" d="${WX_PET_DROP}"/></g>
            <path class="swh-wxpet__bolt" d="M38 33l-6 8.2h4.1l-2.3 8 7.6-10.4h-4.4l3.2-5.8z"/>`;
        }
    } else if (kind === "snow") {
        art = `${cloudMain(9, 0)}
        <g transform="translate(22,41)"><path class="swh-wxpet__flake" d="${WX_PET_FLAKE}"/></g>
        <g transform="translate(32,43)"><path class="swh-wxpet__flake" style="animation-delay:.85s" d="${WX_PET_FLAKE}"/></g>
        <g transform="translate(42,40)"><path class="swh-wxpet__flake" style="animation-delay:.4s" d="${WX_PET_FLAKE}"/></g>`;
    } else {
        art = cloudMain(9, 0);
    }
    return `<span class="swh-cat swh-wxpet swh-wxpet--${kind}${isDay ? "" : " is-night"}" title="${esc(tip)}" aria-label="${esc(tip)}">
<svg class="swh-cat__art swh-wxpet__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-wxpet__inner">${art}</g>
</svg>
</span>`;
}

/* 复制到剪贴板并给提示（navigator.clipboard 不可用时回退到 execCommand） */
async function copyText(text, okMsg) {
    let ok = false;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            ok = true;
        }
    } catch (e) { ok = false; }
    if (!ok) {
        try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            ok = document.execCommand("copy");
            ta.remove();
        } catch (e) { ok = false; }
    }
    showMessage(ok ? (okMsg || "已复制") : "复制失败，请手动复制", ok ? 1500 : 2400, ok ? undefined : "error");
}

async function post(url, payload) {
    const res = await fetchSyncPost(url, payload || {});
    if (!res) throw new Error("接口无响应：" + url);
    if (res.code !== 0) throw new Error(res.msg || ("接口返回错误：" + url));
    return res.data;
}

/* 思源当前是不是深色主题：最优先读思源官方配置 mode（0=浅色 1=深色），再看属性与背景色亮度 */
function siyuanIsDark() {
    try {
        const mode = window.siyuan && window.siyuan.config && window.siyuan.config.appearance
            ? window.siyuan.config.appearance.mode
            : null;
        if (mode === 1) return true;
        if (mode === 0) return false;
        const root = document.documentElement;
        const attr = (root.getAttribute("data-theme-mode") || "").toLowerCase();
        if (attr === "dark") return true;
        if (attr === "light") return false;
        const parseLum = (val) => {
            const s = String(val || "").trim();
            if (!s || s === "transparent") return null;
            const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
            if (hex) {
                const h = hex[1].length === 3
                    ? hex[1].split("").map((c) => c + c).join("")
                    : hex[1];
                const r = parseInt(h.slice(0, 2), 16);
                const g = parseInt(h.slice(2, 4), 16);
                const b = parseInt(h.slice(4, 6), 16);
                return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            }
            const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(s);
            if (!m) return null;
            if (m[4] !== undefined && +m[4] < 0.05) return null;
            return (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) / 255;
        };
        const lum = parseLum(getComputedStyle(root).getPropertyValue("--b3-theme-background"));
        if (lum !== null) return lum < 0.45;
        const body = document.body ? parseLum(getComputedStyle(document.body).backgroundColor) : null;
        return body !== null ? body < 0.45 : false;
    } catch (e) {
        return false;
    }
}

/* 插件自带提示条：固定在最顶层、实底不透明，避免被弹窗/底部遮挡 */
function showMessage(msg, timeout, type) {
    const text = String(msg == null ? "" : msg);
    if (!text) return;
    let wrap = document.querySelector(".swh-toasts");
    if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = "swh-toasts";
        document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "swh-toast" + (type === "error" ? " is-error" : "");
    const dot = document.createElement("i");
    dot.className = "swh-toast__dot";
    const span = document.createElement("span");
    span.textContent = text;
    el.appendChild(dot);
    el.appendChild(span);
    wrap.appendChild(el);
    let gone = false;
    const close = () => {
        if (gone) return;
        gone = true;
        el.classList.add("is-out");
        setTimeout(() => {
            el.remove();
            if (wrap && !wrap.children.length) wrap.remove();
        }, 180);
    };
    el.addEventListener("click", close);
    const ms = (typeof timeout === "number" && timeout > 0) ? timeout : 2400;
    setTimeout(close, ms);
}

/* ------------------------------------------------------------------ *
 * 图标（与项目管家同源风格；顶栏用内联 SVG，标签页用注册的 symbol）
 * ------------------------------------------------------------------ */

const HOUSE_PATH = "M12 3.4 3.9 10.2v8.9c0 .9.7 1.6 1.6 1.6h4c.6 0 1-.4 1-1v-3.9c0-.6.4-1 1-1h1c.6 0 1 .4 1 1v3.9c0 .6.4 1 1 1h4c.9 0 1.6-.7 1.6-1.6v-8.9z";
const ICONS = `<symbol id="swhHome" viewBox="0 0 24 24"><path d="${HOUSE_PATH}" fill="currentColor"/></symbol><symbol id="swhBookmarkTab" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.6 12h16.8M12 3.4c2.7 2.5 4.1 5.4 4.1 8.6s-1.4 6.1-4.1 8.6c-2.7-2.5-4.1-5.4-4.1-8.6s1.4-6.1 4.1-8.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></symbol>`;
const TOPBAR_ICON = `<svg viewBox="0 0 24 24"><path d="${HOUSE_PATH}" fill="currentColor"/></svg>`;

const ICON = {
    link: `<svg viewBox="0 0 24 24"><path d="M10.2 13.8a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.8 10.2a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    logo: `<svg viewBox="0 0 24 24"><path d="${HOUSE_PATH}" fill="currentColor"/></svg>`,
    home: `<svg viewBox="0 0 24 24"><path d="M4 11.2 12 4.2l8 7v7.3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.5 20v-5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
    pin: `<svg viewBox="0 0 24 24"><path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 1 0-13 0c0 4.8 6.5 11 6.5 11z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.3" fill="currentColor"/></svg>`,
    note: `<svg viewBox="0 0 24 24"><path d="M5 4.5h14a1.2 1.2 0 0 1 1.2 1.2v8.6L15.6 19H5A1.2 1.2 0 0 1 3.8 17.8V5.7A1.2 1.2 0 0 1 5 4.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15.2 19v-3.6a1 1 0 0 1 1-1h3.9M7.2 9h9.6M7.2 12.6h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    gear: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16.5 16.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    palette: `<svg viewBox="0 0 24 24"><path d="M12 3.6c-4.7 0-8.4 3.3-8.4 7.6 0 4.4 3.6 7.9 8.1 7.9h1.1c1.1 0 1.9-.8 1.9-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6h2.4c2.5 0 4.6-1.9 4.6-4.3 0-3.3-4.4-5.5-10.4-5.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.9" cy="11.2" r="1.25" fill="currentColor"/><circle cx="10.7" cy="7.9" r="1.25" fill="currentColor"/><circle cx="14.6" cy="8.2" r="1.25" fill="currentColor"/><circle cx="17.3" cy="11" r="1.25" fill="currentColor"/></svg>`,
    clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    plus: `<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    close: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    chevR: `<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevL: `<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevD: `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    edit: `<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
    copy: `<svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.2 8.5V6.4a2 2 0 0 0-2-2H6.5a2 2 0 0 0-2 2v6.7a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    trash: `<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6.5 7l1 12a2 2 0 0 0 2 1.8h5a2 2 0 0 0 2-1.8l1-12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    folder: `<svg viewBox="0 0 24 24"><path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    doc: `<svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3.5v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    check: `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.6L19 7.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    grip: `<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.7" fill="currentColor"/><circle cx="15" cy="6" r="1.7" fill="currentColor"/><circle cx="9" cy="12" r="1.7" fill="currentColor"/><circle cx="15" cy="12" r="1.7" fill="currentColor"/><circle cx="9" cy="18" r="1.7" fill="currentColor"/><circle cx="15" cy="18" r="1.7" fill="currentColor"/></svg>`,
    alert: `<svg viewBox="0 0 24 24"><path d="M12 4.5 21 19.5H3L12 4.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4.2M12 17.2v.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M7.5 14h3M13.5 14h3M7.5 17h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    chart: `<svg viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    moon: `<svg viewBox="0 0 24 24"><path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    help: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.9" r="1.1" fill="currentColor"/></svg>`,
    monitor: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="11.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 20h6M12 16v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    folderOpen: `<svg viewBox="0 0 24 24"><path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2.2h7a2 2 0 0 1 2 2v1.3H3.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 11h17l-1.6 7.1a1.8 1.8 0 0 1-1.8 1.4H5.4a1.8 1.8 0 0 1-1.8-1.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    book: `<svg viewBox="0 0 24 24"><path d="M12 6.6C10.4 5.3 8.2 4.6 5 4.6v13c3.2 0 5.4.7 7 2 1.6-1.3 3.8-2 7-2v-13c-3.2 0-5.4.7-7 2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6.6v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    gallery: `<svg viewBox="0 0 24 24"><rect x="3.2" y="4.5" width="17.6" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.6" cy="9.6" r="1.7" fill="currentColor"/><path d="M4 17l4.6-4.2 3.6 3.1 3.2-3 4.6 4.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    globe: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.6 12h16.8M12 3.4c2.7 2.5 4.1 5.4 4.1 8.6s-1.4 6.1-4.1 8.6c-2.7-2.5-4.1-5.4-4.1-8.6s1.4-6.1 4.1-8.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    external: `<svg viewBox="0 0 24 24"><path d="M9.5 5H19v9.5M19 5l-9 9M8.5 7H6a1.5 1.5 0 0 0-1.5 1.5V18A1.5 1.5 0 0 0 6 19.5h9.5A1.5 1.5 0 0 0 17 18v-2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    layout: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.3" y="3.5" width="7.2" height="4.4" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.3" y="10.1" width="7.2" height="10.4" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
    heartFill: `<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.4-7.5-9.4A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.8C19.5 15.6 12 20 12 20z" fill="currentColor"/></svg>`,
    zap: `<svg viewBox="0 0 24 24"><path d="M13 3L4.5 13.5H12L11 21l8.5-10.5H12L13 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    box: `<svg viewBox="0 0 24 24"><path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6L12 3.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 7.6 12 12l8-4.4M12 12v8.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    flame: `<svg viewBox="0 0 24 24"><path d="M12.3 3.2c.6 3.1-1.9 4.7-2.4 7.2-.2 1 .3 2 1.2 2.4.9.3 1.9-.2 2.3-1.2.4-1 .2-2.2-.2-3.1 2.7 1.2 4.8 3.7 4.8 6.8a6 6 0 1 1-12 0c0-3.3 2.5-5.7 4.2-8.2.9-1.3 1.5-2.5 2.1-3.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    hourglass: `<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5v3.1a4.5 4.5 0 0 0 2.1 3.8l2.4 1.6 2.4-1.6a4.5 4.5 0 0 0 2.1-3.8V3.5M7.5 20.5v-3.1a4.5 4.5 0 0 1 2.1-3.8l2.4-1.6 2.4 1.6a4.5 4.5 0 0 1 2.1 3.8v3.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    star: `<svg viewBox="0 0 24 24"><path d="M12 3.8l2.5 5.1 5.6.8-4 4 1 5.6L12 16.6 6.9 19.3l1-5.6-4-4 5.6-.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
    starFill: `<svg viewBox="0 0 24 24"><path d="M12 3.8l2.5 5.1 5.6.8-4 4 1 5.6L12 16.6 6.9 19.3l1-5.6-4-4 5.6-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
    film: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7.5 4.5v15M16.5 4.5v15M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4M7.5 12h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`
};

/* 顶部按钮下方的动态简笔猫（跟着主题色换色：蹭头、眨眼、摆尾、呼吸） */
const CAT_DOODLE = `<span class="swh-cat" aria-hidden="true">
<svg class="swh-cat__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-cat__inner">
        <path class="swh-cat__tail" d="M40 45c8.5 2 15-1.2 14.6-8.2-.3-4.6-3.8-6.6-6.6-4.6" stroke-width="5" stroke-linecap="round"/>
        <g class="swh-cat__head">
            <path class="swh-cat__ear" d="M17.5 20.5 14.6 6.2 27.4 13.4z"/>
            <path class="swh-cat__ear" d="M37 13.4 49.8 6.2 46.9 20.5z"/>
            <path class="swh-cat__earin" d="M19.2 17.6 18.3 10.4 24.4 14.2z"/>
            <path class="swh-cat__earin" d="M40 14.2 46.1 10.4 45.2 17.6z"/>
            <ellipse class="swh-cat__headbg" cx="32" cy="23.4" rx="16.6" ry="13.8"/>
            <ellipse class="swh-cat__blush" cx="20.6" cy="27.8" rx="2.9" ry="1.8"/>
            <ellipse class="swh-cat__blush" cx="43.4" cy="27.8" rx="2.9" ry="1.8"/>
            <g class="swh-cat__whiskers">
                <path d="M19.6 25.6 10.8 24.2M19.8 28 11.4 29.6"/>
                <path d="M44.4 25.6 53.2 24.2M44.2 28 52.6 29.6"/>
            </g>
            <ellipse class="swh-cat__eye" cx="25.6" cy="22.4" rx="1.95" ry="2.35"/>
            <ellipse class="swh-cat__eye" cx="38.4" cy="22.4" rx="1.95" ry="2.35"/>
            <path class="swh-cat__nose" d="M30.6 26.2h2.8l-1.4 1.5z"/>
            <path class="swh-cat__mouth" d="M32 27.7v1.5M32 29.2c-1.3 1.9-3.8 1.5-4.4-.2M32 29.2c1.3 1.9 3.8 1.5 4.4-.2"/>
        </g>
        <ellipse class="swh-cat__body" cx="28.4" cy="39.4" rx="13.6" ry="12.8"/>
        <ellipse class="swh-cat__belly" cx="28.4" cy="43" rx="7.4" ry="7.8"/>
        <ellipse class="swh-cat__paw" cx="22.6" cy="49.8" rx="3.7" ry="2.6"/>
        <ellipse class="swh-cat__paw" cx="34" cy="49.8" rx="3.7" ry="2.6"/>
    </g>
</svg>
</span>`;

/* 其它可换的桌宠（同一套配色变量：跟着主题色换，自带小动作） */
const DOG_DOODLE = `<span class="swh-cat swh-pet swh-pet--dog" aria-hidden="true">
<svg class="swh-cat__art swh-pet__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-pet__inner">
        <path class="swh-pet__tail" d="M41 44c8 1.5 11.5-4.5 8.6-10.4" stroke-width="5" stroke-linecap="round"/>
        <g class="swh-pet__head">
            <path class="swh-pet__ear" d="M19 15c-6 1-9.4 8-7 13.6 2.2 2.8 5.2-1.6 6.6-5z"/>
            <path class="swh-pet__ear" d="M45 15c6 1 9.4 8 7 13.6-2.2 2.8-5.2-1.6-6.6-5z"/>
            <ellipse class="swh-pet__body" cx="32" cy="23" rx="15.6" ry="13.6"/>
            <ellipse class="swh-pet__belly" cx="32" cy="28" rx="8.4" ry="6.4"/>
            <ellipse class="swh-pet__nose" cx="32" cy="25.4" rx="2.5" ry="1.8"/>
            <path class="swh-pet__mouth" d="M32 27v1.6M32 28.6c-1.3 1.8-3.6 1.4-4.2-.2M32 28.6c1.3 1.8 3.6 1.4 4.2-.2"/>
            <ellipse class="swh-pet__eye" cx="25.6" cy="20.8" rx="1.9" ry="2.3"/>
            <ellipse class="swh-pet__eye" cx="38.4" cy="20.8" rx="1.9" ry="2.3"/>
            <circle class="swh-pet__dot" cx="24.2" cy="16.6" r="1.5"/>
            <circle class="swh-pet__dot" cx="39.8" cy="16.6" r="1.5"/>
            <ellipse class="swh-pet__blush" cx="20.4" cy="26.4" rx="2.7" ry="1.7"/>
            <ellipse class="swh-pet__blush" cx="43.6" cy="26.4" rx="2.7" ry="1.7"/>
        </g>
        <ellipse class="swh-pet__body" cx="28.6" cy="39.2" rx="13.4" ry="12.6"/>
        <ellipse class="swh-pet__belly" cx="28.6" cy="42.6" rx="7.2" ry="7.6"/>
        <ellipse class="swh-pet__paw" cx="22.8" cy="49.6" rx="3.6" ry="2.5"/>
        <ellipse class="swh-pet__paw" cx="34" cy="49.6" rx="3.6" ry="2.5"/>
    </g>
</svg>
</span>`;

const OWL_DOODLE = `<span class="swh-cat swh-pet swh-pet--owl" aria-hidden="true">
<svg class="swh-cat__art swh-pet__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-pet__inner">
        <path class="swh-pet__body" d="M18 10l5 6-8 1z"/>
        <path class="swh-pet__body" d="M46 10l-5 6 8 1z"/>
        <g class="swh-pet__head">
            <ellipse class="swh-pet__body" cx="32" cy="28" rx="16.4" ry="19"/>
            <ellipse class="swh-pet__belly" cx="32" cy="34" rx="10" ry="11"/>
            <ellipse class="swh-pet__ear" cx="14.6" cy="30" rx="4.2" ry="8.4"/>
            <ellipse class="swh-pet__ear" cx="49.4" cy="30" rx="4.2" ry="8.4"/>
            <circle class="swh-pet__white" cx="25.2" cy="23.6" r="6"/>
            <circle class="swh-pet__white" cx="38.8" cy="23.6" r="6"/>
            <ellipse class="swh-pet__eye" cx="25.2" cy="23.6" rx="2.1" ry="2.5"/>
            <ellipse class="swh-pet__eye" cx="38.8" cy="23.6" rx="2.1" ry="2.5"/>
            <path class="swh-pet__nose" d="M29.6 28.6h4.8l-2.4 3z"/>
        </g>
        <ellipse class="swh-pet__paw" cx="24" cy="48.6" rx="3.4" ry="2.2"/>
        <ellipse class="swh-pet__paw" cx="40" cy="48.6" rx="3.4" ry="2.2"/>
    </g>
</svg>
</span>`;

const TREE_DOODLE = `<span class="swh-cat swh-pet swh-pet--tree" aria-hidden="true">
<svg class="swh-cat__art swh-pet__art" viewBox="0 0 64 54" fill="none">
    <g class="swh-pet__inner">
        <rect class="swh-pet__trunk" x="28.4" y="30" width="7.2" height="20" rx="3"/>
        <path class="swh-pet__trunk" d="M31.6 38c-3.4-2-5.2-4.6-6-7M32.6 36c3.4-2 5.4-4.6 6-7" stroke-width="2.6" stroke-linecap="round"/>
        <g class="swh-pet__canopy">
            <circle class="swh-pet__leaf" cx="32" cy="20" r="12.6"/>
            <circle class="swh-pet__leaf" cx="21.4" cy="27" r="9.2"/>
            <circle class="swh-pet__leaf" cx="42.6" cy="27" r="9.6"/>
            <circle class="swh-pet__leaf2" cx="27" cy="17" r="5.2"/>
            <circle class="swh-pet__leaf2" cx="39" cy="23" r="4"/>
            <circle class="swh-pet__fruit" cx="23.6" cy="24.6" r="1.9"/>
            <circle class="swh-pet__fruit" cx="37.2" cy="15.6" r="1.9"/>
            <circle class="swh-pet__fruit" cx="41.6" cy="29.4" r="1.9"/>
        </g>
        <ellipse class="swh-pet__shadow" cx="32" cy="50.6" rx="11" ry="2.4"/>
    </g>
</svg>
</span>`;

const PET_DOODLES = { cat: CAT_DOODLE, dog: DOG_DOODLE, owl: OWL_DOODLE, tree: TREE_DOODLE };

/* ------------------------------------------------------------------ *
 * 默认配置 / 数据规整
 * ------------------------------------------------------------------ */

function defaultConfig() {
    return {
        skin: "indigo",
        customSkins: [],
        hiddenSkins: [],
        themeMode: "light",
        name: "宇哥",
        showGreeting: true,
        quoteMode: "daily",
        quoteText: "",
        hiddenCards: [],
        cardOrder: CARD_KEYS.slice(),
        cardCols: {},
        railOrder: RAIL_KEYS.slice(),
        dockHiddenCards: [],
        dockCardOrder: CARD_KEYS.slice(),
        dockRailOrder: RAIL_KEYS.slice(),
        navOrder: NAV_MID_KEYS.slice(),
        hiddenNav: [],
        wideCards: [],
        quickGroupActive: "",
        galleryStyle: "collage",
        galleryAlbum: "",
        recentCount: 8,
        noteCount: 5,
        weekStart: 1,
        weatherCity: WEATHER_DEFAULT_CITY,
        diaryNotebook: "",
        diaryPath: "/日记/{yyyy}/{yyyy-MM-dd}",
        noteMode: "local",
        noteDoc: { id: "", title: "" },
        openOnLaunch: false,
        openHomeOnCloseAll: true,
        proKey: "",
        usageSince: "",
        pet: "cat",
        ambience: "theme"
    };
}

function normalizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const cfg = Object.assign(defaultConfig(), src);
    const rawHidden = Array.isArray(cfg.hiddenSkins) ? cfg.hiddenSkins : [];
    cfg.hiddenSkins = rawHidden.filter((k, i) => typeof k === "string" && SKINS.some((s) => s.key === k) && !isFixedSkin(k) && rawHidden.indexOf(k) === i);
    const rawCustom = Array.isArray(cfg.customSkins) ? cfg.customSkins : [];
    const custom = [];
    rawCustom.forEach((x) => {
        if (!x || typeof x !== "object" || typeof x.key !== "string" || !/^#[0-9a-fA-F]{6}$/.test(x.color || "")) return;
        if (custom.some((c) => c.key === x.key)) return;
        custom.push({ key: x.key, name: String(x.name || "自定义").slice(0, 16) || "自定义", color: x.color.toLowerCase(), custom: true });
    });
    cfg.customSkins = custom;
    if (cfg.skin !== SYSTEM_SKIN_KEY && !allSkinsOf(cfg).some((s) => s.key === cfg.skin)) cfg.skin = "indigo";
    if (!THEME_MODES.some((m) => m.key === cfg.themeMode)) cfg.themeMode = "light";
    cfg.name = String(cfg.name == null ? "" : cfg.name).slice(0, 16);
    cfg.showGreeting = cfg.showGreeting !== false;
    cfg.quoteMode = cfg.quoteMode === "fixed" ? "fixed" : "daily";
    cfg.quoteText = String(cfg.quoteText == null ? "" : cfg.quoteText).slice(0, 80);
    const hidden = Array.isArray(cfg.hiddenCards) ? cfg.hiddenCards : [];
    cfg.hiddenCards = hidden.filter((k, i) => CARDS.some((c) => c.key === k) && hidden.indexOf(k) === i);
    cfg.cardOrder = normalizeOrder(cfg.cardOrder, CARD_KEYS);
    const rawCols = cfg.cardCols && typeof cfg.cardCols === "object" ? cfg.cardCols : {};
    const cleanCols = {};
    Object.keys(rawCols).forEach((k) => {
        if (CARD_KEYS.includes(k) && (rawCols[k] === 1 || rawCols[k] === 2)) cleanCols[k] = rawCols[k];
    });
    cfg.cardCols = cleanCols;
    const rawRail = Array.isArray(cfg.railOrder) ? cfg.railOrder : [];
    cfg.railOrder = normalizeOrder(cfg.railOrder, RAIL_KEYS);
    // 老配置没有天气卡片时把它放到右栏最上面，打开主页就能看到
    if (!rawRail.includes("weather")) cfg.railOrder = ["weather"].concat(cfg.railOrder.filter((k) => k !== "weather"));
    // 思源侧栏（Dock）里的个人主页有独立的卡片开关与顺序；旧配置默认沿用主页设置
    const dockHidden = Array.isArray(src.dockHiddenCards) ? src.dockHiddenCards : cfg.hiddenCards.slice();
    cfg.dockHiddenCards = dockHidden.filter((k, i) => CARDS.some((c) => c.key === k) && dockHidden.indexOf(k) === i);
    cfg.dockCardOrder = Array.isArray(src.dockCardOrder) ? normalizeOrder(src.dockCardOrder, CARD_KEYS) : cfg.cardOrder.slice();
    cfg.dockRailOrder = Array.isArray(src.dockRailOrder) ? normalizeOrder(src.dockRailOrder, RAIL_KEYS) : cfg.railOrder.slice();
    cfg.navOrder = normalizeOrder(cfg.navOrder, NAV_MID_KEYS);
    const hiddenNav = Array.isArray(cfg.hiddenNav) ? cfg.hiddenNav : [];
    cfg.hiddenNav = hiddenNav.filter((k, i) => NAV_MID_KEYS.includes(k) && hiddenNav.indexOf(k) === i);
    const wide = Array.isArray(cfg.wideCards) ? cfg.wideCards : [];
    cfg.wideCards = wide.filter((k, i) => CARD_KEYS.includes(k) && wide.indexOf(k) === i);
    cfg.quickGroupActive = String(cfg.quickGroupActive || "");
    if (!GALLERY_STYLE_KEYS.includes(cfg.galleryStyle)) cfg.galleryStyle = "collage";
    cfg.galleryAlbum = String(cfg.galleryAlbum == null ? "" : cfg.galleryAlbum).slice(0, 120);
    cfg.recentCount = clampInt(cfg.recentCount, 3, 30, 8);
    cfg.noteCount = clampInt(cfg.noteCount, 3, 30, 5);
    cfg.weekStart = Number(cfg.weekStart) === 0 ? 0 : 1;
    cfg.weatherCity = String(cfg.weatherCity == null ? WEATHER_DEFAULT_CITY : cfg.weatherCity).trim().slice(0, 24) || WEATHER_DEFAULT_CITY;
    cfg.diaryNotebook = String(cfg.diaryNotebook || "");
    cfg.diaryPath = String(cfg.diaryPath || "/日记/{yyyy}/{yyyy-MM-dd}");
    cfg.noteMode = cfg.noteMode === "append" ? "append" : "local";
    const nd = cfg.noteDoc && typeof cfg.noteDoc === "object" ? cfg.noteDoc : {};
    cfg.noteDoc = { id: String(nd.id || ""), title: String(nd.title || "") };
    cfg.openOnLaunch = !!cfg.openOnLaunch;
    cfg.openHomeOnCloseAll = cfg.openHomeOnCloseAll !== false;
    cfg.proKey = String(cfg.proKey == null ? "" : cfg.proKey).replace(/\s+/g, "");
    cfg.usageSince = String(cfg.usageSince || "");
    if (!PETS.some((p) => p.key === cfg.pet)) cfg.pet = "cat";
    delete cfg.layout;
    if (!AMBIENCES.some((a) => a.key === cfg.ambience)) cfg.ambience = "theme";
    return cfg;
}

function normalizeQuick(raw) {
    const out = { groups: [], items: [] };
    const src = raw && typeof raw === "object" ? raw : {};
    const seenG = new Set(["default"]);
    (Array.isArray(src.groups) ? src.groups : []).forEach((g) => {
        if (!g || !g.id || seenG.has(String(g.id))) return;
        seenG.add(String(g.id));
        out.groups.push({ id: String(g.id), name: String(g.name || "分组").slice(0, 20) });
    });
    const seen = new Set();
    (Array.isArray(src.items) ? src.items : []).forEach((it) => {
        if (!it || !it.id || seen.has(String(it.id))) return;
        seen.add(String(it.id));
        const gid = it.group && out.groups.some((g) => g.id === it.group) ? String(it.group) : "default";
        out.items.push({
            id: String(it.id),
            title: String(it.title || "未命名文档").slice(0, 120),
            path: String(it.path || ""),
            group: gid
        });
    });
    return out;
}

function normalizeNotes(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const items = (Array.isArray(src.items) ? src.items : []).filter((n) => n && n.id && String(n.text || "").trim()).map((n) => ({
        id: String(n.id),
        text: String(n.text).slice(0, 2000),
        ts: Number(n.ts) || Date.now(),
        pinned: !!n.pinned
    }));
    return { items };
}

function normalizeUsage(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const days = {};
    if (src.days && typeof src.days === "object") {
        Object.keys(src.days).forEach((k) => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(k)) {
                const v = Number(src.days[k]);
                if (isFinite(v) && v > 0) days[k] = Math.round(v);
            }
        });
    }
    return { since: String(src.since || (src.since === 0 ? "" : "")), days };
}

function normalizeTodos(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const items = (Array.isArray(src.items) ? src.items : []).filter((t) => t && t.id && String(t.text || "").trim()).map((t) => ({
        id: String(t.id),
        text: String(t.text).slice(0, 300),
        done: !!t.done,
        important: !!t.important,
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || "")) ? String(t.date) : fmtDateKey(new Date()),
        ts: Number(t.ts) || Date.now()
    }));
    return { items };
}

function normalizeBookmarkUrl(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return "";
    if (s.startsWith("//")) s = "https:" + s;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
    try {
        const u = new URL(s);
        if (u.protocol !== "http:" && u.protocol !== "https:") return "";
        return u.href.slice(0, 1000);
    } catch (e) { return ""; }
}
function normalizeBookmarkIcon(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return "";
    if (s.startsWith("//")) s = "https:" + s;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
    try {
        const u = new URL(s);
        if (u.protocol !== "http:" && u.protocol !== "https:") return "";
        return u.href.slice(0, 1000);
    } catch (e) { return ""; }
}
function bookmarkHost(url) {
    try { return new URL(url).hostname.replace(/^www\./i, ""); } catch (e) { return ""; }
}
function bookmarkIconUrl(b) {
    if (b && b.icon) return b.icon;
    try { const u = new URL(b && b.url); return u.origin + "/favicon.ico"; } catch (e) { return ""; }
}
/* ------------------------------------------------------------------ *
 * 订阅管理（螺旋日历卡片）数据与内置图标
 * ------------------------------------------------------------------ */

const SUB_CURRENCIES = [
    { key: "CNY", symbol: "¥", label: "CNY (¥)" },
    { key: "USD", symbol: "$", label: "USD ($)" },
    { key: "EUR", symbol: "€", label: "EUR (€)" }
];
const SUB_CYCLES = [
    { key: "monthly", label: "每月" },
    { key: "yearly", label: "每年" },
    { key: "weekly", label: "每周" }
];
const SUB_MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SUB_WEEK_FULL = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const SUB_WEEK_SHORT = ["一", "二", "三", "四", "五", "六", "日"];

const SUB_PRESETS = [
    {
        key: "notion", name: "Notion", color: "#ffffff", darkBorder: true, defaultAmount: 10.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" stroke="#e5e7eb"/><path d="M9.6 10.7 21.8 9.8c1.5-.1 1.9.3 3 1.1l3.6 2.6c.6.4.8.6.8 1v12.1c0 .9-.3 1.4-1.4 1.5l-13.9.8c-.8 0-1.2-.1-1.6-.6l-2.9-3.8c-.5-.6-.7-1.1-.7-1.8V12.1c0-.8.3-1.3.9-1.4z" fill="#111111"/><path d="M10.4 11.4 21.6 10.6c1-.1 1.3.1 2 .7l3.2 2.3-13.4.8-3-3z" fill="#ffffff"/><path d="M13.6 15.1 27.6 14.2v12.1c0 .4-.2.6-.7.6l-12.7.7c-.4 0-.6-.2-.6-.6V15.1z" fill="#ffffff"/><path d="M16.1 17.5h3.1l3.8 5.9v-5.2l-1.1-.2v-.8l3.5-.2v.8l-.9.2v8.1l-1.7.1-4.3-6.7v5.9l1.1.2v.8l-3.5.2v-.8l1-.2v-7.1l-1-.2v-.8z" fill="#111111"/></svg>`
    },
    {
        key: "google_one", name: "Google One", color: "#ffffff", darkBorder: true, defaultAmount: 1.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" stroke="#e5e7eb"/><path d="M19.8 9.2l-6.6 5.2a2.1 2.1 0 0 0-.3 2.9 2.1 2.1 0 0 0 2.9.3l2.6-2V25a2.1 2.1 0 0 0 4.2 0V10.8a2.1 2.1 0 0 0-2.8-1.6z" fill="#4285F4"/><path d="M19.8 9.2l-6.6 5.2a2.1 2.1 0 0 0 1.3 3.7c.5 0 .9-.2 1.3-.5l6.4-5a2.1 2.1 0 0 0-2.4-3.4z" fill="#EA4335"/><path d="M13.2 14.4a2.1 2.1 0 0 0 .3 2.9l1 .8 4.4-3.5-3.4-2-2.3 1.8z" fill="#FBBC04"/><path d="M18.4 20.5V25a2.1 2.1 0 0 0 4.2 0v-6.2l-4.2 1.7z" fill="#34A853"/></svg>`
    },
    {
        key: "spotify", name: "Spotify", color: "#1ed760", defaultAmount: 12.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#1ed760"/><circle cx="18" cy="18" r="11.5" fill="#1ed760"/><path d="M10.5 14.4c5-1.5 10.9-1.2 15.2 1.3" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><path d="M11.6 18.6c4.2-1.2 9.1-.9 12.7 1.2" stroke="#111" stroke-width="2.1" stroke-linecap="round"/><path d="M12.7 22.6c3.4-.9 7.3-.7 10.2 1" stroke="#111" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    {
        key: "figma", name: "Figma", color: "#1e1e1e", defaultAmount: 16.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#1e1e1e"/><path d="M14.5 12a3.5 3.5 0 0 1 3.5-3.5H18v7h-.0A3.5 3.5 0 0 1 14.5 12z" fill="#f24e1e"/><path d="M18 8.5h3.5a3.5 3.5 0 0 1 0 7H18v-7z" fill="#ff7262"/><path d="M18 15.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z" transform="translate(3.5 0)" fill="#1abcfe"/><path d="M14.5 19a3.5 3.5 0 0 1 3.5-3.5v7a3.5 3.5 0 0 1-3.5-3.5z" fill="#a259ff"/><path d="M14.5 26a3.5 3.5 0 0 1 3.5-3.5v3.5a3.5 3.5 0 0 1-7 0z" transform="translate(3.5 0)" fill="#0acf83"/></svg>`
    },
    {
        key: "dropbox", name: "Dropbox", color: "#0061ff", defaultAmount: 11.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#0061ff"/><path d="M18 13.8l-5.8 3.7L6.4 13.8 12.2 10l5.8 3.8zM29.6 13.8l-5.8 3.7-5.8-3.7 5.8-3.8 5.8 3.8zM6.4 21.2l5.8-3.7 5.8 3.7-5.8 3.8-5.8-3.8zM18 21.2l5.8-3.7 5.8 3.7-5.8 3.8-5.8-3.8zM18 22.4l5.8 3.8-5.8 3.8-5.8-3.8 5.8-3.8z" fill="#fff"/></svg>`
    },
    {
        key: "netflix", name: "Netflix", color: "#111111", defaultAmount: 17.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#111111"/><path d="M12 8h4.2v20H12V8zM19.8 8H24v20h-4.2V8z" fill="#b20710"/><path d="M12 8h4.2l7.8 20h-4.2L12 8z" fill="#e50914"/></svg>`
    },
    {
        key: "icloud", name: "iCloud+", color: "#2d9cdb", defaultAmount: 2.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="url(#icg)"/><defs><linearGradient id="icg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#56ccf2"/><stop offset="1" stop-color="#2f80ed"/></linearGradient></defs><path d="M12.5 24h11.3a4.2 4.2 0 0 0 .8-8.3A5.8 5.8 0 0 0 13.4 14a4.5 4.5 0 0 0-.9 10z" fill="#fff"/></svg>`
    },
    {
        key: "chatgpt", name: "ChatGPT", color: "#10a37f", defaultAmount: 20.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#10a37f"/><circle cx="18" cy="18" r="7.5" stroke="#fff" stroke-width="2.2"/><path d="M18 10.5v7.5l6.2 3.6M11.8 21.6 18 18" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
        key: "youtube", name: "YouTube", color: "#ff0000", defaultAmount: 13.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#ff0000"/><rect x="7" y="11" width="22" height="14" rx="4" fill="#fff"/><path d="M15.8 14.5l6.2 3.5-6.2 3.5v-7z" fill="#ff0000"/></svg>`
    },
    {
        key: "github", name: "GitHub", color: "#24292e", defaultAmount: 4.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#24292e"/><path d="M18 8.5a9.5 9.5 0 0 0-3 18.5c.5.1.7-.2.7-.5v-1.8c-2.7.6-3.2-1.1-3.2-1.1-.4-1.1-1-1.4-1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.8.8.1-.6.3-1.1.6-1.3-2.1-.2-4.4-1.1-4.4-4.7 0-1 .4-1.9 1-2.6-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.7 1 1.6 1 2.6 0 3.7-2.2 4.5-4.4 4.7.3.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A9.5 9.5 0 0 0 18 8.5z" fill="#fff"/></svg>`
    },
    {
        key: "apple", name: "Apple One", color: "#111827", defaultAmount: 19.95,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#111827"/><path d="M21.4 12.1c.9-1.1 1.5-2.5 1.3-4.1-1.3.1-2.9.9-3.8 2-.8.9-1.5 2.4-1.3 3.9 1.4.1 2.9-.7 3.8-1.8zM24.9 19.4c0-2.4 2-3.5 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.4 0 1.9.8 3.1.8 1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.3-.9-2.3-4.2z" fill="#fff"/></svg>`
    },
    {
        key: "adobe", name: "Adobe CC", color: "#fa0f00", defaultAmount: 54.99,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#fa0f00"/><path d="M21 9h7v18L21 9zM15 9H8v18L15 9zm3 6.7l4.4 11.3h-3l-1.3-3.6h-3.1l3-7.7z" fill="#fff"/></svg>`
    },
    {
        key: "bilibili", name: "B站大会员", color: "#fb7299", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#fb7299"/><path d="M12.2 10.5 15 13.3M23.8 10.5 21 13.3" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/><rect x="8.5" y="13.5" width="19" height="13.2" rx="3.8" fill="none" stroke="#ffffff" stroke-width="2.1"/><path d="M13.4 18.8l2.2-.8M22.6 18.8l-2.2-.8" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/><path d="M15.4 22.3c.7.7 1.6 1 2.6 1s1.9-.3 2.6-1" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round"/></svg>`
    },
    {
        key: "netease_music", name: "网易云音乐", color: "#e60026", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#e60026"/><path d="M23.2 12.2c-1.7-.7-3.4.3-3.6 2.1l-.4 5.7c-.2 2.4-2.3 4.1-4.7 3.8-2-.2-3.4-2-3.2-4 .2-1.8 1.8-3.1 3.6-2.9.9.1 1.7.6 2.2 1.3" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/><path d="M19.8 10.8a7.8 7.8 0 0 1 6.7 9.2c-.7 4.2-4.7 7-8.9 6.3-4.3-.7-7.2-4.7-6.5-9a7.6 7.6 0 0 1 3.7-5.3" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/></svg>`
    },
    {
        key: "qq_music", name: "QQ音乐", color: "#31c27c", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#ffd83b"/><circle cx="18" cy="18" r="10.2" fill="#31c27c"/><path d="M16.6 21.8v-7.6l6.2-1.4v7.1" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="14.9" cy="22.1" rx="2.4" ry="1.9" fill="#ffffff"/><ellipse cx="21.1" cy="20.4" rx="2.4" ry="1.9" fill="#ffffff"/></svg>`
    },
    {
        key: "iqiyi", name: "爱奇艺", color: "#00be06", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#00be06"/><circle cx="18" cy="18" r="9.2" fill="#ffffff"/><path d="M15.8 13.8l7 4.2-7 4.2v-8.4z" fill="#00be06"/></svg>`
    },
    {
        key: "tencent_video", name: "腾讯视频", color: "#ffffff", darkBorder: true, defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" stroke="#e5e7eb"/><path d="M11 10.6c0-1.4 1.6-2.3 2.8-1.5l12.6 7.4c1.2.7 1.2 2.4 0 3.1l-12.6 7.4c-1.2.7-2.8-.1-2.8-1.5V10.6z" fill="#ff6a00"/><path d="M11 15.6l15.4 1c1.2.7 1.2 2.4 0 3.1L11 25.4v-9.8z" fill="#007dff" opacity="0.9"/><path d="M11 18.8l8.8-5.1 6.6 3.9c.7.4.9 1.1.8 1.7L11 20.4v-1.6z" fill="#63d314"/></svg>`
    },
    {
        key: "baidu_pan", name: "百度网盘", color: "#06a7ff", defaultAmount: 25.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#06a7ff"/><path d="M13.5 23.2h9.2a4.3 4.3 0 0 0 .8-8.5 5.4 5.4 0 0 0-9.9-1.2 4.9 4.9 0 0 0-.1 9.7z" fill="#ffffff"/><path d="M14.3 18.6a2.3 2.3 0 1 1 3.7 1.8m3.7-1.8a2.3 2.3 0 1 1-3.7 1.8" stroke="#06a7ff" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    {
        key: "aliyun_pan", name: "阿里云盘", color: "#637dff", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="url(#apg)"/><defs><linearGradient id="apg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#8b9aff"/><stop offset="1" stop-color="#5368f5"/></linearGradient></defs><path d="M18 9.2l7.6 4.4v8.8L18 26.8l-7.6-4.4v-8.8L18 9.2z" stroke="#ffffff" stroke-width="2.1" stroke-linejoin="round"/><path d="M14.5 18.1a3.5 3.5 0 0 1 7 0c0 1.4-.8 2.6-2 3.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
        key: "jd_plus", name: "京东PLUS", color: "#1c1d21", defaultAmount: 99.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#1c1d21"/><path d="M9.5 23.2l2-9.2 4.5 3.6L18 11.2l2 6.4 4.5-3.6 2 9.2H9.5z" fill="url(#jpg)"/><defs><linearGradient id="jpg" x1="9" y1="11" x2="27" y2="24" gradientUnits="userSpaceOnUse"><stop stop-color="#f7dca4"/><stop offset="1" stop-color="#cfa15a"/></linearGradient></defs><rect x="9.5" y="24.5" width="17" height="2.2" rx="1.1" fill="#e2bb75"/></svg>`
    },
    {
        key: "wps", name: "WPS会员", color: "#e83a30", defaultAmount: 15.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#e83a30"/><path d="M9.2 12.2l4.8 11.8L18 15.2l4 8.8 4.8-11.8" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    {
        key: "dedao", name: "得到", color: "#ff6b00", defaultAmount: 30.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#ff6b00"/><circle cx="18" cy="18" r="8.2" fill="none" stroke="#ffffff" stroke-width="2.4"/><circle cx="15.2" cy="16.5" r="1.5" fill="#ffffff"/><circle cx="20.8" cy="16.5" r="1.5" fill="#ffffff"/><path d="M15.4 20.6l2.6 2 2.6-2" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    {
        key: "taobao", name: "88VIP", color: "#ff5000", defaultAmount: 88.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="url(#tbg)"/><defs><linearGradient id="tbg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#ff8a00"/><stop offset="1" stop-color="#ff4d00"/></linearGradient></defs><path d="M18 9.2l8.8 8.8-8.8 8.8-8.8-8.8L18 9.2z" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linejoin="round"/><text x="18" y="21.4" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800" font-family="system-ui,-apple-system,sans-serif">88</text></svg>`
    },
    {
        key: "weread", name: "微信读书", color: "#1e88e5", defaultAmount: 19.00,
        svg: `<svg viewBox="0 0 36 36" fill="none"><rect width="36" height="36" rx="9" fill="#1e88e5"/><path d="M9.5 12.6c2.8-.6 5.6 0 8.5 1.9 2.9-1.9 5.7-2.5 8.5-1.9v11.6c-2.8-.5-5.6.1-8.5 1.9-2.9-1.8-5.7-2.4-8.5-1.9V12.6z" fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M18 14.5v11.5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>`
    }
];

function subCurrencySymbol(code) {
    const c = SUB_CURRENCIES.find((x) => x.key === code);
    return c ? c.symbol : "¥";
}

function fmtSubMoney(amount, currency = "CNY") {
    const n = Number(amount);
    const val = isFinite(n) && n >= 0 ? n : 0;
    return `${subCurrencySymbol(currency)}${val.toFixed(2)}`;
}

function defaultSubsData(baseDate) {
    const d = baseDate instanceof Date && !isNaN(baseDate.getTime()) ? baseDate : new Date();
    const y = d.getFullYear();
    const m = pad2(d.getMonth() + 1);
    const mk = (day) => `${y}-${m}-${pad2(day)}`;
    return {
        initialized: true,
        items: [
            { id: "sub_notion", name: "Notion", amount: 10.00, currency: "CNY", cycle: "monthly", startDate: mk(2), iconKey: "notion", iconUrl: "", emoji: "", color: "#111111", note: "示例数据，可编辑或删除", enabled: true },
            { id: "sub_google_one", name: "Google One", amount: 1.99, currency: "CNY", cycle: "monthly", startDate: mk(6), iconKey: "google_one", iconUrl: "", emoji: "", color: "#4285F4", note: "示例数据，可编辑或删除", enabled: true },
            { id: "sub_spotify", name: "Spotify", amount: 12.99, currency: "CNY", cycle: "monthly", startDate: mk(18), iconKey: "spotify", iconUrl: "", emoji: "", color: "#1ed760", note: "示例数据，可编辑或删除", enabled: true },
            { id: "sub_figma", name: "Figma", amount: 16.00, currency: "CNY", cycle: "monthly", startDate: mk(21), iconKey: "figma", iconUrl: "", emoji: "", color: "#1e1e1e", note: "示例数据，可编辑或删除", enabled: true },
            { id: "sub_dropbox", name: "Dropbox", amount: 11.99, currency: "CNY", cycle: "monthly", startDate: mk(24), iconKey: "dropbox", iconUrl: "", emoji: "", color: "#0061ff", note: "示例数据，可编辑或删除", enabled: true },
            { id: "sub_netflix", name: "Netflix", amount: 17.99, currency: "CNY", cycle: "monthly", startDate: mk(28), iconKey: "netflix", iconUrl: "", emoji: "", color: "#111111", note: "示例数据，可编辑或删除", enabled: true }
        ],
        paid: {
            [`sub_notion:${mk(2)}`]: true,
            [`sub_google_one:${mk(6)}`]: true
        }
    };
}

/* ------------------------------------------------------------------ *
 * 快捷模板 / 我的装备 / 习惯打卡 / 倒数日 数据模型与工具
 * ------------------------------------------------------------------ */

const MINI_ICONS = {
    audio: `<svg viewBox="0 0 16 16"> <path d="M2.8 9.2V8a5.2 5.2 0 1 1 10.4 0v1.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="8.2" width="3.2" height="5.2" rx="1.5"/> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="10.8" y="8.2" width="3.2" height="5.2" rx="1.5"/> </svg>`,
    bolt: `<svg viewBox="0 0 16 16"> <path fill="currentColor" d="M8.85 1.5a.75.75 0 0 1 .65.95L8.4 6.5h3.85a.75.75 0 0 1 .6 1.2l-5.7 6.8a.75.75 0 0 1-1.3-.65L7 9.5H3.75a.75.75 0 0 1-.6-1.2l5.15-6.55a.75.75 0 0 1 .55-.25Z"/> </svg>`,
    book: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M2 4.2c0-.95.75-1.7 1.7-1.7h2.1c1.1 0 1.95.65 2.2 1.55.25-.9 1.1-1.55 2.2-1.55h2.1c.95 0 1.7.75 1.7 1.7v7.9c0 .95-.75 1.7-1.7 1.7h-2.1c-.95 0-1.75.45-2.2 1.1-.45-.65-1.25-1.1-2.2-1.1H3.7c-.95 0-1.7-.75-1.7-1.7Z"/> <path d="M8 4.2v9.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> <path d="M4.2 6h1.6M4.2 8.8h1.6M10.2 6h1.6M10.2 8.8h1.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/> </svg>`,
    camera: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M2 6a2.25 2.25 0 0 1 2.25-2.25H5l.9-1.25h4.2l.9 1.25h.75A2.25 2.25 0 0 1 14 6v5.25A2.25 2.25 0 0 1 11.75 13.5H4.25A2.25 2.25 0 0 1 2 11.25Z"/> <circle cx="8" cy="8.6" r="2.3" fill="none" stroke="currentColor" stroke-width="1.5"/> </svg>`,
    clipboard: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="3" y="2.5" width="10" height="12" rx="2.25"/> <rect fill="currentColor" x="5.5" y="1.5" width="5" height="2.4" rx="1.15"/> <path d="M5.5 7.5h5M5.5 10.5h3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    droplet: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 2c2.8 3.6 4.5 6.1 4.5 8.1A4.5 4.5 0 0 1 3.5 10.1C3.5 8.1 5.2 5.6 8 2Z"/> <path d="M6.2 10.4a2.2 2.2 0 0 0 1.8 1.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    gear: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.5" y="4" width="13" height="8.5" rx="2.25"/> <path d="M4.2 7h.01M6.7 7h.01M9.2 7h.01M11.7 7h.01M5 9.8h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    home: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3.25 7.1 8 3.35l4.75 3.75v5.15c0 .94-.76 1.7-1.7 1.7H4.95c-.94 0-1.7-.76-1.7-1.7Z"/> <path fill="currentColor" d="M6.65 14v-3.3c0-.74.6-1.35 1.35-1.35s1.35.61 1.35 1.35V14Z"/> <path d="m2.1 7.7 5.35-4.22a.85.85 0 0 1 1.1 0l5.35 4.22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>`,
    language: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="2.5" width="12" height="11" rx="2.75"/> <path d="M5.2 11.2 8 4.8l2.8 6.4M6.2 9.1h3.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>`,
    laptop: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2.5" y="3" width="11" height="8" rx="1.75"/> <path d="M1.5 12.5h13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/> </svg>`,
    meditate: `<svg viewBox="0 0 16 16"> <circle fill="currentColor" cx="8" cy="4.2" r="1.75"/> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3.2 11.6c0-2.1 2.15-3.8 4.8-3.8s4.8 1.7 4.8 3.8a1.75 1.75 0 0 1-1.75 1.75h-6.1A1.75 1.75 0 0 1 3.2 11.6Z"/> <path d="M2.2 12.2h11.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    moon: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M13.2 10.1A5.6 5.6 0 0 1 5.9 2.8a5.75 5.75 0 1 0 7.3 7.3Z"/> <path d="M11.6 3.1v2.2M10.5 4.2h2.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/> </svg>`,
    nas: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2.5" y="2" width="11" height="12" rx="2.25"/> <path d="M5.2 5v6M8 5v6M10.8 5v6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> <circle fill="currentColor" cx="8" cy="12.6" r="0.8"/> </svg>`,
    other: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 1.8 13.5 4.8v6.4L8 14.2 2.5 11.2V4.8Z"/> <path d="M2.5 4.8 8 7.8l5.5-3M8 7.8v6.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>`,
    pen: `<svg viewBox="0 0 16 16"> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3 13h10"/> <path d="m3 13 1-3.4 6.7-6.7a1.5 1.5 0 0 1 2.1 2.1L6.1 11.7 3 13Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/> <path d="M3 13.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    phone: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="4" y="1.5" width="8" height="13" rx="2.25"/> <path d="M6.8 12.2h2.4M7 3.8h2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> </svg>`,
    run: `<svg viewBox="0 0 16 16"> <circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="10.2" cy="3.4" r="1.75"/> <path d="M4.5 6.8 7 5.5l2.2 1.4L11.5 9M7.2 7.2 6.4 10.6l3.1 1.4-.4 2.5M6.4 10.6 3.5 13.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>`,
    sparkle: `<svg viewBox="0 0 16 16"> <path fill="currentColor" d="M8 1.5c.35 2.9 1.6 4.15 4.5 4.5-2.9.35-4.15 1.6-4.5 4.5-.35-2.9-1.6-4.15-4.5-4.5 2.9-.35 4.15-1.6 4.5-4.5Z"/> <path class="icon-secondary" opacity="0.38" fill="currentColor" d="M12.2 9.4c.2 1.35.8 1.95 2.15 2.15-1.35.2-1.95.8-2.15 2.15-.2-1.35-.8-1.95-2.15-2.15 1.35-.2 1.95-.8 2.15-2.15Z"/> </svg>`,
    tablet: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2.5" y="2" width="11" height="12" rx="2.25"/> <circle fill="currentColor" cx="8" cy="11.8" r="0.9"/> </svg>`,
    travel: `<svg viewBox="0 0 16 16"> <circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="4.2" cy="10.8" r="2.4"/> <circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="11.8" cy="10.8" r="2.4"/> <path d="M4.2 10.8 6.8 6.2h2.8l2.2 4.6M6.8 6.2 5.4 4.2M9.6 6.2 10.4 4.2h1.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>`,
    weekly: `<svg viewBox="0 0 16 16"> <rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2.5" y="2" width="9.5" height="12" rx="2.25"/> <path d="M5 6h4.5M5 9h2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/> <path d="m9.2 12.8 4.1-4.1a1.15 1.15 0 0 0-1.6-1.6l-4.1 4.1L7 13.5l2.2-.7Z" fill="currentColor"/> </svg>`,
    sun: `<svg viewBox="0 0 16 16"><circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="8" cy="8" r="3.5"/><path d="M8 1.8v1.35M8 12.85v1.35M1.8 8h1.35M12.85 8h1.35M3.6 3.6l.95.95M11.45 11.45l.95.95M12.4 3.6l-.95.95M4.55 11.45l-.95.95" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    dumbbell: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="5.5" width="2.4" height="5" rx="1.15"/><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="11.6" y="5.5" width="2.4" height="5" rx="1.15"/><rect fill="currentColor" x="4" y="4.25" width="2.3" height="7.5" rx="1.15"/><rect fill="currentColor" x="9.7" y="4.25" width="2.3" height="7.5" rx="1.15"/><path d="M6.3 8h3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    coffee: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M2.5 6.25h8.25v4.1a3.15 3.15 0 0 1-3.15 3.15H5.65A3.15 3.15 0 0 1 2.5 10.35Z"/><path d="M10.75 7.25h1.35a1.65 1.65 0 0 1 0 3.3h-1.35M5 4.25V3M8.25 4.25V2.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 6.25h8.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    apple: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 5.1c-1.15-.75-2.8-.65-3.8.55-1.1 1.3-1.2 3.7-.35 5.45.7 1.4 1.85 2.4 2.9 2.4.55 0 .9-.25 1.25-.25s.7.25 1.25.25c1.05 0 2.2-1 2.9-2.4.85-1.75.75-4.15-.35-5.45-1-1.2-2.65-1.3-3.8-.55Z"/><path d="M8 5.1c.15-1.35.95-2.35 2.25-2.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path fill="currentColor" d="M8.4 4.25c.85-1.25 2.2-1.85 3.35-1.55-.25 1.2-1.15 2.25-2.55 2.4Z"/></svg>`,
    pill: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="m6.1 6.1 3.8 3.8-2.05 2.05a2.7 2.7 0 0 1-3.8-3.8Z"/><path fill="currentColor" d="m8.15 4.05a2.7 2.7 0 0 1 3.8 3.8L9.9 9.9 6.1 6.1Z"/></svg>`,
    heart: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 13.75S2.25 10.6 2.25 6.75A3.2 3.2 0 0 1 8 4.8a3.2 3.2 0 0 1 5.75 1.95c0 3.85-5.75 7-5.75 7Z"/><path fill="currentColor" d="M8 13.75S2.25 10.6 2.25 6.75A3.2 3.2 0 0 1 8 4.8Z"/></svg>`,
    leaf: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M13.5 2.5C8.5 2.5 3.75 5.25 3.5 10.6c-.04.85.65 1.55 1.5 1.5 5.35-.25 8.5-4.75 8.5-9.6Z"/><path d="M3 13.25c1.5-2.1 4.1-4.35 7.4-6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    clock: `<svg viewBox="0 0 16 16"><circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="8" cy="8" r="5.75"/><path d="M8 4.75V8l2.35 1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    target: `<svg viewBox="0 0 16 16"><circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="8" cy="8" r="5.75"/><circle cx="8" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="1.45" fill="currentColor"/></svg>`,
    calendar: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="3.5" width="12" height="10.5" rx="2.25"/><path fill="currentColor" d="M2 5.75C2 4.51 3.01 3.5 4.25 3.5h7.5c1.24 0 2.25 1.01 2.25 2.25V6.6H2Z"/><path d="M5.5 2v2.25M10.5 2v2.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="5.75" cy="9.8" r="1" fill="currentColor"/><circle cx="9.25" cy="9.8" r="1" fill="currentColor"/></svg>`,
    code: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="2.75" width="12.5" height="10.5" rx="2.5"/><path d="m6.1 5.75-2.25 2.25 2.25 2.25m3.8-4.5 2.25 2.25-2.25 2.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    bulb: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 2a4.5 4.5 0 0 0-2.65 8.15c.45.35.75.85.85 1.35h3.6c.1-.5.4-1 .85-1.35A4.5 4.5 0 0 0 8 2Z"/><path d="M6.25 12h3.5M6.75 14h2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    graduation: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M4.25 7.5v3.15c0 1.15 1.75 2.1 3.75 2.1s3.75-.95 3.75-2.1V7.5L8 9.25Z"/><path fill="currentColor" d="M7.5 3.15a1.15 1.15 0 0 1 1 0l5.35 2.55a.55.55 0 0 1 0 1L8.5 9.25a1.15 1.15 0 0 1-1 0L2.15 6.7a.55.55 0 0 1 0-1Z"/><path d="M13.5 6.75v3.75" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    folder: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M2 4.75C2 3.51 3.01 2.5 4.25 2.5h2.1c.48 0 .93.23 1.21.62l.54.76c.22.3.57.47.94.47h2.71c1.24 0 2.25 1.01 2.25 2.25v5.15C14 12.99 12.99 14 11.75 14h-7.5C3.01 14 2 12.99 2 11.75Z"/><path fill="currentColor" d="M2 7.5c0-.64.51-1.15 1.15-1.15h9.7c.64 0 1.15.51 1.15 1.15v4.25C14 12.99 12.99 14 11.75 14h-7.5C3.01 14 2 12.99 2 11.75Z"/></svg>`,
    music: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" d="M6.25 11.25V4.2l6.5-1.45v7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4.5" cy="11.5" r="2.1" fill="currentColor"/><circle cx="11" cy="10" r="2.1" fill="currentColor"/></svg>`,
    palette: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 2.25a5.75 5.75 0 1 0 1.55 11.29c.7-.2.95-.95.6-1.56a1.35 1.35 0 0 1 1.15-2.03h1.05A1.65 1.65 0 0 0 14 8.3 6.05 6.05 0 0 0 8 2.25Z"/><circle cx="5.75" cy="6.25" r="1" fill="currentColor"/><circle cx="8.75" cy="5.25" r="1" fill="currentColor"/><circle cx="11.1" cy="7.25" r="1" fill="currentColor"/><circle cx="5.6" cy="9.5" r="1" fill="currentColor"/></svg>`,
    wallet: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="3.5" width="12" height="9.5" rx="2.25"/><path fill="currentColor" d="M10.25 6.75H14v3h-3.75a1.5 1.5 0 0 1 0-3Z"/><path d="M4.5 3.5l5.25-1.15c.65-.15 1.25.35 1.25 1V3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    paw: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 8.2c-1.85 0-3.5 1.55-3.5 3.15 0 1.05.85 1.8 1.9 1.8.65 0 1.1-.25 1.6-.25s.95.25 1.6.25c1.05 0 1.9-.75 1.9-1.8C11.5 9.75 9.85 8.2 8 8.2Z"/><circle cx="3.8" cy="7.25" r="1.25" fill="currentColor"/><circle cx="6.45" cy="4.65" r="1.3" fill="currentColor"/><circle cx="9.55" cy="4.65" r="1.3" fill="currentColor"/><circle cx="12.2" cy="7.25" r="1.25" fill="currentColor"/></svg>`,
    film: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="3" width="12" height="10" rx="2.25"/><path fill="currentColor" d="M6.8 6.15a.6.6 0 0 1 .9-.52l3.1 1.85a.6.6 0 0 1 0 1.04l-3.1 1.85a.6.6 0 0 1-.9-.52Z"/></svg>`,
    game: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M4.6 4.5h6.8c1.65 0 2.85 1.5 2.55 3.1l-.55 3.15a1.85 1.85 0 0 1-3.1.95l-1.15-1.1H6.85L5.7 11.7a1.85 1.85 0 0 1-3.1-.95L2.05 7.6C1.75 6 2.95 4.5 4.6 4.5Z"/><path d="M5.5 6.6v2.3M4.35 7.75h2.3" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><circle cx="10.25" cy="7.1" r=".8" fill="currentColor"/><circle cx="11.5" cy="8.35" r=".8" fill="currentColor"/></svg>`,
    star: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8 2.15c.28 0 .54.16.66.41l1.55 3.14 3.46.5c.58.09.82.8.4 1.22l-2.51 2.44.59 3.45c.1.58-.51 1.02-1.03.75L8 12.43l-3.12 1.63c-.52.27-1.13-.17-1.03-.75l.59-3.45-2.51-2.44c-.42-.42-.18-1.13.4-1.22l3.46-.5 1.55-3.14c.12-.25.38-.41.66-.41Z"/><path fill="currentColor" d="M8 2.15c-.28 0-.54.16-.66.41L5.79 5.7l-3.46.5c-.58.09-.82.8-.4 1.22l2.51 2.44-.59 3.45c-.1.58.51 1.02 1.03.75L8 12.43Z"/></svg>`,
    doc: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3 3.75C3 2.78 3.78 2 4.75 2h4.6L13 5.65v6.6C13 13.22 12.22 14 11.25 14h-6.5C3.78 14 3 13.22 3 12.25Z"/><path fill="currentColor" d="M9.35 2v2.5c0 .64.51 1.15 1.15 1.15H13Z"/><path d="M5.5 8.5h5M5.5 11h3.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    meeting: `<svg viewBox="0 0 16 16"><circle class="icon-secondary" opacity="0.38" fill="currentColor" cx="10.8" cy="5.6" r="2.1"/><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M8.5 13c.2-1.85 1.5-3.1 3.1-3.1 1.25 0 2.2.75 2.4 1.95.1.6-.35 1.15-.95 1.15Z"/><circle fill="currentColor" cx="5.8" cy="5.25" r="2.35"/><path fill="currentColor" d="M2 12.65C2.2 10.6 3.8 9.25 5.8 9.25s3.6 1.35 3.8 3.4c.06.6-.42 1.1-1.02 1.1H3.02c-.6 0-1.08-.5-1.02-1.1Z"/></svg>`,
    journal: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2.75" y="2" width="10.5" height="12" rx="2"/><path fill="currentColor" d="M2.75 4c0-1.1.9-2 2-2H5.8v12H4.75c-1.1 0-2-.9-2-2Z"/><path d="M7.85 5.6h3.15M7.85 8.35h2.25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    kanban: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="2.25" width="3.4" height="11.5" rx="1.2"/><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="6.3" y="2.25" width="3.4" height="8.2" rx="1.2"/><rect fill="currentColor" x="10.6" y="2.25" width="3.4" height="10" rx="1.2"/></svg>`,
    mindmap: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" d="M6.25 8h2.1c1 0 1.35-3.25 2.4-3.25h.9M8.35 8c1 0 1.35 3.25 2.4 3.25h.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><rect fill="currentColor" x="1.75" y="6" width="4.75" height="4" rx="1.4"/><circle cx="12.5" cy="4.75" r="1.75" fill="currentColor"/><circle cx="12.5" cy="11.25" r="1.75" fill="currentColor"/></svg>`,
    table: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="2.5" width="12" height="11" rx="2.25"/><path fill="currentColor" d="M2 4.75C2 3.51 3.01 2.5 4.25 2.5h7.5C12.99 2.5 14 3.51 14 4.75V6.1H2Z"/><path d="M2.25 9.75h11.5M6.75 6.1v7.25" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>`,
    bookmark: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3.75 3.75C3.75 2.78 4.53 2 5.5 2h5c.97 0 1.75.78 1.75 1.75v10.1a.45.45 0 0 1-.72.36L8 11.6l-3.53 2.61a.45.45 0 0 1-.72-.36Z"/><path fill="currentColor" d="M3.75 3.75C3.75 2.78 4.53 2 5.5 2h5c.97 0 1.75.78 1.75 1.75V5.5h-8.5Z"/></svg>`,
    tag: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M2.25 4c0-.97.78-1.75 1.75-1.75h3.35c.46 0 .91.18 1.24.51l4.85 4.85a1.75 1.75 0 0 1 0 2.48l-3.35 3.35a1.75 1.75 0 0 1-2.48 0L2.76 8.59a1.75 1.75 0 0 1-.51-1.24Z"/><circle cx="5.75" cy="5.75" r="1.25" fill="currentColor"/></svg>`,
    inbox: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3.6 2.5h8.8c.78 0 1.46.53 1.65 1.29l.95 4.11v3.85c0 1.1-.9 2-2 2H3c-1.1 0-2-.9-2-2V7.9l.95-4.11A1.7 1.7 0 0 1 3.6 2.5Z"/><path fill="currentColor" d="M1 8.5h4.25c.35 1.05 1.35 1.8 2.75 1.8s2.4-.75 2.75-1.8H15v3.25c0 1.1-.9 2-2 2H3c-1.1 0-2-.9-2-2Z"/></svg>`,
    mail: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="3.25" width="12.5" height="9.5" rx="2.25"/><path d="m3.1 5.1 4.15 3.1a1.25 1.25 0 0 0 1.5 0l4.15-3.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    briefcase: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="4.75" width="12.5" height="8.75" rx="2.25"/><path d="M5.75 4.75v-1c0-.7.55-1.25 1.25-1.25h2c.7 0 1.25.55 1.25 1.25v1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path fill="currentColor" d="M1.75 7c0-1.24 1.01-2.25 2.25-2.25h8c1.24 0 2.25 1.01 2.25 2.25v1.65H1.75Z"/><rect fill="currentColor" x="6.75" y="7.85" width="2.5" height="1.75" rx=".75"/></svg>`,
    chart: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" d="M2.5 3.25v9.5h11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect fill="currentColor" x="4.5" y="8" width="2" height="3.25" rx=".8"/><rect fill="currentColor" x="7.75" y="5.5" width="2" height="5.75" rx=".8"/><rect fill="currentColor" x="11" y="3.75" width="2" height="7.5" rx=".8"/></svg>`,
    flag: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M4.25 2.75h7.6c.75 0 1.2.8.8 1.43l-1.45 2.32 1.45 2.32c.4.63-.05 1.43-.8 1.43h-7.6Z"/><path d="M4 2.5v11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    pin: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M5.25 2.75h5.5l-.65 3.6 1.65 1.65v1.25H4.25V8l1.65-1.65Z"/><rect fill="currentColor" x="4.5" y="2" width="7" height="1.75" rx=".88"/><path d="M8 9.25V14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    monitor: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="2.5" width="12.5" height="8.5" rx="2"/><path d="M8 11v2.5M5.25 13.5h5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    desktop: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="2" y="5.25" width="12" height="5.5" rx="2"/><rect fill="currentColor" x="4.25" y="7.4" width="3.5" height="1.2" rx=".6"/><circle cx="11.5" cy="8" r=".85" fill="currentColor"/></svg>`,
    watch: `<svg viewBox="0 0 16 16"><rect fill="currentColor" x="5.5" y="1.5" width="5" height="2.6" rx="1"/><rect fill="currentColor" x="5.5" y="11.9" width="5" height="2.6" rx="1"/><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="3.5" y="3.5" width="9" height="9" rx="2.75"/><path d="M8 6.1V8l1.45.95" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    projector: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="4.5" width="12.5" height="7" rx="2.25"/><circle cx="10.25" cy="8" r="2.15" fill="currentColor"/><path d="M4.25 8h2.25M4.5 11.5v1.5M11.5 11.5v1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    speaker: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="3.5" y="2" width="9" height="12" rx="2.25"/><circle cx="8" cy="5.25" r="1.15" fill="currentColor"/><circle cx="8" cy="10" r="2.25" fill="currentColor"/></svg>`,
    router: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="1.75" y="8.25" width="12.5" height="5" rx="1.8"/><path d="M4.5 8.25 3.6 3.25M11.5 8.25l.9-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="5" cy="10.75" r=".85" fill="currentColor"/><circle cx="8" cy="10.75" r=".85" fill="currentColor"/><circle cx="11" cy="10.75" r=".85" fill="currentColor"/></svg>`,
    ssd: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="3.25" y="2" width="9.5" height="12" rx="2.25"/><rect fill="currentColor" x="3.25" y="10.25" width="9.5" height="3.75" rx="1.5"/><circle cx="10.25" cy="12.1" r=".75" fill="currentColor" opacity="0.35"/><path d="M5.75 5.25h4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    mouse: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="4" y="2" width="8" height="12" rx="4"/><path d="M8 4.75v2.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    mic: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="5.5" y="2" width="5" height="7.5" rx="2.5"/><path d="M3.75 7.75a4.25 4.25 0 0 0 8.5 0M8 12v2M5.75 14h4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    power: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="3.5" y="5.25" width="9" height="8.5" rx="2.25"/><path d="M6 2.25v3M10 2.25v3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path fill="currentColor" d="M8.5 7.25 6.4 9.75h1.55l-.45 2 2.1-2.5H8.05Z"/></svg>`,
    chair: `<svg viewBox="0 0 16 16"><rect class="icon-secondary" opacity="0.38" fill="currentColor" x="4.5" y="2" width="7" height="6.25" rx="2"/><rect fill="currentColor" x="3.25" y="8.75" width="9.5" height="2.25" rx="1.1"/><path d="M8 11v2.75M5.25 13.75h5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    car: `<svg viewBox="0 0 16 16"><path class="icon-secondary" opacity="0.38" fill="currentColor" d="M3.6 7 4.8 4.15c.28-.66.93-1.1 1.65-1.1h3.1c.72 0 1.37.44 1.65 1.1L12.4 7h.35c.83 0 1.5.67 1.5 1.5v2.25c0 .7-.55 1.25-1.25 1.25H3c-.7 0-1.25-.55-1.25-1.25V8.5c0-.83.67-1.5 1.5-1.5Z"/><circle cx="4.6" cy="11.85" r="1.45" fill="currentColor"/><circle cx="11.4" cy="11.85" r="1.45" fill="currentColor"/><path d="M4.5 9.25h7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`
};

const EMOJI_TO_MINI = {
    "📋": "clipboard",
    "📝": "weekly",
    "📖": "book",
    "⚡": "bolt",
    "🏃": "run",
    "✨": "sparkle",
    "🌙": "moon",
    "💧": "droplet",
    "🔤": "language",
    "🧘": "meditate",
    "✍️": "pen",
    "✍": "pen",
    "📱": "phone",
    "💻": "laptop",
    "📲": "tablet",
    "🎧": "audio",
    "📷": "camera",
    "⌨️": "gear",
    "⌨": "gear",
    "🖥️": "nas",
    "🖥": "nas",
    "🏠": "home",
    "🚲": "travel",
    "📦": "other"
};

function renderMiniIcon(raw, fallbackKey) {
    const s = String(raw || "").trim();
    if (s && MINI_ICONS[s]) return MINI_ICONS[s];
    if (s && EMOJI_TO_MINI[s] && MINI_ICONS[EMOJI_TO_MINI[s]]) return MINI_ICONS[EMOJI_TO_MINI[s]];
    if (s) return esc(s);
    const fb = fallbackKey && MINI_ICONS[fallbackKey] ? fallbackKey : "bolt";
    return MINI_ICONS[fb];
}

const MINI_ICON_LIST = [
    { key: "clipboard", label: "清单" },
    { key: "weekly", label: "周报" },
    { key: "book", label: "阅读" },
    { key: "bolt", label: "快捷" },
    { key: "pen", label: "写作" },
    { key: "sparkle", label: "复盘" },
    { key: "run", label: "运动" },
    { key: "moon", label: "睡眠" },
    { key: "droplet", label: "喝水" },
    { key: "language", label: "外语" },
    { key: "meditate", label: "冥想" },
    { key: "phone", label: "手机" },
    { key: "laptop", label: "电脑" },
    { key: "tablet", label: "平板" },
    { key: "audio", label: "耳机" },
    { key: "camera", label: "相机" },
    { key: "gear", label: "外设" },
    { key: "nas", label: "存储" },
    { key: "home", label: "居家" },
    { key: "travel", label: "出行" },
    { key: "sun", label: "早起" },
    { key: "dumbbell", label: "健身" },
    { key: "coffee", label: "咖啡" },
    { key: "apple", label: "饮食" },
    { key: "pill", label: "补剂" },
    { key: "heart", label: "健康" },
    { key: "leaf", label: "户外" },
    { key: "clock", label: "专注" },
    { key: "target", label: "目标" },
    { key: "calendar", label: "日程" },
    { key: "code", label: "编程" },
    { key: "bulb", label: "灵感" },
    { key: "graduation", label: "学习" },
    { key: "folder", label: "整理" },
    { key: "music", label: "音乐" },
    { key: "palette", label: "绘画" },
    { key: "wallet", label: "记账" },
    { key: "paw", label: "宠物" },
    { key: "film", label: "观影" },
    { key: "game", label: "游戏" },
    { key: "star", label: "重要" },
    { key: "doc", label: "文档" },
    { key: "meeting", label: "会议" },
    { key: "journal", label: "日记" },
    { key: "kanban", label: "看板" },
    { key: "mindmap", label: "脑图" },
    { key: "table", label: "表格" },
    { key: "bookmark", label: "书签" },
    { key: "tag", label: "标签" },
    { key: "inbox", label: "收集箱" },
    { key: "mail", label: "邮件" },
    { key: "briefcase", label: "工作" },
    { key: "chart", label: "数据" },
    { key: "flag", label: "里程碑" },
    { key: "pin", label: "置顶" },
    { key: "other", label: "其他" }
];

function resolveMiniIconKey(raw, fallback) {
    const s = String(raw || "").trim();
    if (s && MINI_ICONS[s]) return s;
    if (s && EMOJI_TO_MINI[s] && MINI_ICONS[EMOJI_TO_MINI[s]]) return EMOJI_TO_MINI[s];
    return fallback && MINI_ICONS[fallback] ? fallback : "bolt";
}

const TPL_PRIORITY_KEYS = new Set(["clipboard", "weekly", "doc", "meeting", "journal", "kanban", "mindmap", "table", "bookmark", "tag", "inbox", "mail", "briefcase", "chart", "flag", "pin", "book", "pen", "sparkle", "bolt", "code", "calendar", "folder", "bulb"]);

function miniIconPickerHTML(selected, act, fieldAttr) {
    const sel = resolveMiniIconKey(selected, "bolt");
    const list = act === "tpl-icon"
        ? [...MINI_ICON_LIST.filter((it) => TPL_PRIORITY_KEYS.has(it.key)), ...MINI_ICON_LIST.filter((it) => !TPL_PRIORITY_KEYS.has(it.key))]
        : MINI_ICON_LIST;
    const btns = list.map((it) => `<button type="button" class="swh-icopick__btn${it.key === sel ? " is-on" : ""}" data-act="${act}" data-val="${it.key}" title="${it.label}" aria-label="${it.label}">${MINI_ICONS[it.key]}</button>`).join("");
    return `<input type="hidden" ${fieldAttr} value="${esc(sel)}"><div class="swh-icopick">${btns}</div>`;
}

function defaultTemplatesData() {
    return {
        items: [
            { id: "tpl_meeting", name: "会议纪要", icon: "clipboard", box: "", path: "/会议纪要/{YYYY-MM-DD} 会议纪要", tplPath: "", content: "# {YYYY-MM-DD} 会议纪要\n\n- **参与人**：\n- **核心议题**：\n\n## 讨论要点\n\n-\n\n## 待办与负责人\n\n- [ ] " },
            { id: "tpl_weekly", name: "周报复盘", icon: "weekly", box: "", path: "/周报/{YYYY-MM-DD} 周报", tplPath: "", content: "# {YYYY-MM-DD} 周报复盘\n\n## 本周完成\n\n-\n\n## 下周计划\n\n- [ ] \n\n## 反思与收获\n\n" },
            { id: "tpl_reading", name: "读书笔记", icon: "book", box: "", path: "/读书笔记/{MM月DD日} 读书笔记", tplPath: "", content: "# 书名\n\n- **作者**：\n- **日期**：{YYYY-MM-DD}\n\n## 核心摘录\n\n> \n\n## 我的思考\n\n" }
        ]
    };
}

function normalizeTemplates(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return defaultTemplatesData();
    const items = raw.items.filter((x) => x && x.name).map((x) => ({
        id: String(x.id || uid("tpl")),
        name: String(x.name || "").trim().slice(0, 32),
        icon: String(x.icon || "bolt").trim().slice(0, 16) || "bolt",
        box: String(x.box || "").trim(),
        path: String(x.path || "/{YYYY-MM-DD} 新建文档").trim(),
        tplPath: String(x.tplPath || "").trim(),
        content: String(x.content || "")
    }));
    return { items };
}

function renderTemplatePlaceholders(str, d) {
    const dt = d || new Date();
    const Y = String(dt.getFullYear());
    const M = pad2(dt.getMonth() + 1);
    const D = pad2(dt.getDate());
    const h = pad2(dt.getHours());
    const m = pad2(dt.getMinutes());
    return String(str || "")
        .replace(/\{YYYY-MM-DD\}/g, `${Y}-${M}-${D}`)
        .replace(/\{YYYY\}/g, Y)
        .replace(/\{MM\}/g, M)
        .replace(/\{DD\}/g, D)
        .replace(/\{MM月DD日\}/g, `${dt.getMonth() + 1}月${dt.getDate()}日`)
        .replace(/\{HH:mm\}/g, `${h}:${m}`);
}

const ASSET_CATEGORIES = [
    { key: "phone", label: "手机", icon: MINI_ICONS.phone },
    { key: "laptop", label: "电脑", icon: MINI_ICONS.laptop },
    { key: "desktop", label: "主机", icon: MINI_ICONS.desktop },
    { key: "monitor", label: "显示器", icon: MINI_ICONS.monitor },
    { key: "tablet", label: "平板", icon: MINI_ICONS.tablet },
    { key: "watch", label: "手表", icon: MINI_ICONS.watch },
    { key: "audio", label: "耳机", icon: MINI_ICONS.audio },
    { key: "speaker", label: "音响", icon: MINI_ICONS.speaker },
    { key: "mic", label: "麦克风", icon: MINI_ICONS.mic },
    { key: "camera", label: "相机", icon: MINI_ICONS.camera },
    { key: "projector", label: "投影仪", icon: MINI_ICONS.projector },
    { key: "gear", label: "键盘", icon: MINI_ICONS.gear },
    { key: "mouse", label: "鼠标", icon: MINI_ICONS.mouse },
    { key: "nas", label: "NAS", icon: MINI_ICONS.nas },
    { key: "ssd", label: "硬盘", icon: MINI_ICONS.ssd },
    { key: "router", label: "路由器", icon: MINI_ICONS.router },
    { key: "power", label: "充电器", icon: MINI_ICONS.power },
    { key: "game", label: "游戏机", icon: MINI_ICONS.game },
    { key: "chair", label: "桌椅", icon: MINI_ICONS.chair },
    { key: "home", label: "家电", icon: MINI_ICONS.home },
    { key: "car", label: "汽车", icon: MINI_ICONS.car },
    { key: "travel", label: "出行", icon: MINI_ICONS.travel },
    { key: "other", label: "其他", icon: MINI_ICONS.other }
];

/* ---------------- 影音墙（电影 / 剧集 · 豆瓣联动） ---------------- */

const MOVIE_STATUS_LIST = [
    { key: "watching", label: "在看" },
    { key: "want", label: "想看" },
    { key: "watched", label: "已看" }
];

const MOVIE_TYPE_LIST = [
    { key: "movie", label: "电影" },
    { key: "tv", label: "剧集" }
];

function defaultMoviesData() {
    return { items: [] };
}

function parseDoubanId(input) {
    const s = String(input || "").trim();
    if (!s) return "";
    const m = s.match(/douban\.com\/(?:movie\/)?subject\/(\d{4,12})/i);
    if (m) return m[1];
    if (/^\d{5,11}$/.test(s)) return s;
    return "";
}

function normalizeMovieUrl(url, doubanId) {
    const u = String(url || "").trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (doubanId) return `https://movie.douban.com/subject/${doubanId}/`;
    return "";
}

function normalizeMovies(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const list = Array.isArray(src.items) ? src.items : [];
    const seen = new Set();
    const items = [];
    for (const r of list) {
        if (!r || typeof r !== "object") continue;
        const title = String(r.title || "").trim().slice(0, 80);
        if (!title) continue;
        const id = typeof r.id === "string" && r.id ? r.id : uid("mov");
        if (seen.has(id)) continue;
        seen.add(id);
        const type = r.type === "tv" ? "tv" : "movie";
        const status = ["watching", "want", "watched"].includes(r.status) ? r.status : "want";
        const doubanId = parseDoubanId(r.doubanId || r.doubanUrl || "");
        const rawScore = Number(r.doubanScore);
        const doubanScore = Number.isFinite(rawScore) && rawScore > 0 ? Math.min(10, Math.round(rawScore * 10) / 10) : 0;
        const rawMy = Number(r.myRating);
        const myRating = Number.isFinite(rawMy) && rawMy > 0 ? Math.min(5, Math.max(0, Math.round(rawMy))) : 0;
        const epTotal = Math.max(0, Math.min(9999, Math.round(Number(r.epTotal) || 0)));
        const epCur = Math.max(0, Math.min(epTotal || 9999, Math.round(Number(r.epCur) || 0)));
        const poster = String(r.poster || "").trim().replace(/^http:\/\//i, "https://");
        items.push({
            id,
            title,
            originalTitle: String(r.originalTitle || "").trim().slice(0, 100),
            type,
            status,
            year: String(r.year || "").trim().replace(/[^\d]/g, "").slice(0, 4),
            genres: String(r.genres || "").trim().slice(0, 60),
            poster: isValidPosterUrl(poster) ? poster : "",
            doubanId,
            doubanUrl: normalizeMovieUrl(r.doubanUrl, doubanId),
            doubanScore,
            myRating,
            epCur,
            epTotal,
            note: String(r.note || "").trim().slice(0, 300),
            doubanComment: String(r.doubanComment || "").trim().slice(0, 400),
            doubanCommentAuthor: String(r.doubanCommentAuthor || "").trim().slice(0, 60),
            doubanCommentVotes: Math.max(0, Math.round(Number(r.doubanCommentVotes) || 0)),
            docId: typeof r.docId === "string" ? r.docId.trim() : "",
            addedAt: Number(r.addedAt) || Date.now(),
            updatedAt: Number(r.updatedAt) || Number(r.addedAt) || Date.now()
        });
    }
    return { items };
}

function moviePosterHue(title) {
    const s = String(title || "film");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h) % 360;
}

function decodeHtmlEntities(s) {
    return String(s || "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function parseDoubanSubjectHTML(html, fallbackId) {
    const text = String(html || "");
    const out = {
        doubanId: String(fallbackId || ""),
        doubanUrl: fallbackId ? `https://movie.douban.com/subject/${fallbackId}/` : "",
        title: "",
        originalTitle: "",
        type: "movie",
        year: "",
        genres: "",
        poster: "",
        doubanScore: 0,
        epTotal: 0
    };
    /* 1. JSON-LD 优先 */
    const ldMatch = text.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (ldMatch && ldMatch[1]) {
        try {
            const cleanJson = ldMatch[1].trim().replace(/[\r\n\t]+/g, " ");
            const ld = JSON.parse(cleanJson);
            if (ld && typeof ld === "object") {
                const rawName = decodeHtmlEntities(ld.name || "").trim();
                if (rawName) {
                    const parts = rawName.split(/\s+/);
                    if (parts.length > 1 && /[\u4e00-\u9fa5]/.test(parts[0]) && !/[\u4e00-\u9fa5]/.test(parts[parts.length - 1])) {
                        const zhParts = [];
                        const origParts = [];
                        let inOrig = false;
                        for (const tok of parts) {
                            if (!inOrig && /[\u4e00-\u9fa5]/.test(tok)) zhParts.push(tok);
                            else { inOrig = true; origParts.push(tok); }
                        }
                        out.title = zhParts.join(" ") || rawName;
                        out.originalTitle = origParts.join(" ");
                    } else {
                        out.title = rawName;
                    }
                }
                if (ld.image) out.poster = String(ld.image).trim().replace(/^http:\/\//i, "https://");
                if (ld.datePublished) {
                    const ym = String(ld.datePublished).match(/(\d{4})/);
                    if (ym) out.year = ym[1];
                }
                if (Array.isArray(ld.genre)) out.genres = ld.genre.map((g) => decodeHtmlEntities(g)).filter(Boolean).slice(0, 4).join(" / ");
                else if (typeof ld.genre === "string") out.genres = decodeHtmlEntities(ld.genre);
                if (ld.aggregateRating && ld.aggregateRating.ratingValue) {
                    const sc = Number(ld.aggregateRating.ratingValue);
                    if (Number.isFinite(sc) && sc > 0) out.doubanScore = Math.round(sc * 10) / 10;
                }
                if (ld["@type"] === "TVSeries") out.type = "tv";
                if (ld.url) {
                    const idM = parseDoubanId(ld.url);
                    if (idM) {
                        out.doubanId = idM;
                        out.doubanUrl = `https://movie.douban.com/subject/${idM}/`;
                    }
                }
            }
        } catch (e) { /* fallback to regex */ }
    }
    /* 2. HTML Meta / DOM 兜底 */
    if (!out.title) {
        const mTitle = text.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)
            || text.match(/<span[^>]*property=["']v:itemreviewed["'][^>]*>([^<]+)<\/span>/i);
        if (mTitle) out.title = decodeHtmlEntities(mTitle[1]).replace(/\s*\(豆瓣\)\s*$/, "").trim();
    }
    if (!out.poster) {
        const mImg = text.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
        if (mImg) out.poster = decodeHtmlEntities(mImg[1]).trim().replace(/^http:\/\//i, "https://");
    }
    if (!out.doubanScore) {
        const mScore = text.match(/class=["'][^"']*rating_num[^"']*["'][^>]*>\s*([\d.]+)\s*</i);
        if (mScore) {
            const sc = Number(mScore[1]);
            if (Number.isFinite(sc) && sc > 0) out.doubanScore = Math.round(sc * 10) / 10;
        }
    }
    if (!out.year) {
        const mYear = text.match(/class=["']year["'][^>]*>\(?(\d{4})\)?</i);
        if (mYear) out.year = mYear[1];
    }
    const mEp = text.match(/集数:<\/span>\s*(\d+)/i);
    if (mEp) {
        out.epTotal = Math.max(0, parseInt(mEp[1], 10) || 0);
        if (out.epTotal > 1) out.type = "tv";
    }
    const topCmt = parseDoubanTopCommentHTML(text);
    if (topCmt && topCmt.content) {
        out.doubanComment = topCmt.content;
        out.doubanCommentAuthor = topCmt.author;
        out.doubanCommentVotes = topCmt.votes;
    }
    return out;
}

function parseDoubanTopCommentHTML(html) {
    const text = String(html || "");
    if (!text) return null;
    const parts = text.split(/<div[^>]*class=["'][^"']*\bcomment-item\b[^"']*["'][^>]*>/i);
    if (parts.length < 2) return null;
    let best = null;
    for (let i = 1; i < parts.length; i++) {
        const seg = parts[i].slice(0, 4000);
        const mShort = seg.match(/<span[^>]*class=["'][^"']*\bshort\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
        if (!mShort) continue;
        const content = decodeHtmlEntities(mShort[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 400);
        if (!content) continue;
        const mVotes = seg.match(/class=["'][^"']*\bvotes\b[^"']*["'][^>]*>\s*(\d+)\s*</i);
        const votes = mVotes ? (parseInt(mVotes[1], 10) || 0) : 0;
        const mAuthor = seg.match(/class=["'][^"']*\bcomment-info\b[^"']*["'][\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
        const author = mAuthor ? decodeHtmlEntities(mAuthor[1].replace(/<[^>]+>/g, "")).trim().slice(0, 60) : "";
        if (!best || votes > best.votes) {
            best = { content, author, votes };
        }
    }
    return best;
}

async function doubanFetchTopComment(id) {
    if (!id) return null;
    const ref = `https://movie.douban.com/subject/${id}/`;
    try {
        const html = await doubanProxyGet(`https://movie.douban.com/subject/${id}/comments?sort=new_score&status=P`, { referer: ref });
        const best = parseDoubanTopCommentHTML(html);
        if (best && best.content) return best;
    } catch (e) { /* fallback to subject page */ }
    try {
        const html = await doubanProxyGet(ref, { referer: "https://movie.douban.com/" });
        const best = parseDoubanTopCommentHTML(html);
        if (best && best.content) return best;
    } catch (e) { /* ignore */ }
    return null;
}

const MOVIE_POSTER_DIR = "/data/public/swc-homepage/posters";
const MOVIE_POSTER_PREFIX = "/public/swc-homepage/posters";

function isValidPosterUrl(u) {
    const s = String(u || "").trim();
    return /^(\/public\/|\/assets\/|https?:\/\/|data:image\/)/i.test(s);
}

function doubanRandBid() {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let s = "";
    for (let i = 0; i < 11; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
}

function doubanNodeGetBuffer(url, opts, depth) {
    const hop = depth || 0;
    if (hop > 4) return Promise.reject(new Error("重定向次数过多"));
    return new Promise((resolve, reject) => {
        if (typeof require !== "function") { reject(new Error("no-node")); return; }
        let https, http;
        try {
            https = require("https");
            http = require("http");
        } catch (e) {
            reject(new Error("no-node"));
            return;
        }
        const o = opts || {};
        const mod = /^http:\/\//i.test(url) ? http : https;
        const headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Referer": o.referer || "https://movie.douban.com/",
            "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9",
            "Cookie": `bid=${doubanRandBid()}`
        };
        const req = mod.get(url, { headers, timeout: o.timeout || 10000 }, (res) => {
            const code = res.statusCode || 0;
            if ([301, 302, 303, 307, 308].includes(code) && res.headers && res.headers.location) {
                res.resume();
                let nextUrl = res.headers.location;
                try { nextUrl = new URL(nextUrl, url).href; } catch (e) { /* keep raw */ }
                doubanNodeGetBuffer(nextUrl, opts, hop + 1).then(resolve, reject);
                return;
            }
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                if (code >= 400) { reject(new Error(`HTTP ${code}`)); return; }
                const buf = Buffer.concat(chunks);
                const ct = String((res.headers && res.headers["content-type"]) || "image/jpeg").split(";")[0].trim().toLowerCase();
                if (!buf.length || !ct.startsWith("image/")) { reject(new Error("非图片内容")); return; }
                resolve({ buf, mime: ct });
            });
        });
        req.on("timeout", () => { req.destroy(new Error("图片下载超时")); });
        req.on("error", (err) => reject(err));
    });
}

async function doubanPosterToDataUrl(url) {
    const u = String(url || "").trim().replace(/^http:\/\//i, "https://");
    if (!/^https?:\/\//i.test(u)) return "";
    try {
        const { buf, mime } = await doubanNodeGetBuffer(u, { timeout: 8000 }, 0);
        return `data:${mime};base64,${buf.toString("base64")}`;
    } catch (e) {
        return "";
    }
}

async function cacheMoviePoster(url, keyHint) {
    const u = String(url || "").trim().replace(/^http:\/\//i, "https://");
    if (!u) return "";
    if (/^(\/public\/|\/assets\/|data:image\/)/i.test(u)) return u;
    if (!/^https?:\/\//i.test(u)) return "";
    try {
        const { buf, mime } = await doubanNodeGetBuffer(u, { timeout: 10000 }, 0);
        const ext = mime.includes("webp") ? "webp" : (mime.includes("png") ? "png" : "jpg");
        const safeKey = String(keyHint || uid("p")).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || uid("p");
        const filename = `${safeKey}.${ext}`;
        const fd = new FormData();
        fd.append("path", `${MOVIE_POSTER_DIR}/${filename}`);
        fd.append("isDir", "false");
        fd.append("modTime", String(Math.floor(Date.now() / 1000)));
        fd.append("file", new Blob([buf], { type: mime }), filename);
        const res = await fetch("/api/file/putFile", { method: "POST", body: fd });
        const j = await res.json().catch(() => null);
        if (res.ok && j && j.code === 0) {
            return `${MOVIE_POSTER_PREFIX}/${filename}`;
        }
        if (buf.length <= 260000) return `data:${mime};base64,${buf.toString("base64")}`;
    } catch (e) { /* keep original url */ }
    return u;
}

function doubanNodeGet(url, opts, depth) {
    const hop = depth || 0;
    if (hop > 4) return Promise.reject(new Error("重定向次数过多"));
    return new Promise((resolve, reject) => {
        if (typeof require !== "function") { reject(new Error("no-node")); return; }
        let https, http, zlib;
        try {
            https = require("https");
            http = require("http");
            zlib = require("zlib");
        } catch (e) {
            reject(new Error("no-node"));
            return;
        }
        const o = opts || {};
        const mod = /^http:\/\//i.test(url) ? http : https;
        const headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Referer": o.referer || "https://movie.douban.com/",
            "Accept": o.json ? "application/json, text/javascript, */*; q=0.01" : "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Accept-Encoding": "gzip, deflate",
            "Cookie": `bid=${doubanRandBid()}`
        };
        if (o.xhr) headers["X-Requested-With"] = "XMLHttpRequest";
        const req = mod.get(url, { headers, timeout: o.timeout || 9000 }, (res) => {
            const code = res.statusCode || 0;
            if ([301, 302, 303, 307, 308].includes(code) && res.headers && res.headers.location) {
                res.resume();
                let nextUrl = res.headers.location;
                try { nextUrl = new URL(nextUrl, url).href; } catch (e) { /* keep raw */ }
                doubanNodeGet(nextUrl, opts, hop + 1).then(resolve, reject);
                return;
            }
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                const raw = Buffer.concat(chunks);
                const enc = String((res.headers && res.headers["content-encoding"]) || "").toLowerCase();
                const finish = (buf) => {
                    const text = buf.toString("utf8");
                    if (code >= 400) {
                        reject(new Error(`豆瓣返回 HTTP ${code}`));
                        return;
                    }
                    resolve(text);
                };
                if (enc.includes("gzip")) {
                    zlib.gunzip(raw, (err, buf) => finish(err ? raw : buf));
                } else if (enc.includes("deflate")) {
                    zlib.inflate(raw, (err, buf) => finish(err ? raw : buf));
                } else {
                    finish(raw);
                }
            });
        });
        req.on("timeout", () => { req.destroy(new Error("豆瓣请求超时")); });
        req.on("error", (err) => reject(err));
    });
}

async function doubanProxyGet(url, opts) {
    const o = opts || {};
    /* 桌面端优先走 Node 原生 https（避免 forwardProxy 附加 Content-Type 导致豆瓣 400） */
    try {
        return await doubanNodeGet(url, o, 0);
    } catch (nodeErr) {
        if (nodeErr && nodeErr.message !== "no-node") {
            /* Node 已连上但豆瓣返回非 200 时，继续尝试 forwardProxy 作为备选 */
        }
    }
    const data = await post("/api/network/forwardProxy", {
        url,
        method: "GET",
        timeout: o.timeout || 9000,
        contentType: "text/plain",
        headers: [
            { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36" },
            { "Referer": o.referer || "https://movie.douban.com/" }
        ]
    });
    if (!data || (data.status && data.status >= 400)) {
        throw new Error(`豆瓣请求失败（HTTP ${data ? data.status : "无响应"}）`);
    }
    return String(data.body || "");
}

async function doubanFetchAbstract(id) {
    try {
        const body = await doubanProxyGet(`https://movie.douban.com/j/subject_abstract?subject_id=${id}`, {
            json: true,
            referer: `https://movie.douban.com/subject/${id}/`
        });
        const j = JSON.parse(body);
        const s = j && j.subject;
        if (!s || !s.title) return null;
        const epTotal = Math.max(0, parseInt(s.episodes_count || 0, 10) || 0);
        const isTv = s.is_tv === true || epTotal > 1;
        const score = Number(s.rate) > 0 ? Math.round(Number(s.rate) * 10) / 10 : 0;
        const sc = s.short_comment && typeof s.short_comment === "object" ? s.short_comment : null;
        const out = {
            doubanId: String(s.id || id),
            doubanUrl: `https://movie.douban.com/subject/${s.id || id}/`,
            title: decodeHtmlEntities(s.title).trim(),
            originalTitle: "",
            type: isTv ? "tv" : "movie",
            year: String(s.release_year || "").replace(/[^\d]/g, "").slice(0, 4),
            genres: Array.isArray(s.types) ? s.types.filter(Boolean).slice(0, 4).join(" / ") : "",
            poster: "",
            doubanScore: score,
            epTotal,
            doubanComment: sc && sc.content ? decodeHtmlEntities(sc.content).replace(/\s+/g, " ").trim().slice(0, 400) : "",
            doubanCommentAuthor: sc && sc.author ? decodeHtmlEntities(sc.author).trim().slice(0, 60) : "",
            doubanCommentVotes: 0
        };
        /* 并行通过 subject_suggest 补全海报/原名，并摘取点赞最高的豆瓣短评 */
        await Promise.all([
            (async () => {
                try {
                    const sgBody = await doubanProxyGet(`https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(out.title)}`, { json: true });
                    const arr = JSON.parse(sgBody);
                    if (Array.isArray(arr)) {
                        const hit = arr.find((x) => x && String(x.id) === out.doubanId) || arr[0];
                        if (hit) {
                            if (hit.img) out.poster = String(hit.img).trim().replace(/^http:\/\//i, "https://");
                            if (hit.sub_title) out.originalTitle = decodeHtmlEntities(hit.sub_title).trim();
                            if (!out.year && hit.year) out.year = String(hit.year).replace(/[^\d]/g, "").slice(0, 4);
                        }
                    }
                } catch (e) { /* poster optional */ }
            })(),
            (async () => {
                const topCmt = await doubanFetchTopComment(out.doubanId);
                if (topCmt && topCmt.content) {
                    out.doubanComment = topCmt.content;
                    out.doubanCommentAuthor = topCmt.author;
                    out.doubanCommentVotes = topCmt.votes;
                }
            })()
        ]);
        return out;
    } catch (e) {
        return null;
    }
}

async function doubanFetchSubject(urlOrId) {
    const id = parseDoubanId(urlOrId);
    if (!id) throw new Error("未识别到有效的豆瓣条目链接或 ID");
    /* 通道 1：豆瓣 JSON 摘要接口 + suggest 补海报（极少触发网页验证） */
    const ab = await doubanFetchAbstract(id);
    if (ab && ab.title) return ab;
    /* 通道 2：带随机 bid Cookie 的详情页 HTML 解析兜底 */
    try {
        const html = await doubanProxyGet(`https://movie.douban.com/subject/${id}/`, { referer: "https://movie.douban.com/" });
        const parsed = parseDoubanSubjectHTML(html, id);
        if (parsed && parsed.title) return parsed;
    } catch (e) { /* fall through */ }
    throw new Error("豆瓣接口暂时拦截了本次请求，建议直接输入「片名」搜索，或稍后重试");
}

async function doubanSearch(query) {
    const q = String(query || "").trim();
    if (!q) return [];
    const directId = parseDoubanId(q);
    if (directId) {
        const item = await doubanFetchSubject(directId);
        return [item];
    }
    const body = await doubanProxyGet(`https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(q)}`, { json: true });
    let arr = [];
    try { arr = JSON.parse(body); } catch (e) { throw new Error("豆瓣搜索结果解析失败"); }
    if (!Array.isArray(arr)) return [];
    return arr
        .filter((x) => x && x.id && x.title && (!x.type || x.type === "movie" || x.type === "tv"))
        .slice(0, 8)
        .map((x) => {
            const ep = Math.max(0, parseInt(x.episode, 10) || 0);
            const id = String(x.id);
            return {
                doubanId: id,
                doubanUrl: x.url ? String(x.url) : `https://movie.douban.com/subject/${id}/`,
                title: decodeHtmlEntities(x.title).trim(),
                originalTitle: decodeHtmlEntities(x.sub_title || "").trim(),
                type: (x.type === "tv" || ep > 1) ? "tv" : "movie",
                year: String(x.year || "").replace(/[^\d]/g, "").slice(0, 4),
                genres: "",
                poster: String(x.img || "").trim().replace(/^http:\/\//i, "https://"),
                doubanScore: 0,
                epTotal: ep
            };
        });
}

function defaultAssetsData() {
    const today = fmtDateKey(new Date());
    const yrAgo = fmtDateKey(new Date(Date.now() - 320 * 86400000));
    const halfYr = fmtDateKey(new Date(Date.now() - 160 * 86400000));
    return {
        items: [
            { id: "ast_demo1", name: "MacBook Pro", category: "laptop", price: 14999, buyDate: yrAgo, warrantyMonths: 12, status: "active", resalePrice: 0, note: "主力开发机" },
            { id: "ast_demo2", name: "AirPods Pro", category: "audio", price: 1699, buyDate: halfYr, warrantyMonths: 12, status: "active", resalePrice: 0, note: "日常通勤降噪" }
        ]
    };
}

function normalizeAssets(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return defaultAssetsData();
    const today = fmtDateKey(new Date());
    const items = raw.items.filter((x) => x && x.name).map((x) => ({
        id: String(x.id || uid("ast")),
        name: String(x.name || "").trim().slice(0, 48),
        category: ASSET_CATEGORIES.some((c) => c.key === x.category) ? x.category : "other",
        price: Math.max(0, Number(x.price) || 0),
        buyDate: /^\d{4}-\d{2}-\d{2}$/.test(String(x.buyDate || "")) ? String(x.buyDate) : today,
        warrantyMonths: Math.max(0, Math.min(240, Number(x.warrantyMonths) || 0)),
        status: ["active", "sold", "retired"].includes(x.status) ? x.status : "active",
        resalePrice: Math.max(0, Number(x.resalePrice) || 0),
        endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(x.endDate || "")) ? String(x.endDate) : "",
        note: String(x.note || "").trim().slice(0, 120)
    }));
    return { items };
}

function parseYMD(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function calcAssetMeta(item, nowDate) {
    const now = nowDate || new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const buy = parseYMD(item.buyDate) || todayMid;
    const end = (item.status !== "active" && parseYMD(item.endDate)) || todayMid;
    const days = Math.max(1, Math.round((end - buy) / 86400000) + 1);
    const netCost = item.status === "sold" ? Math.max(0, (Number(item.price) || 0) - (Number(item.resalePrice) || 0)) : (Number(item.price) || 0);
    const daily = netCost / days;
    let warrantyLeft = null;
    let warrantyEnd = "";
    if (item.warrantyMonths > 0) {
        const targetM = buy.getMonth() + item.warrantyMonths;
        const maxD = new Date(buy.getFullYear(), targetM + 1, 0).getDate();
        const wEnd = new Date(buy.getFullYear(), targetM, Math.min(buy.getDate(), maxD));
        warrantyEnd = fmtDateKey(wEnd);
        warrantyLeft = Math.round((wEnd - todayMid) / 86400000);
    }
    const cat = ASSET_CATEGORIES.find((c) => c.key === item.category) || ASSET_CATEGORIES[ASSET_CATEGORIES.length - 1];
    return { days, netCost, daily, warrantyLeft, warrantyEnd, cat };
}

function fmtMoneyCNY(v) {
    const n = Number(v) || 0;
    if (n >= 10000) return `¥${(n / 10000).toFixed(2).replace(/\.?0+$/, "")}万`;
    if (Number.isInteger(n)) return `¥${n.toLocaleString("zh-CN")}`;
    return `¥${n.toFixed(1)}`;
}

const HABIT_PRESETS = [
    { name: "阅读 30 分钟", icon: "book" },
    { name: "运动出汗", icon: "run" },
    { name: "早睡早起", icon: "moon" },
    { name: "多喝水", icon: "droplet" },
    { name: "学英语", icon: "language" },
    { name: "冥想放空", icon: "meditate" },
    { name: "每日写作", icon: "pen" },
    { name: "晚间复盘", icon: "sparkle" }
];

function defaultHabitsData() {
    const today = fmtDateKey(new Date());
    const yest = fmtDateKey(new Date(Date.now() - 86400000));
    return {
        items: [
            { id: "hab_1", name: "阅读 30 分钟", icon: "book", logs: { [yest]: true } },
            { id: "hab_2", name: "运动出汗", icon: "run", logs: {} },
            { id: "hab_3", name: "晚间复盘", icon: "sparkle", logs: { [yest]: true, [today]: true } }
        ]
    };
}

function normalizeHabits(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return defaultHabitsData();
    const items = raw.items.filter((x) => x && x.name).map((x) => {
        const logs = {};
        if (x.logs && typeof x.logs === "object") {
            Object.keys(x.logs).forEach((k) => { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && x.logs[k]) logs[k] = true; });
        }
        return {
            id: String(x.id || uid("hab")),
            name: String(x.name || "").trim().slice(0, 32),
            icon: String(x.icon || "sparkle").trim().slice(0, 16) || "sparkle",
            logs
        };
    });
    return { items };
}

function currentWeekDays(nowDate) {
    const now = nowDate || new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dow = (todayMid.getDay() + 6) % 7; // 0=Mon .. 6=Sun
    const labels = ["一", "二", "三", "四", "五", "六", "日"];
    const todayKey = fmtDateKey(todayMid);
    return labels.map((label, i) => {
        const d = new Date(todayMid.getFullYear(), todayMid.getMonth(), todayMid.getDate() - dow + i);
        const key = fmtDateKey(d);
        return { label, key, isToday: key === todayKey, isFuture: d > todayMid };
    });
}

function calcHabitStreak(logs, nowDate) {
    if (!logs) return 0;
    const now = nowDate || new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let cur = new Date(todayMid);
    if (!logs[fmtDateKey(cur)]) cur.setDate(cur.getDate() - 1);
    let streak = 0;
    while (logs[fmtDateKey(cur)] && streak < 3650) {
        streak += 1;
        cur.setDate(cur.getDate() - 1);
    }
    return streak;
}

function defaultCountdownsData() {
    const now = new Date();
    const nextYear = `${now.getFullYear() + 1}-01-01`;
    const payDay = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-15`;
    return {
        items: [
            { id: "cd_newyear", title: "新年倒计时", date: nextYear, repeat: "yearly", pinned: true, note: "新的一年" },
            { id: "cd_payday", title: "发薪日", date: payDay, repeat: "monthly", pinned: false, note: "" }
        ]
    };
}

function normalizeCountdowns(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return defaultCountdownsData();
    const today = fmtDateKey(new Date());
    const items = raw.items.filter((x) => x && x.title).map((x) => ({
        id: String(x.id || uid("cd")),
        title: String(x.title || "").trim().slice(0, 36),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) ? String(x.date) : today,
        repeat: ["none", "yearly", "monthly"].includes(x.repeat) ? x.repeat : "none",
        pinned: !!x.pinned,
        note: String(x.note || "").trim().slice(0, 80)
    }));
    return { items };
}

function calcCountdownMeta(item, nowDate) {
    const now = nowDate || new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const base = parseYMD(item.date) || todayMid;
    let target = new Date(base);
    let spanDays = 30;
    if (item.repeat === "yearly") {
        const yDay = (yr) => Math.min(base.getDate(), new Date(yr, base.getMonth() + 1, 0).getDate());
        target = new Date(todayMid.getFullYear(), base.getMonth(), yDay(todayMid.getFullYear()));
        if (target < todayMid) target = new Date(todayMid.getFullYear() + 1, base.getMonth(), yDay(todayMid.getFullYear() + 1));
        spanDays = 365;
    } else if (item.repeat === "monthly") {
        const day = base.getDate();
        const maxThis = new Date(todayMid.getFullYear(), todayMid.getMonth() + 1, 0).getDate();
        target = new Date(todayMid.getFullYear(), todayMid.getMonth(), Math.min(day, maxThis));
        if (target < todayMid) {
            const nextM = new Date(todayMid.getFullYear(), todayMid.getMonth() + 1, 1);
            const maxNext = new Date(nextM.getFullYear(), nextM.getMonth() + 1, 0).getDate();
            target = new Date(nextM.getFullYear(), nextM.getMonth(), Math.min(day, maxNext));
        }
        spanDays = 30;
    }
    const diff = Math.round((target - todayMid) / 86400000);
    const pct = diff > 0 ? Math.max(4, Math.min(96, Math.round(((spanDays - Math.min(diff, spanDays)) / spanDays) * 100))) : 100;
    const repeatLabel = item.repeat === "yearly" ? "每年" : (item.repeat === "monthly" ? "每月" : "");
    return { targetKey: fmtDateKey(target), diff, pct, repeatLabel };
}

function normalizeSubs(raw) {
    if (!raw || typeof raw !== "object" || (!raw.initialized && !Array.isArray(raw.items))) {
        return defaultSubsData();
    }
    const items = [];
    const seen = new Set();
    (Array.isArray(raw.items) ? raw.items : []).forEach((x) => {
        if (!x || typeof x !== "object") return;
        const id = String(x.id || uid("sub")).slice(0, 64);
        if (seen.has(id)) return;
        seen.add(id);
        const name = String(x.name || "").trim().slice(0, 40);
        if (!name) return;
        const amount = Math.max(0, Number(x.amount) || 0);
        const currency = SUB_CURRENCIES.some((c) => c.key === x.currency) ? x.currency : "CNY";
        const cycle = SUB_CYCLES.some((c) => c.key === x.cycle) ? x.cycle : "monthly";
        const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(x.startDate || "")) ? String(x.startDate) : fmtDateKey(new Date());
        const iconKey = SUB_PRESETS.some((p) => p.key === x.iconKey) ? x.iconKey : "custom";
        const iconUrlRaw = String(x.iconUrl || "").trim();
        const iconUrl = /^https?:\/\//i.test(iconUrlRaw) ? iconUrlRaw.slice(0, 600) : "";
        const emoji = String(x.emoji || "").trim().slice(0, 4);
        const color = /^#[0-9a-fA-F]{6}$/.test(String(x.color || "")) ? String(x.color).toLowerCase() : "#4b55c8";
        const note = String(x.note || "").trim().slice(0, 120);
        items.push({ id, name, amount, currency, cycle, startDate, iconKey, iconUrl, emoji, color, note, enabled: x.enabled !== false });
    });
    const paid = {};
    if (raw.paid && typeof raw.paid === "object") {
        Object.keys(raw.paid).forEach((k) => {
            if (raw.paid[k]) paid[k] = true;
        });
    }
    return { initialized: true, items, paid };
}

function subOccurrencesInMonth(sub, year, monthIdx) {
    if (!sub || sub.enabled === false) return [];
    const parts = String(sub.startDate || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((n) => isNaN(n))) return [];
    const [sy, sm, sd] = parts;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const out = [];
    if (sub.cycle === "yearly") {
        if (sm - 1 === monthIdx) {
            const day = Math.min(sd, daysInMonth);
            out.push({ sub, year, monthIdx, day, dateKey: `${year}-${pad2(monthIdx + 1)}-${pad2(day)}` });
        }
    } else if (sub.cycle === "weekly") {
        const start = new Date(sy, sm - 1, sd);
        const monthStart = new Date(year, monthIdx, 1);
        const monthEnd = new Date(year, monthIdx, daysInMonth);
        const diffDays = Math.round((monthStart - start) / 86400000);
        const offset = diffDays >= 0 ? (7 - (diffDays % 7)) % 7 : ((-diffDays) % 7);
        for (let d = 1 + offset; d <= daysInMonth; d += 7) {
            const cur = new Date(year, monthIdx, d);
            if (cur >= start || start <= monthEnd) {
                out.push({ sub, year, monthIdx, day: d, dateKey: `${year}-${pad2(monthIdx + 1)}-${pad2(d)}` });
            }
        }
    } else {
        const day = Math.min(sd, daysInMonth);
        out.push({ sub, year, monthIdx, day, dateKey: `${year}-${pad2(monthIdx + 1)}-${pad2(day)}` });
    }
    return out;
}

function subIconHTML(sub, cls = "swh-sub__ico") {
    if (!sub) return "";
    if (sub.iconUrl) {
        return `<span class="${cls} is-img"><img src="${esc(sub.iconUrl)}" alt="" loading="lazy" decoding="async"></span>`;
    }
    const preset = SUB_PRESETS.find((p) => p.key === sub.iconKey);
    if (preset) {
        return `<span class="${cls}${preset.darkBorder ? " is-light" : ""}" aria-hidden="true">${preset.svg}</span>`;
    }
    const label = sub.emoji || String(sub.name || "?").trim().slice(0, 1).toUpperCase();
    return `<span class="${cls} is-letter" style="background:${esc(sub.color || "#4b55c8")}" aria-hidden="true">${esc(label)}</span>`;
}

function fmtSubRelDate(dateKey, todayKey) {
    const [y, m, d] = String(dateKey || "").split("-").map(Number);
    const [ty, tm, td] = String(todayKey || "").split("-").map(Number);
    const target = new Date(y, m - 1, d);
    const today = new Date(ty, tm - 1, td);
    const diff = Math.round((target - today) / 86400000);
    const datePart = `${m}月${d}日`;
    if (diff === 0) return `今天，${datePart}`;
    if (diff === 1) return `明天，${datePart}`;
    if (diff === -1) return `昨天，${datePart}`;
    return `${SUB_WEEK_FULL[target.getDay()]}，${datePart}`;
}

function subTotalsText(entries) {
    const map = {};
    entries.forEach((o) => {
        const cur = o.sub.currency || "CNY";
        map[cur] = (map[cur] || 0) + (Number(o.sub.amount) || 0);
    });
    const keys = Object.keys(map);
    if (!keys.length) return { main: "¥0.00", extra: "" };
    keys.sort((a, b) => map[b] - map[a]);
    const main = fmtSubMoney(map[keys[0]], keys[0]);
    const extra = keys.slice(1).map((k) => fmtSubMoney(map[k], k)).join(" · ");
    return { main, extra };
}

function normalizeBookmarks(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const groups = [];
    const gIds = new Set();
    const gNames = new Set();
    (Array.isArray(src.groups) ? src.groups : []).forEach((g) => {
        if (!g || typeof g !== "object" || groups.length >= 12) return;
        const id = String(g.id || "").trim().slice(0, 40);
        const name = String(g.name == null ? "" : g.name).trim().slice(0, 12);
        if (!id || !name || gIds.has(id) || gNames.has(name.toLowerCase())) return;
        gIds.add(id); gNames.add(name.toLowerCase());
        groups.push({ id, name });
    });
    const seenId = new Set();
    const seenUrl = new Set();
    const items = [];
    (Array.isArray(src.items) ? src.items : []).forEach((b) => {
        if (!b || typeof b !== "object") return;
        const id = String(b.id || "").trim();
        const url = normalizeBookmarkUrl(b.url);
        if (!id || !url || seenId.has(id) || seenUrl.has(url)) return;
        const host = bookmarkHost(url);
        const title = String(b.title == null ? "" : b.title).trim().slice(0, 40) || host || "网页";
        const gid = String(b.group || "").trim();
        seenId.add(id); seenUrl.add(url);
        items.push({
            id, title, url,
            icon: normalizeBookmarkIcon(b.icon),
            ts: Number(b.ts) || Date.now(),
            group: gIds.has(gid) ? gid : "",
            pinned: !!b.pinned,
            visits: Math.max(0, Math.min(999999, Math.floor(Number(b.visits) || 0))),
            lastVisit: Math.max(0, Number(b.lastVisit) || 0)
        });
    });
    return { items: items.slice(0, 60), groups };
}

function plainBrowserUA() {
    try {
        let ua = String(navigator.userAgent || "");
        if (!/Electron|SiYuan/i.test(ua)) return "";
        ua = ua.replace(/\s(?:Electron|SiYuan|siyuan)[^\s]*/gi, "");
        return ua.slice(0, 500);
    } catch (e) { return ""; }
}

function openExternalUrl(url) {
    const u = normalizeBookmarkUrl(url);
    if (!u) return;
    try {
        if (typeof require === "function") {
            const electron = require("electron");
            if (electron && electron.shell && typeof electron.shell.openExternal === "function") {
                electron.shell.openExternal(u);
                return;
            }
        }
    } catch (e) { /* fall through */ }
    try {
        const a = document.createElement("a");
        a.href = u;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
    } catch (e) { /* ignore */ }
}

const BM_LINK_PATCH = 'window.open = function (u) { if (u) { try { location.href = String(u); } catch (e) { location.href = u; } } return null; };'
    + ' document.addEventListener("click", function (ev) { var n = ev.target; while (n && n !== document) { if (n.tagName === "A" || n.tagName === "AREA") { if (n.target === "_blank" && n.href) { ev.preventDefault(); location.href = n.href; } break; } n = n.parentNode; } }, true);';

function normalizeSeen(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const out = {};
    const map = src && src.docs && typeof src.docs === "object" ? src.docs : src;
    Object.keys(map || {}).forEach((k) => {
        const v = Number(map[k]);
        if (/^[\w-]+$/.test(k) && isFinite(v) && v > 0) out[k] = v;
    });
    return out;
}

function normalizeFocus(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const days = {};
    if (src.days && typeof src.days === "object") {
        Object.keys(src.days).forEach((k) => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(k)) {
                const v = Number(src.days[k]);
                if (isFinite(v) && v > 0) days[k] = Math.round(v);
            }
        });
    }
    return { days };
}

/* 项目管家节点：从文档属性 custom-swc-nodes 里读出逾期 / 7 日内到期的节点 */
function parseProjectNodes(rows) {
    const items = [];
    let seenDocs = 0;
    (Array.isArray(rows) ? rows : []).forEach((row) => {
        if (!row || !row.id) return;
        seenDocs += 1;
        if (/归档/.test(String(row.stage || ""))) return;
        let arr = row.nodes;
        if (typeof arr === "string") {
            try { arr = JSON.parse(arr); } catch (e) { return; }
        }
        if (!Array.isArray(arr)) return;
        const hpath = String(row.hpath || "");
        const parts = hpath.split("/").filter(Boolean);
        const projectName = parts.length >= 2 ? parts[parts.length - 2] : (row.name || "");
        arr.forEach((nd) => {
            if (!nd || typeof nd !== "object") return;
            if (nd.done || nd.x) return;
            const name = String(nd.n || "").trim();
            if (!name) return;
            let date = /^\d{4}-\d{2}-\d{2}$/.test(String(nd.d || "")) ? String(nd.d) : "";
            if (Array.isArray(nd.subs) && nd.subs.length) {
                const pend = nd.subs
                    .filter((s) => s && !(s.x || s.done) && /^\d{4}-\d{2}-\d{2}$/.test(String(s.d || "")))
                    .map((s) => String(s.d))
                    .sort();
                if (pend.length && (!date || pend[0] < date)) date = pend[0];
            }
            if (!date) return;
            const d = daysLeft(date);
            if (d === null || d > 7) return;
            items.push({
                id: String(row.id),
                docName: String(row.name || "工作包"),
                projectName: String(projectName || row.name || ""),
                hpath,
                name,
                date,
                days: d
            });
        });
    });
    items.sort((a, b) => (a.days - b.days) || a.date.localeCompare(b.date));
    return {
        items,
        overdue: items.filter((x) => x.days < 0).length,
        soon: items.filter((x) => x.days >= 0 && x.days <= 7).length,
        docs: seenDocs
    };
}

/* ---------- 插件风格取色浮层（与项目管家同款，替代系统原生取色器） ---------- */
let swhCpopCloser = null;
const openSkinColorPicker = (anchor, initial, onConfirm) => {
    if (swhCpopCloser) swhCpopCloser();
    const PRESETS = ["#4b55c8", "#0f9d8f", "#2f7fb8", "#d98a2b", "#c94a6a", "#5b6474",
        "#7c3aed", "#16a34a", "#db2777", "#8b5e3c", "#6f8fa6", "#a97b82",
        "#e2603f", "#007a78", "#3b82c4", "#a89a82"];
    const normHex = (v) => /^#[0-9a-fA-F]{6}$/.test(v || "") ? v.toLowerCase() : "#4b55c8";
    const parseHex = (hx) => {
        const m = /^#?([0-9a-fA-F]{6})$/.exec((hx || "").trim());
        if (!m) return null;
        const n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const toHex = (r, g, b) => "#" + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    const rgbOf = (h, s, v) => {
        h = ((h % 360) + 360) % 360; s /= 100; v /= 100;
        const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
    };
    const rgbToHsv = ([r, g, b]) => {
        r /= 255; g /= 255; b /= 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
        let h = 0;
        if (d) {
            if (mx === r) h = 60 * (((g - b) / d) % 6);
            else if (mx === g) h = 60 * ((b - r) / d + 2);
            else h = 60 * ((r - g) / d + 4);
        }
        if (h < 0) h += 360;
        return { h, s: mx ? (d / mx) * 100 : 0, v: mx * 100 };
    };
    let hsv = rgbToHsv(parseHex(normHex(initial)) || [75, 85, 200]);
    let hex = normHex(initial);

    const pop = document.createElement("div");
    pop.className = "swh-cpop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "自定义皮肤颜色");
    pop.innerHTML = `
        <div class="swh-cpop__head">
            <span class="swh-cpop__title">自定义颜色</span>
            <button type="button" class="swh-cpop__x" data-cpop="close" title="关闭">${ICON.close}</button>
        </div>
        <div class="swh-cpop__sv" data-cpop="sv">
            <span class="swh-cpop__svbg" data-cpop="svbg"></span>
            <i class="swh-cpop__svdot" data-cpop="svdot"></i>
        </div>
        <div class="swh-cpop__hue" data-cpop="hue"><i class="swh-cpop__huethumb" data-cpop="huethumb"></i></div>
        <div class="swh-cpop__row">
            <span class="swh-cpop__chip" data-cpop="chip"></span>
            <input class="swh-cpop__hex" data-cpop="hex" type="text" maxlength="7" spellcheck="false" aria-label="十六进制颜色">
            <span class="swh-cpop__rgb" data-cpop="rgb"></span>
        </div>
        <div class="swh-cpop__presets">
            ${PRESETS.map((c) => `<button type="button" class="swh-cpop__swatch" data-cpop="preset" data-color="${c}" style="background:${c}" title="${c}"></button>`).join("")}
        </div>
        <div class="swh-cpop__foot">
            <button type="button" class="swh-cpop__btn" data-cpop="close">取消</button>
            <button type="button" class="swh-cpop__btn swh-cpop__btn--primary" data-cpop="ok">使用此颜色</button>
        </div>`;
    document.body.appendChild(pop);
    const $ = (k) => pop.querySelector(`[data-cpop="${k}"]`);
    const sv = $("sv"), svbg = $("svbg"), svdot = $("svdot"), hue = $("hue"), huethumb = $("huethumb");
    const chip = $("chip"), hexInput = $("hex"), rgbEl = $("rgb");

    const sync = (syncInput) => {
        const rgb = rgbOf(hsv.h, hsv.s, hsv.v);
        hex = toHex(rgb[0], rgb[1], rgb[2]);
        svbg.style.background = `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`;
        svdot.style.left = hsv.s + "%";
        svdot.style.top = (100 - hsv.v) + "%";
        svdot.style.background = hex;
        huethumb.style.left = (hsv.h / 360 * 100) + "%";
        huethumb.style.background = `hsl(${hsv.h} 100% 50%)`;
        chip.style.background = hex;
        rgbEl.textContent = rgb.map((x) => Math.round(x)).join(" · ");
        if (syncInput !== false || document.activeElement !== hexInput) hexInput.value = hex;
        pop.querySelectorAll('[data-cpop="preset"]').forEach((b) => b.classList.toggle("is-on", (b.dataset.color || "").toLowerCase() === hex));
    };

    const drag = (el, fn) => {
        el.addEventListener("mousedown", (e) => {
            e.preventDefault(); e.stopPropagation();
            const move = (ev) => fn(ev);
            const up = () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); };
            document.addEventListener("mousemove", move);
            document.addEventListener("mouseup", up);
            fn(e);
        });
    };
    drag(sv, (e) => {
        const r = sv.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        hsv.s = x * 100; hsv.v = (1 - y) * 100;
        sync();
    });
    drag(hue, (e) => {
        const r = hue.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        hsv.h = x * 360;
        sync();
    });
    hexInput.addEventListener("input", () => {
        const parsed = parseHex(hexInput.value);
        if (parsed) { hsv = rgbToHsv(parsed); sync(false); }
    });
    hexInput.addEventListener("blur", () => { hexInput.value = hex; });
    hexInput.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter") { e.preventDefault(); ok(); }
    });
    pop.addEventListener("click", (e) => {
        const ab = e.target.closest("[data-cpop]");
        if (!ab) return;
        e.stopPropagation();
        const cmd = ab.dataset.cpop;
        if (cmd === "close") close();
        else if (cmd === "ok") ok();
        else if (cmd === "preset") {
            const parsed = parseHex(ab.dataset.color);
            if (parsed) { hsv = rgbToHsv(parsed); sync(); }
        }
    });

    const place = () => {
        const r = anchor.getBoundingClientRect();
        const w = pop.offsetWidth, h = pop.offsetHeight;
        let left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
        let top = r.bottom + 8;
        if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
        pop.style.left = left + "px";
        pop.style.top = top + "px";
    };
    const ok = () => { const chosen = hex; close(); if (typeof onConfirm === "function") onConfirm(chosen); };
    let closed = false;
    const onDocDown = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    };
    const onScroll = (e) => { if (!pop.contains(e.target)) close(); };
    const close = () => {
        if (closed) return;
        closed = true;
        document.removeEventListener("mousedown", onDocDown, true);
        document.removeEventListener("keydown", onKey, true);
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll, true);
        pop.remove();
        if (swhCpopCloser === close) swhCpopCloser = null;
    };
    swhCpopCloser = close;
    sync();
    place();
    pop.classList.add("is-in");
    setTimeout(() => {
        if (closed) return;
        document.addEventListener("mousedown", onDocDown, true);
        document.addEventListener("keydown", onKey, true);
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", onScroll, true);
    }, 0);
};

/* ------------------------------------------------------------------ *
 * 插件主体
 * ------------------------------------------------------------------ */

class SwcHomepage extends Plugin {
    async onload() {
        this.addIcons(ICONS);
        /* 启动 0ms 立即用上次缓存的明暗状态锁定 html 属性，避免配置加载前闪出夜间模式 */
        try {
            const cachedTheme = JSON.parse(localStorage.getItem("swc-homepage-theme-v1") || "null");
            if (cachedTheme && typeof cachedTheme.dark === "boolean") {
                if (cachedTheme.skin) document.documentElement.setAttribute("data-swh-skin", cachedTheme.skin);
                document.documentElement.setAttribute("data-swh-dark", cachedTheme.dark ? "1" : "0");
            }
        } catch (e) { /* ignore */ }

        /* 先同步初始化默认数据与状态，立即注册 Tab / Dock / TopBar，避免思源启动恢复页签时短暂出现「此页签的插件暂不可用」 */
        this._firstRun = false;
        this._dataReady = false;
        this._pendingMounts = [];
        this.config = defaultConfig();
        this._pro = null;
        this.quick = normalizeQuick(null);
        this.notes = normalizeNotes(null);
        this.usage = normalizeUsage(null);
        this.todos = normalizeTodos(null);
        this.seen = normalizeSeen(null);
        this.focus = normalizeFocus(null);
        this.bookmarks = normalizeBookmarks(null);
        this.weather = weatherEmpty();
        this.subs = defaultSubsData();
        this.templates = defaultTemplatesData();
        this.assets = defaultAssetsData();
        this.habits = defaultHabitsData();
        this.countdowns = defaultCountdownsData();
        this.movies = defaultMoviesData();
        this.hubs = [];
        this.notebooks = [];
        this._wsTimer = null;
        this._cfgTimer = null;
        this._launchTimer = null;
        this._launchScheduled = false;
        this._layoutReadyFired = false;
        // 同步注册 onLayoutReady，避免异步加载数据时错过思源的布局就绪回调
        const scheduleLaunch = () => {
            if (this._unloaded || this._launchScheduled) return;
            if (!this._dataReady) {
                this._layoutReadyFired = true;
                return;
            }
            this._launchScheduled = true;
            this._launchTimer = setTimeout(() => {
                this._launchTimer = null;
                if (this._unloaded) return;
                if (!this._firstRun && !this.config.openOnLaunch) return;
                this.openHomepage();
            }, 550);
        };
        this._scheduleLaunch = scheduleLaunch;
        this.onLayoutReady = scheduleLaunch;
        this._bmTabs = new Set();
        this._bmViews = new Map();
        this._bmIconStates = new Map();
        this._bmIconLoads = new Map();

        const plugin = this;
        const scheduleMount = (el, scope) => {
            if (!el || plugin._unloaded) return;
            if (plugin._dataReady) {
                plugin.mountTab(el, scope);
            } else {
                plugin._pendingMounts = (plugin._pendingMounts || []).filter((x) => x.el !== el);
                plugin._pendingMounts.push({ el, scope });
            }
        };
        const cancelOrUnmount = (el) => {
            if (!el) return;
            if (plugin._pendingMounts && plugin._pendingMounts.length) {
                plugin._pendingMounts = plugin._pendingMounts.filter((x) => x.el !== el);
            }
            plugin.unmountTab(el);
        };

        this.addTab({
            type: TAB_TYPE,
            init() {
                scheduleMount(this.element);
            },
            beforeDestroy() {
                cancelOrUnmount(this.element);
            },
            destroy() { /* noop */ }
        });
        // 思源右侧栏（Dock）入口：与项目管家一样在侧栏栏位显示个人主页图标，点击在侧栏内打开主页
        this.addDock({
            config: {
                position: "RightTop",
                size: { width: 430, height: 0 },
                icon: "swhHome",
                title: (this.i18n && this.i18n.dockTitle) || this.tabTitle(),
                show: false
            },
            data: { html: `<div class="swh-root"></div>` },
            type: DOCK_TYPE,
            init(dock) {
                scheduleMount(dock.element, "dock");
            },
            destroy() {
                if (this.element) cancelOrUnmount(this.element);
            }
        });

        this.addTopBar({
            id: "swc-homepage",
            icon: TOPBAR_ICON,
            title: this.tabTitle(),
            position: "left",
            callback: () => this.openHomepage()
        });

        /* 并行加载全部本地数据，大幅缩短启动首屏耗时 */
        const safeLoad = (file) => this.loadData(file).catch(() => null);
        const [
            rawCfg, rawQuick, rawNotes, rawUsage, rawTodos, rawSeen, rawFocus,
            rawBookmarks, rawWeather, rawSubs, rawTemplates, rawAssets, rawHabits,
            rawCountdowns, rawMovies
        ] = await Promise.all([
            safeLoad(CONFIG_FILE),
            safeLoad(QUICK_FILE),
            safeLoad(NOTES_FILE),
            safeLoad(USAGE_FILE),
            safeLoad(TODOS_FILE),
            safeLoad(SEEN_FILE),
            safeLoad(FOCUS_FILE),
            safeLoad(BOOKMARKS_FILE),
            safeLoad(WEATHER_FILE),
            safeLoad(SUBS_FILE),
            safeLoad(TEMPLATES_FILE),
            safeLoad(ASSETS_FILE),
            safeLoad(HABITS_FILE),
            safeLoad(COUNTDOWNS_FILE),
            safeLoad(MOVIES_FILE)
        ]);
        if (this._unloaded) return;

        this._firstRun = !rawCfg || typeof rawCfg !== "object";
        this.config = normalizeConfig(rawCfg);
        this._pro = null;
        this.isPro();
        this.quick = normalizeQuick(rawQuick);
        this.notes = normalizeNotes(rawNotes);
        this.usage = normalizeUsage(rawUsage);
        this.todos = normalizeTodos(rawTodos);
        this.seen = normalizeSeen(rawSeen);
        this.focus = normalizeFocus(rawFocus);
        this.bookmarks = normalizeBookmarks(rawBookmarks);
        this.weather = rawWeather ? normalizeWeather(rawWeather) : weatherEmpty();
        this.subs = rawSubs ? normalizeSubs(rawSubs) : defaultSubsData();
        this.templates = rawTemplates ? normalizeTemplates(rawTemplates) : defaultTemplatesData();
        this.assets = rawAssets ? normalizeAssets(rawAssets) : defaultAssetsData();
        this.habits = rawHabits ? normalizeHabits(rawHabits) : defaultHabitsData();
        this.countdowns = rawCountdowns ? normalizeCountdowns(rawCountdowns) : defaultCountdownsData();
        this.movies = rawMovies ? normalizeMovies(rawMovies) : defaultMoviesData();
        if (this._firstRun) await this.saveConfigNow();
        if (this._unloaded) return;

        if (!this.usage.since) this.usage.since = fmtDateKey(new Date());
        this.applyTheme();
        this._dataReady = true;

        const queued = (this._pendingMounts || []).slice();
        this._pendingMounts = [];
        queued.forEach((m) => {
            if (m && m.el && m.el.isConnected !== false) this.mountTab(m.el, m.scope);
        });

        ((this.bookmarks && this.bookmarks.items) || []).forEach((b) => {
            this.registerBookmarkTab(b.id);
            this.bookmarkIconReady(b).then((ok) => {
                if (ok && !this._unloaded) this.applyBookmarkIconSymbol(b);
            });
        });

        this.addCommand({
            langKey: "openHome",
            hotkey: "",
            callback: () => this.openHomepage()
        });
        this.addCommand({
            langKey: "focusSearch",
            hotkey: "",
            callback: () => {
                this.openHomepage();
                setTimeout(() => this.focusSearch(), 320);
            }
        });

        this.setupSetting();
        this.loadNotebooks();
        this.setupAutoHomeOnCloseAll();

        this._themeTimer = setInterval(() => {
            if (this.config.themeMode === "auto" || this.config.skin === SYSTEM_SKIN_KEY) this.applyTheme();
        }, 3000);
        if (typeof MutationObserver === "function") {
            this._themeObs = new MutationObserver(() => {
                if (!this._unloaded && (this.config.themeMode === "auto" || this.config.skin === SYSTEM_SKIN_KEY)) {
                    this.applyTheme();
                }
            });
            this._themeObs.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ["data-theme-mode", "data-light-theme", "data-dark-theme"]
            });
        }
        this._themeSettleTimers = [120, 450].map((ms) => setTimeout(() => {
            if (!this._unloaded && (this.config.themeMode === "auto" || this.config.skin === SYSTEM_SKIN_KEY)) this.applyTheme();
        }, ms));

        // 天气定时刷新（缓存 30 分钟；每分钟轻量检查一次，设置页编辑时不打扰）
        this._wxTimer = setInterval(() => {
            (this.hubs || []).forEach((h) => {
                if (!h.detached && h.isVisible() && h.page !== "settings") h.refreshWeather(false);
            });
        }, 60000);

        this.startUsageTracking();

        // 文档有变化（本面板、其它设备同步、其它窗口改动）时稍后自动刷新
        this._onWs = (e) => {
            const d = e && e.detail;
            if (!d || (d.cmd !== "transactions" && d.cmd !== "attrs")) return;
            clearTimeout(this._wsTimer);
            this._wsTimer = setTimeout(() => {
                this.hubs.forEach((h) => { if (!h.isTyping()) h.load(); });
            }, 1500);
        };
        this.eventBus.on("ws-main", this._onWs);

        // 从其他页签/应用切回主页时，重新核对光影图库、项目管家是否仍启用，
        // 避免「关闭图库插件后卡片还留在主页」或重新启用后卡片迟迟不回来
        this._onLinkedActivate = () => {
            if (document.visibilityState && document.visibilityState !== "visible") return;
            (this.hubs || []).forEach((h) => {
                if (!h.detached && h.isVisible()) { h.refreshGalleryState(); h.refreshProjectState(); h.refreshReaderState(); h.refreshWeather(false); }
            });
        };
        document.addEventListener("visibilitychange", this._onLinkedActivate);
        window.addEventListener("focus", this._onLinkedActivate);
        this._onTabClick = (e) => {
            const t = e.target;
            if (!(t && t.closest && t.closest(".layout-tab-bar .item"))) return;
            clearTimeout(this._tabActTimer);
            this._tabActTimer = setTimeout(this._onLinkedActivate, 160);
        };
        document.addEventListener("click", this._onTabClick, true);

        // 首次启用：等布局就绪后自动打开主页；之后按设置里的「打开思源时进入主页」
        if (this._layoutReadyFired) this._scheduleLaunch();
        // 兜底：某些版本不会回调 onLayoutReady 时，布局就绪后也能自动进入
        this._launchFallback = setTimeout(() => {
            if (this._unloaded || this._launchScheduled) return;
            if (document.querySelector(".layout__center") || document.querySelector(".layout")) this._scheduleLaunch();
        }, 3000);
    }

    tabTitle() {
        const i18n = this.i18n || {};
        return i18n.tabTitle || PLUGIN_TITLE;
    }

    /* ---------------- 数据文件读写 ---------------- */

    async loadConfig() {
        try { return await this.loadData(CONFIG_FILE); } catch (e) { return null; }
    }
    saveConfigNow() {
        clearTimeout(this._cfgTimer);
        return this.saveData(CONFIG_FILE, this.config).catch(() => { /* ignore */ });
    }
    /* Pro 授权：按配置里的激活码做离线 Ed25519 验签，结果缓存到 _pro */
    isPro() {
        const raw = String((this.config && this.config.proKey) || "");
        const exp = this._pro && this._pro.ok && this._pro.payload ? Number(this._pro.payload.e || 0) : 0;
        // 限期激活码到期后重新验签，避免长时间打开思源时一直沿用未过期的缓存
        if (!this._pro || this._pro.raw !== raw || (exp && Date.now() >= exp * 1000)) {
            const res = verifyLicenseCode(raw);
            res.raw = raw;
            this._pro = res;
        }
        return !!this._pro.ok;
    }
    proInfo() {
        return this.isPro() ? this._pro : null;
    }
    cardLocked(key) {
        return PRO_CARD_KEYS.includes(key) && !this.isPro();
    }
    saveConfigDebounced() {
        clearTimeout(this._cfgTimer);
        this._cfgTimer = setTimeout(() => { this.saveConfigNow(); }, 350);
    }
    saveQuick() {
        return this.saveData(QUICK_FILE, this.quick).catch(() => { /* ignore */ });
    }
    saveNotes() {
        return this.saveData(NOTES_FILE, this.notes).catch(() => { /* ignore */ });
    }
    saveUsage() {
        return this.saveData(USAGE_FILE, this.usage).catch(() => { /* ignore */ });
    }
    saveTodos() {

        return this.saveData(TODOS_FILE, this.todos).catch(() => { /* ignore */ });
    }
    saveSeen() {
        return this.saveData(SEEN_FILE, this.seen).catch(() => { /* ignore */ });
    }
    saveFocus() {
        return this.saveData(FOCUS_FILE, this.focus).catch(() => { /* ignore */ });
    }
    saveBookmarks() {
        return this.saveData(BOOKMARKS_FILE, this.bookmarks).catch(() => { /* ignore */ });
    }
    saveWeather() {
        return this.saveData(WEATHER_FILE, this.weather).catch(() => { /* ignore */ });
    }
    saveSubs() {
        return this.saveData(SUBS_FILE, this.subs).catch(() => { /* ignore */ });
    }
    saveTemplates() {
        return this.saveData(TEMPLATES_FILE, this.templates).catch(() => { /* ignore */ });
    }
    saveAssets() {
        return this.saveData(ASSETS_FILE, this.assets).catch(() => { /* ignore */ });
    }
    saveHabits() {
        return this.saveData(HABITS_FILE, this.habits).catch(() => { /* ignore */ });
    }
    saveCountdowns() {
        return this.saveData(COUNTDOWNS_FILE, this.countdowns).catch(() => { /* ignore */ });
    }
    saveMovies() {
        return this.saveData(MOVIES_FILE, this.movies).catch(() => { /* ignore */ });
    }

    /* 记住文档上次被打开的时间（常用文档里用来提示「多少天没打开」） */
    markSeen(id) {
        if (!id) return;
        const now = Date.now();
        if (!this.seen || typeof this.seen !== "object") this.seen = {};
        this.seen[String(id)] = now;
        clearTimeout(this._seenTimer);
        this._seenTimer = setTimeout(() => this.saveSeen(), 800);
    }

    /* ---------------- 外观 ---------------- */

    applyTheme() {
        const cfg = this.config || {};
        const root = document.documentElement;
        const skins = allSkinsOf(cfg);
        const skin = skins.find((s) => s.key === cfg.skin) || skins.find((s) => s.key === "indigo") || SKINS[0];

        const mode = THEME_MODES.some((m) => m.key === cfg.themeMode) ? cfg.themeMode : "light";
        const dark = mode === "dark" ? true : (mode === "auto" ? siyuanIsDark() : false);
        root.setAttribute("data-swh-skin", skin.key);
        root.setAttribute("data-swh-dark", dark ? "1" : "0");
        if (skin.system) applySystemSkinVars(dark);
        else applySkinVars(skin, dark);
        try {
            localStorage.setItem("swc-homepage-theme-v1", JSON.stringify({ skin: skin.key, dark: !!dark }));
        } catch (e) { /* ignore */ }
        return dark;
    }

    /* ---------------- 入口 ---------------- */

    openHomepage() {
        try {
            return openTab({
                app: this.app,
                custom: {
                    id: this.name + TAB_TYPE,
                    title: this.tabTitle(),
                    icon: "swhHome",
                    data: {}
                },
                removeCurrentTab: false
            });
        } catch (e) {
            showMessage("打开个人主页失败：" + ((e && e.message) || e), 3000, "error");
            return null;
        }
    }

    /* ---------------- 网页书签：思源内页签打开 ---------------- */

    bookmarkTabType(id) {
        const safe = String(id || "").replace(/[^A-Za-z0-9_-]/g, "");
        return safe ? BM_TAB_PREFIX + safe : "";
    }

    bookmarkIconSymbolId(id) {
        const safe = String(id || "").replace(/[^A-Za-z0-9_-]/g, "");
        return safe ? "swhBmIco_" + safe : "";
    }

    /* 预加载网站图标；成功返回 true，失败/超时返回 false（缓存结果） */
    bookmarkIconReady(bm) {
        const url = bookmarkIconUrl(bm || {});
        if (!url) return Promise.resolve(false);
        this._bmIconStates = this._bmIconStates || new Map();
        this._bmIconLoads = this._bmIconLoads || new Map();
        if (this._bmIconStates.has(url)) return Promise.resolve(this._bmIconStates.get(url));
        if (this._bmIconLoads.has(url)) return this._bmIconLoads.get(url);
        const p = new Promise((resolve) => {
            let done = false;
            let timer = 0;
            const finish = (ok) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                this._bmIconStates.set(url, !!ok);
                this._bmIconLoads.delete(url);
                resolve(!!ok);
            };
            timer = setTimeout(() => finish(false), 900);
            try {
                const img = new Image();
                img.onload = () => finish(true);
                img.onerror = () => finish(false);
                img.referrerPolicy = "no-referrer";
                img.src = url;
            } catch (e) { finish(false); }
        });
        this._bmIconLoads.set(url, p);
        return p;
    }

    /* 把网站图标注册成页签可用的 SVG symbol；返回 symbol id，失败返回空串 */
    applyBookmarkIconSymbol(bm) {
        const id = this.bookmarkIconSymbolId(bm && bm.id);
        const url = bookmarkIconUrl(bm || {});
        if (!id || !url) return "";
        try {
            let sym = document.getElementById(id);
            if (!sym) {
                this.addIcons(`<symbol id="${esc(id)}" viewBox="0 0 24 24"><image x="1.5" y="1.5" width="21" height="21" preserveAspectRatio="xMidYMid meet"/></symbol>`);
                sym = document.getElementById(id);
            }
            if (!sym) return "";
            const img = sym.querySelector("image");
            if (!img) return "";
            img.setAttribute("href", url);
            this.repairBookmarkTabIcon(bm, id);
            return id;
        } catch (e) { return ""; }
    }

    /* 旧版本打开过的书签页签可能还是通用地球图标，图标加载成功后就地换成网站图标 */
    repairBookmarkTabIcon(bm, symId) {
        try {
            const title = String((bm && bm.title) || bookmarkHost(bm && bm.url) || "网页").slice(0, 40);
            if (!symId || !title) return;
            const tabs = document.querySelectorAll('.layout-tab-bar .item[data-type="tab-header"]');
            Array.prototype.forEach.call(tabs, (el) => {
                const tx = el.querySelector(".item__text");
                const txt = String(tx ? tx.textContent : el.textContent || "").trim();
                if (txt !== title) return;
                const use = el.querySelector("use");
                if (!use) return;
                const href = use.getAttribute("xlink:href") || use.getAttribute("href") || "";
                if (href !== "#swhBookmarkTab" && href !== "#" + symId) return;
                use.setAttribute("href", "#" + symId);
                use.setAttribute("xlink:href", "#" + symId);
            });
        } catch (e) { /* ignore */ }
    }

    registerBookmarkTab(id) {
        const type = this.bookmarkTabType(id);
        if (!type) return "";
        this._bmTabs = this._bmTabs || new Set();
        this._bmViews = this._bmViews || new Map();
        if (this._bmTabs.has(String(id))) return type;
        this._bmTabs.add(String(id));
        const plugin = this;
        this.addTab({
            type,
            init() {
                plugin.mountBookmarkTab(this.element, this.data || {}, String(id));
            },
            beforeDestroy() {
                plugin.unmountBookmarkTab(this.element);
            },
            destroy() { /* noop */ }
        });
        return type;
    }

    async openBookmarkTab(bm) {
        if (!bm) return null;
        const url = normalizeBookmarkUrl(bm.url);
        if (!url) return null;
        const type = this.registerBookmarkTab(bm.id);
        if (!type) return null;
        const title = String(bm.title || bookmarkHost(url) || "网页").slice(0, 40);
        const icon = normalizeBookmarkIcon(bm.icon);
        let tabIcon = "swhBookmarkTab";
        try {
            const ok = await this.bookmarkIconReady(bm);
            const symId = ok ? this.applyBookmarkIconSymbol(bm) : "";
            if (symId) tabIcon = symId;
        } catch (e) { /* fallback globe */ }
        try {
            const ret = openTab({
                app: this.app,
                custom: {
                    id: this.name + type,
                    icon: tabIcon,
                    title,
                    data: { id: String(bm.id), title, url, icon }
                },
                removeCurrentTab: false
            });
            setTimeout(() => {
                try { window.dispatchEvent(new CustomEvent("swh-bm-nav", { detail: { id: String(bm.id), url, title } })); } catch (e) { /* ignore */ }
                if (tabIcon !== "swhBookmarkTab") this.repairBookmarkTabIcon(bm, tabIcon);
            }, 40);
            return ret;
        } catch (e) {
            showMessage("在思源内打开失败，已改用浏览器打开", 3000, "error");
            openExternalUrl(url);
            return null;
        }
    }

    mountBookmarkTab(el, data, bmId) {
        const bm = data || {};
        const url = normalizeBookmarkUrl(bm.url);
        const title = String(bm.title || bookmarkHost(url) || "网页").slice(0, 40);
        const host = bookmarkHost(url);
        const icon = normalizeBookmarkIcon(bm.icon);
        const letter = (title.trim()[0] || host[0] || "网").toUpperCase();
        const ua = plainBrowserUA();
        el.innerHTML = `<div class="swh-root swh-bmview">
    <div class="swh-bmview__bar">
        <div class="swh-bmview__nav">
            <button type="button" class="swh-bmview__ib" data-bmv="back" title="后退" aria-label="后退" disabled>${ICON.chevL}</button>
            <button type="button" class="swh-bmview__ib" data-bmv="forward" title="前进" aria-label="前进" disabled>${ICON.chevR}</button>
            <button type="button" class="swh-bmview__ib" data-bmv="reload" title="刷新" aria-label="刷新">${ICON.refresh}</button>
        </div>
        <div class="swh-bmview__addr">
            <span class="swh-bmview__fav"><span class="swh-bmview__letter">${esc(letter)}</span>${icon ? `<img class="swh-bmview__favimg" src="${esc(icon)}" alt="" referrerpolicy="no-referrer">` : ""}</span>
            <span class="swh-bmview__meta"><span class="swh-bmview__title">${esc(title)}</span><span class="swh-bmview__url">${esc(host)}</span></span>
        </div>
        <button type="button" class="swh-bmview__ext" data-bmv="external" title="在默认浏览器中打开">${ICON.external}<span>浏览器打开</span></button>
    </div>
    <div class="swh-bmview__body">
        <webview class="swh-bmview__web"${ua ? ` useragent="${esc(ua)}"` : ""} allowfullscreen></webview>
        <div class="swh-bmview__mask"><div class="swh-bmview__loading"><span class="swh-bmview__spin"></span><span>正在加载 ${esc(host || "网页")}…</span></div></div>
        <div class="swh-bmview__fail">
            <span class="swh-bmview__failico">${ICON.alert}</span>
            <b class="swh-bmview__failt" data-bmv-failt>页面没有打开</b>
            <span class="swh-bmview__faild" data-bmv-err>可能是网络问题，或这个网站暂时无法在思源内打开</span>
            <div class="swh-bmview__failops">
                <button type="button" class="swh-btn swh-btn--mini" data-bmv="retry">重试</button>
                <button type="button" class="swh-btn swh-btn--mini swh-btn--primary" data-bmv="external">在浏览器打开</button>
            </div>
        </div>
    </div>
</div>`;
        const web = el.querySelector("webview");
        const mask = el.querySelector(".swh-bmview__mask");
        const fail = el.querySelector(".swh-bmview__fail");
        const failT = el.querySelector("[data-bmv-failt]");
        const failD = el.querySelector("[data-bmv-err]");
        const urlEl = el.querySelector(".swh-bmview__url");
        const btnBack = el.querySelector('[data-bmv="back"]');
        const btnFwd = el.querySelector('[data-bmv="forward"]');
        const fav = el.querySelector(".swh-bmview__fav");
        let curUrl = url;
        let favImg = fav && fav.querySelector(".swh-bmview__favimg");
        const hideMask = () => { if (mask) mask.classList.add("is-off"); };
        const showMask = () => { if (mask) mask.classList.remove("is-off"); };
        const hideFail = () => { if (fail) fail.classList.remove("is-on"); };
        const showFail = (msg) => {
            hideMask();
            if (failT) failT.textContent = "页面没有打开";
            if (failD) failD.textContent = msg || "可能是网络问题，或这个网站暂时无法在思源内打开";
            if (fail) fail.classList.add("is-on");
        };
        const updateNav = () => {
            let back = false, fwd = false;
            try { back = !!(web && typeof web.canGoBack === "function" && web.canGoBack()); } catch (e) {}
            try { fwd = !!(web && typeof web.canGoForward === "function" && web.canGoForward()); } catch (e) {}
            if (btnBack) btnBack.disabled = !back;
            if (btnFwd) btnFwd.disabled = !fwd;
        };
        const updateUrl = (next) => {
            const u = normalizeBookmarkUrl(next) || curUrl;
            if (u) curUrl = u;
            const h = bookmarkHost(curUrl);
            if (urlEl && h) urlEl.textContent = h;
            if (fav) {
                const nextIcon = bookmarkIconUrl({ url: curUrl, icon: curUrl === url ? icon : "" });
                if (favImg) {
                    if (nextIcon !== favImg.getAttribute("src")) favImg.setAttribute("src", nextIcon);
                } else if (nextIcon) {
                    favImg = document.createElement("img");
                    favImg.className = "swh-bmview__favimg";
                    favImg.alt = "";
                    favImg.referrerPolicy = "no-referrer";
                    favImg.src = nextIcon;
                    fav.appendChild(favImg);
                }
            }
        };
        if (fav) {
            const onFavErr = (e) => {
                const img = e.target;
                if (img && img.classList && img.classList.contains("swh-bmview__favimg")) img.style.display = "none";
            };
            fav.addEventListener("error", onFavErr, true);
        }
        const canEmbed = !!(web && (typeof web.loadURL === "function" || typeof web.reload === "function" || typeof web.getWebContentsId === "function"));
        const load = (u, force) => {
            const next = normalizeBookmarkUrl(u) || curUrl;
            if (!next || !web) return;
            curUrl = next;
            hideFail();
            showMask();
            updateUrl(next);
            try {
                if (typeof web.loadURL === "function") web.loadURL(next);
                else if (force) web.setAttribute("src", next);
                else web.setAttribute("src", next);
            } catch (e) { showFail(); }
        };
        if (!canEmbed) {
            showFail("当前环境不支持在思源内嵌打开网页，请点击下方按钮用浏览器打开");
            if (failT) failT.textContent = "无法在思源内打开";
        } else {
            try {
                web.setAttribute("src", url);
                web.addEventListener("dom-ready", () => {
                    hideMask();
                    updateNav();
                    try {
                        const p = web.executeJavaScript(BM_LINK_PATCH);
                        if (p && typeof p.catch === "function") p.catch(() => {});
                    } catch (e) { /* ignore */ }
                });
                web.addEventListener("did-start-loading", () => { hideFail(); showMask(); updateNav(); });
                web.addEventListener("did-stop-loading", () => { hideMask(); updateNav(); try { updateUrl(web.getURL()); } catch (e) {} });
                web.addEventListener("did-fail-load", (e) => {
                    if (!e || e.errorCode === -3 || e.isMainFrame === false) return;
                    showFail(`加载失败：${e.errorDescription || "网络不可用"}`);
                });
                web.addEventListener("did-navigate", (e) => { if (e && e.url) { curUrl = e.url; updateUrl(e.url); hideFail(); hideMask(); updateNav(); } });
                web.addEventListener("did-navigate-in-page", (e) => { if (e && e.url) { curUrl = e.url; updateUrl(e.url); updateNav(); } });
                web.addEventListener("new-window", (e) => {
                    try { e.preventDefault(); if (e.url && typeof web.loadURL === "function") { hideFail(); showMask(); web.loadURL(e.url); } } catch (err) { /* ignore */ }
                });
                web.addEventListener("crashed", () => showFail("页面意外退出，点击重试重新加载"));
            } catch (e) { showFail(); }
        }
        const onClick = (e) => {
            const b = e.target && e.target.closest ? e.target.closest("[data-bmv]") : null;
            if (!b || !el.contains(b)) return;
            const act = b.getAttribute("data-bmv");
            if (act === "back") {
                try { if (web && typeof web.canGoBack === "function" && web.canGoBack()) web.goBack(); } catch (e) {}
            } else if (act === "forward") {
                try { if (web && typeof web.canGoForward === "function" && web.canGoForward()) web.goForward(); } catch (e) {}
            } else if (act === "reload") {
                hideFail();
                if (!canEmbed) { showFail("当前环境不支持在思源内嵌打开网页，请点击下方按钮用浏览器打开"); return; }
                showMask();
                try { if (typeof web.reload === "function") web.reload(); else if (typeof web.loadURL === "function") web.loadURL(curUrl); } catch (e) {}
            } else if (act === "retry") {
                hideFail();
                if (!canEmbed) { showFail("当前环境不支持在思源内嵌打开网页，请点击下方按钮用浏览器打开"); return; }
                load(curUrl, true);
            } else if (act === "external") {
                let target = curUrl || url;
                try { if (web && typeof web.getURL === "function" && web.getURL()) target = web.getURL(); } catch (e) {}
                openExternalUrl(target);
            }
        };
        el.addEventListener("click", onClick);
        const onNav = (e) => {
            const d = e && e.detail;
            if (!d || String(d.id) !== String(bmId)) return;
            const next = normalizeBookmarkUrl(d.url);
            if (!next || next === curUrl) return;
            curUrl = next;
            if (!canEmbed) { updateUrl(next); return; }
            hideFail();
            load(next, false);
        };
        window.addEventListener("swh-bm-nav", onNav);
        this._bmViews = this._bmViews || new Map();
        this._bmViews.set(el, { onNav, web, onClick });
    }

    unmountBookmarkTab(el) {
        const rec = this._bmViews && this._bmViews.get(el);
        if (rec) {
            window.removeEventListener("swh-bm-nav", rec.onNav);
            try { if (rec.web && typeof rec.web.stop === "function") rec.web.stop(); } catch (e) {}
            this._bmViews.delete(el);
        }
        if (el) el.innerHTML = "";
    }

    /* 关闭所有页签后自动打开个人主页：最后一个关掉的是个人主页时不执行
       注意思源中心页签栏里还有个 .item--readonly 的"新建"按钮，只统计 data-type="tab-header" 的真页签 */
    setupAutoHomeOnCloseAll() {
        const getTabs = () => Array.from(document.querySelectorAll('.layout__center .layout-tab-bar > .item[data-type="tab-header"], .layout-center .layout-tab-bar > .item[data-type="tab-header"]'));
        const titleOf = (el) => {
            if (!el) return "";
            const t = el.querySelector(".item__text");
            return String((t ? t.textContent : el.textContent) || "").trim();
        };
        const isHome = (el) => {
            if (!el) return false;
            if (el.dataset.swhHome === "1") return true;
            if (titleOf(el) === this.tabTitle()) { el.dataset.swhHome = "1"; return true; }
            return false;
        };
        let prev = getTabs();
        prev.forEach((el) => { if (titleOf(el) === this.tabTitle()) el.dataset.swhHome = "1"; });
        let lastClosedHome = false;
        let opening = false;
        this._tabsTimer = setInterval(() => {
            if (this._unloaded) return;
            const cur = getTabs();
            const curSet = new Set(cur);
            const gone = prev.filter((el) => !curSet.has(el));
            if (!gone.length && cur.length === prev.length) { prev = cur; return; }
            if (gone.length) lastClosedHome = isHome(gone[gone.length - 1]);
            if (cur.length > 0) lastClosedHome = false;
            const wentEmpty = prev.length > 0 && cur.length === 0;
            prev = cur;
            if (!wentEmpty) return;
            if (lastClosedHome || opening) return;
            if (!this.config.openHomeOnCloseAll) return;
            opening = true;
            setTimeout(() => {
                opening = false;
                if (this._unloaded) return;
                if (!this.config.openHomeOnCloseAll) return;
                if (getTabs().length === 0) this.openHomepage();
            }, 120);
        }, 250);
    }

    openDoc(id) {
        if (!id) return;
        this.markSeen(id);
        try {
            openTab({
                app: this.app,
                doc: { id, action: ["cb-get-focus", "cb-get-scroll"] },
                removeCurrentTab: false
            });
        } catch (e) {
            showMessage("打开文档失败：" + ((e && e.message) || e), 3500, "error");
        }
    }

    openGallery() {
        try {
            openTab({
                app: this.app,
                custom: { id: GALLERY_TAB_ID, icon: "swcGallery", title: "光影图库", data: {} },
                removeCurrentTab: false
            });
        } catch (e) {
            showMessage("打开光影图库失败：请确认已安装并启用「光影图库」插件", 3200, "error");
        }
    }

    openReader(bookId) {
        try {
            openTab({
                app: this.app,
                custom: { id: READER_TAB_ID, icon: "swrBook", title: "书房", data: {} },
                removeCurrentTab: false
            });
        } catch (e) {
            showMessage("打开书房失败：请确认已安装并启用「书房」插件", 3200, "error");
            return;
        }
        if (bookId) this.revealReaderBook(bookId);
    }

    /* 书房目前没有对外深链参数：打开页签后，等书架渲染出来再点对应书封（只点当前可见页签） */
    revealReaderBook(bookId) {
        let tries = 0;
        const tick = () => {
            if (this._unloaded) return;
            const all = Array.from(document.querySelectorAll('.swr-root [data-act="open-book"]'))
                .filter((n) => n.dataset && String(n.dataset.id) === String(bookId));
            const hit = all.find((n) => n.getClientRects().length > 0);
            if (hit) { try { hit.click(); } catch (e) { /* ignore */ } return; }
            if (++tries < 26) setTimeout(tick, 130);
        };
        setTimeout(tick, 220);
    }

    /* 跳转到书房「读书笔记」并定位高亮对应想法 */
    openReaderIdea(markId) {
        if (markId) {
            window.__swcReaderPendingNote = { markId: String(markId), ts: Date.now() };
        }
        try {
            openTab({
                app: this.app,
                custom: { id: READER_TAB_ID, icon: "swrBook", title: "书房", data: {} },
                removeCurrentTab: false
            });
        } catch (e) {
            showMessage("打开书房失败：请确认已安装并启用「书房」插件", 3200, "error");
            return;
        }
        if (!markId) return;
        const fire = () => {
            if (this._unloaded) return;
            window.dispatchEvent(new CustomEvent("swc-reader:reveal-note", { detail: { markId: String(markId) } }));
        };
        setTimeout(fire, 60);
        setTimeout(() => {
            if (window.__swcReaderPendingNote && String(window.__swcReaderPendingNote.markId) === String(markId)) fire();
        }, 280);
    }

    focusSearch() {
        this.hubs.forEach((h) => h.focusSearch());
    }

    mountTab(element, viewScope) {
        this.unmountTab(element);
        element.innerHTML = `<div class="swh-root"><div class="swh-dash is-bare"><div class="swh-center"><div class="swh-loading">${ICON.logo}<span>正在整理你的主页…</span></div></div></div></div>`;
        const hub = new Hub(this, element, viewScope);
        this.hubs.push(hub);
        hub.mount();
    }

    unmountTab(element) {
        const i = this.hubs.findIndex((h) => h.el === element);
        if (i === -1) return;
        this.hubs[i].destroy();
        this.hubs.splice(i, 1);
    }

    /* ---------------- 接口 ---------------- */

    async loadNotebooks() {
        try {
            const data = await post("/api/notebook/lsNotebooks");
            this.notebooks = ((data && data.notebooks) || []).filter((n) => !n.closed);
        } catch (e) {
            this.notebooks = [];
        }
        return this.notebooks;
    }

    /* 全文搜索：按文档分组，返回命中的文档列表（标题 + 命中片段） */
    async searchDocs(q) {
        const query = String(q == null ? "" : q).trim();
        if (!query) return [];
        const res = await post("/api/search/fullTextSearchBlock", {
            query,
            page: 1,
            pageSize: 20,
            method: 0,
            paths: [],
            groupBy: 1,
            orderBy: 0,
            types: {
                document: true, heading: true, list: true, math: true, table: true, quote: true,
                code: true, html: true, paragraph: true, mark: true, super: true, sub: true
            }
        });
        const blocks = (res && res.blocks) || [];
        const out = [];
        const seen = new Set();
        blocks.forEach((b) => {
            const id = b && (b.id || b.rootID);
            if (!id || seen.has(id)) return;
            seen.add(id);
            // 标题保留思源的 <mark> 高亮（渲染时只放行 mark），另存一份纯文本用于保存
            const rawTitle = String(b.content || b.name || b.fcontent || "未命名文档");
            const plainTitle = stripTags(rawTitle) || "未命名文档";
            const kids = Array.isArray(b.children) ? b.children : [];
            let snippet = "";
            for (const c of kids) {
                const raw = String((c && (c.content || c.fcontent)) || "");
                if (!raw) continue;
                if (stripTags(raw) === plainTitle) continue;
                snippet = raw;
                break;
            }
            if (!snippet && kids.length) snippet = String(kids[0].content || kids[0].fcontent || "");
            out.push({
                id: String(id),
                title: rawTitle,
                plain: plainTitle,
                snippet: stripTags(snippet).slice(0, 140) ? snippet : "",
                path: String(b.hPath || ""),
                box: String(b.box || "")
            });
        });
        return out;
    }

    /* 新建（或打开已有的）某天日记 */
    async createDiary(key) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
        if (!m) throw new Error("日期格式不对");
        const [, y, mo, d] = m;
        let nb = this.config.diaryNotebook;
        if (!this.notebooks.length) await this.loadNotebooks();
        const list = this.notebooks || [];
        // 设置里选的笔记本被删掉/关闭了：回退到自动选择，避免新建必然失败
        if (nb && list.length && !list.some((n) => n.id === nb)) nb = "";
        if (!nb) {
            const prefer = list.find((n) => /日记|笔记|个人/.test(n.name)) || list[0];
            if (!prefer) throw new Error("没有可用的笔记本，请先在设置里选择日记笔记本");
            nb = prefer.id;
            this.config.diaryNotebook = nb;
            this.saveConfigNow();
        }
        const tpl = this.config.diaryPath || "/日记/{yyyy}/{yyyy-MM-dd}";
        let path = tpl
            .replace(/\{yyyy\}/g, y)
            .replace(/\{MM\}/g, mo)
            .replace(/\{dd\}/g, d)
            .replace(/\{yyyy-MM-dd\}/g, key);
        if (!path.startsWith("/")) path = "/" + path;
        path = path.replace(/\/+/g, "/").replace(/\/$/, "");
        try {
            const rows = await post("/api/query/sql", {
                stmt: `select id from blocks where type='d' and box='${sqlEsc(nb)}' and hpath='${sqlEsc(path)}' limit 1`
            });
            if (Array.isArray(rows) && rows.length) return { id: rows[0].id, existed: true };
        } catch (e) { /* 查不到就继续新建 */ }
        const id = await post("/api/filetree/createDocWithMd", { notebook: nb, path, markdown: "" });
        return { id: typeof id === "string" ? id : (id && id.id) || "", existed: false };
    }

    /* ---------------- 使用时长（后台每 30 秒记一次，窗口可见且 10 分钟内有操作才计） ---------------- */

    startUsageTracking() {
        this._lastAct = Date.now();
        this._actHandler = () => { this._lastAct = Date.now(); };
        ["pointerdown", "keydown", "wheel", "mousemove", "touchstart"].forEach((t) => {
            document.addEventListener(t, this._actHandler, { passive: true, capture: true });
        });
        this._usageTimer = setInterval(() => this.tickUsage(), 30000);
    }

    tickUsage() {
        try {
            if (document.visibilityState && document.visibilityState !== "visible") return;
            if (Date.now() - (this._lastAct || 0) > 10 * 60 * 1000) return;
            const key = fmtDateKey(new Date());
            const u = this.usage;
            if (!u.since) u.since = key;
            u.days[key] = (Number(u.days[key]) || 0) + 30;
            this.config.usageSince = u.since;
            this.saveUsage();
            document.querySelectorAll(".swh-usage-today").forEach((el) => {
                el.textContent = fmtUsage(u.days[key]);
            });
        } catch (e) { /* ignore */ }
    }

    /* ---------------- 插件列表里的「设置」 ---------------- */

    setupSetting() {
        const cfg = this.config;
        this.setting = new Setting({
            confirmCallback: () => {
                this.config = normalizeConfig(cfg);
                this.saveConfigNow();
                this.applyTheme();
                showMessage("个人主页设置已保存");
                this.hubs.forEach((h) => h.load());
            }
        });
        this.setting.addItem({
            title: "",
            description: "",
            direction: "row",
            createActionElement: () => this._buildSettingPanel()
        });
    }

    _buildSettingPanel() {
        const cfg = this.config;
        const root = document.createElement("div");
        root.className = "swh-set";
        root.innerHTML = `
            <div class="swh-set-master">
                <div class="swh-set-master__txt">
                    <div class="swh-set-master__t">个人主页</div>
                    <div class="swh-set-master__s">卡片式个人主页：全文搜索、最近文档、常用文档、随手记与今日统计</div>
                </div>
                <button type="button" class="swh-set-go" data-set="open">打开设置</button>
            </div>
            <div class="swh-set-cards">
                <div class="swh-set-card">
                    <div class="swh-set-card__h">称呼</div>
                    <div class="swh-set-card__b">
                        <input class="swh-set-input" data-set="name" type="text" maxlength="16" placeholder="出现在问候语里，如 宇哥" autocomplete="off" spellcheck="false" value="${esc(cfg.name || "")}">
                    </div>
                    <div class="swh-set-help">出现在问候语里；留空则使用思源用户名</div>
                </div>
                <div class="swh-set-card">
                    <div class="swh-set-card__h">启动行为</div>
                    <div class="swh-set-card__b">
                        <div class="swh-set-toggle">
                            <div class="swh-set-toggle__txt">
                                <div class="swh-set-toggle__t">打开思源时进入主页</div>
                                <div class="swh-set-toggle__s">每次启动思源后自动打开个人主页</div>
                            </div>
                            <button type="button" class="swh-set-sw${cfg.openOnLaunch ? " is-on" : ""}" data-set="launch" role="switch" aria-checked="${cfg.openOnLaunch ? "true" : "false"}"><i></i></button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="swh-set-foot">称呼与启动项点击底部「确认」后保存；外观皮肤、卡片开关、日历与随手记都在个人主页的「设置」页里，改完自动保存。</div>
        `;

        const input = root.querySelector('[data-set="name"]');
        input.addEventListener("input", () => { cfg.name = input.value; });
        root.addEventListener("click", (ev) => {
            const btn = ev.target.closest ? ev.target.closest("button") : null;
            if (!btn || !root.contains(btn)) return;
            if (btn.dataset.set === "launch") {
                cfg.openOnLaunch = !cfg.openOnLaunch;
                btn.classList.toggle("is-on", !!cfg.openOnLaunch);
                btn.setAttribute("aria-checked", cfg.openOnLaunch ? "true" : "false");
            } else if (btn.dataset.set === "open") {
                this.openHomepage();
                setTimeout(() => this.hubs.forEach((h) => h.go("settings")), 380);
            }
        });

        return root;
    }

    onunload() {
        this._unloaded = true;
        clearInterval(this._tabsTimer);
        clearTimeout(this._launchFallback);
        clearTimeout(this._wsTimer);
        if (this._cfgTimer) { clearTimeout(this._cfgTimer); this._cfgTimer = null; this.saveConfigNow(); }
        else clearTimeout(this._cfgTimer);
        if (this._seenTimer) { clearTimeout(this._seenTimer); this._seenTimer = null; this.saveSeen(); }
        clearTimeout(this._launchTimer);
        clearInterval(this._themeTimer);
        if (this._themeObs) { this._themeObs.disconnect(); this._themeObs = null; }
        (this._themeSettleTimers || []).forEach((t) => clearTimeout(t));
        this._themeSettleTimers = [];
        this._pendingMounts = [];
        clearInterval(this._usageTimer);
        clearInterval(this._wxTimer);
        if (this._onWs) this.eventBus.off("ws-main", this._onWs);
        clearTimeout(this._tabActTimer);
        if (this._onLinkedActivate) {
            document.removeEventListener("visibilitychange", this._onLinkedActivate);
            window.removeEventListener("focus", this._onLinkedActivate);
        }
        if (this._onTabClick) document.removeEventListener("click", this._onTabClick, true);
        if (this._actHandler) {
            ["pointerdown", "keydown", "wheel", "mousemove", "touchstart"].forEach((t) => {
                document.removeEventListener(t, this._actHandler, true);
            });
        }
        (this.hubs || []).slice().forEach((h) => h.destroy());
        this.hubs = [];
        if (swhCpopCloser) swhCpopCloser();
        document.querySelectorAll(".swh-modal, .swh-searchpop, .swh-dd-portal, .swh-toasts, .swh-ctx, .swh-cpop, .swh-sdots").forEach((n) => n.remove());
    }
}

/* ================================================================== *
 * Hub：一个主页页签内的视图
 * ================================================================== */

class Hub {
    constructor(plugin, el, viewScope) {
        this.plugin = plugin;
        this.el = el;
        this.viewScope = viewScope === "dock" ? "dock" : "main";
        this._cardsScope = this.viewScope;
        this.page = "home";
        this.loaded = false;
        this.loading = false;
        this._again = false;
        this.detached = false;
        this.now = new Date();
        const now = this.now;
        this.ui = {
            cal: { y: now.getFullYear(), m: now.getMonth() },
            search: { q: "", items: [], open: false, active: -1, loading: false, error: "" },
            bm: { q: "", group: "all", sort: "custom" },
            reader: { tab: "books" },
            subs: { y: now.getFullYear(), m: now.getMonth(), sort: "date", filter: "all" },
            todo: { filter: "today", date: "today", q: "", imp: false },
            note: { filter: "all", q: "" },
            movies: { status: "all", type: "all", sort: "updated", q: "" },
            pick: { q: "", items: [], group: "default", mode: "pin", active: 0, loading: false, pending: false }
        };
        this.data = {
            recent: [],
            stats: { notes: 0, words: 0 },
            dots: {},
            nodes: nodesEmpty(),
            heat: {},
            spaces: [],
            reader: readerEmpty(),
            gallery: galleryEmpty(),
            weather: normalizeWeather(this.plugin.weather)
        };
        this._galleryIdx = 0;
        this._gallerySpotIdx = 0;
        this._galleryTimer = null;
        this._docs = new Map();
        this.draftNote = "";
        this.draftTodo = "";
        this.draftTodoPage = "";
        this._capTab = "note";
        this._capText = "";
        this._cardsTab = "normal";
        this.ctxEl = null;
        this.focus = { running: false, mode: "count", elapsed: 0 };
        this._ftimer = null;
        this._focusFlush = 0;
        this.searchPop = null;
        this.ddEl = null;
        this.ddPortal = null;
        this.modalEl = null;
        this._modalKey = "";
        this._confirm = null;
        this._drag = null;
        this._dragging = false;
        this._searchTimer = null;
        this._pickTimer = null;
        this._clock = null;
        this._renderKey = "";
    }

    /* 卡片显示配置：主页页签与思源侧栏（Dock）各自独立 */
    cardsScope() {
        return this._cardsScope === "dock" ? "dock" : "main";
    }

    getCardState(scope) {
        const cfg = this.plugin.config;
        const isDock = (scope || this.viewScope) === "dock";
        const hiddenKey = isDock ? "dockHiddenCards" : "hiddenCards";
        const cardKey = isDock ? "dockCardOrder" : "cardOrder";
        const railKey = isDock ? "dockRailOrder" : "railOrder";
        if (!Array.isArray(cfg[hiddenKey])) cfg[hiddenKey] = (cfg.hiddenCards || []).slice();
        if (!Array.isArray(cfg[cardKey])) cfg[cardKey] = (cfg.cardOrder || CARD_KEYS).slice();
        if (!Array.isArray(cfg[railKey])) cfg[railKey] = (cfg.railOrder || RAIL_KEYS).slice();
        return {
            isDock,
            hidden: cfg[hiddenKey],
            cardOrder: normalizeOrder(cfg[cardKey], CARD_KEYS),
            railOrder: normalizeOrder(cfg[railKey], RAIL_KEYS),
            has: (k) => cfg[hiddenKey].includes(k),
            setHidden: (arr) => { cfg[hiddenKey] = arr; },
            addHidden: (k) => { if (!cfg[hiddenKey].includes(k)) cfg[hiddenKey] = cfg[hiddenKey].concat(k); },
            removeHidden: (k) => { cfg[hiddenKey] = cfg[hiddenKey].filter((x) => x !== k); },
            setOrder: (isRail, arr) => { cfg[isRail ? railKey : cardKey] = arr; }
        };
    }

    mount() {
        this.searchPop = document.createElement("div");
        this.searchPop.className = "swh-searchpop";
        this.searchPop.hidden = true;
        document.body.appendChild(this.searchPop);
        // 搜索面板挂在 body 上，自己处理点击；mousedown 阻止默认以保持输入框焦点
        this.searchPop.addEventListener("mousedown", (e) => { e.preventDefault(); });
        this.searchPop.addEventListener("click", (e) => {
            if (this.detached) return;
            const t = e.target.closest && e.target.closest("[data-act]");
            if (t) this.handleAction(t, e);
        });
        this.bind();
        this.render();
        this.startClock();
        this.startFocusTicker();
        this.load();
    }

    destroy() {
        this.detached = true;
        clearTimeout(this._searchTimer);
        clearTimeout(this._pickTimer);
        clearTimeout(this._dragTimer);
        this._dragTimer = null;
        if (this._dragScrollRaf) { cancelAnimationFrame(this._dragScrollRaf); this._dragScrollRaf = 0; }
        this._dragScroll = null;
        clearTimeout(this._gallerySpotFadeTimer);
        this._gallerySpotFadeTimer = null;
        clearInterval(this._clock);
        clearInterval(this._ftimer);
        clearInterval(this._galleryTimer);
        this._galleryTimer = null;
        if (this._masonryRO) { this._masonryRO.disconnect(); this._masonryRO = null; }
        if (this._masonryRaf) { cancelAnimationFrame(this._masonryRaf); this._masonryRaf = 0; }
        this.flushFocus(true);
        this.unbind();
        this.closeDD();
        this.closeModal();
        this.closeCtx();
        if (swhCpopCloser) swhCpopCloser();
        if (this.searchPop) {
            this.searchPop.remove();
            this.searchPop = null;
        }
        this.el.innerHTML = "";
    }

    /* ---------------- 事件绑定 ---------------- */

    bind() {
        this._onClick = (e) => {
            if (this.detached) return;
            if (this._dragging) return;
            const dd = e.target.closest && e.target.closest(".swh-dd");
            if (dd && this.el.contains(dd)) { this.toggleDD(dd); return; }
            const t = e.target.closest && e.target.closest("[data-act]");
            if (!t || !this.el.contains(t)) return;
            this.handleAction(t, e);
        };
        this._onInput = (e) => {
            if (this.detached) return;
            const t = e.target;
            if (!t || !t.dataset) return;
            if (t.dataset.filter === "q") { this.onSearchInput(t.value); return; }
            if (t.dataset.draft === "note") { this.draftNote = t.value; return; }
            if (t.dataset.draft === "note-page") {
                this.draftNotePage = t.value;
                const box = t.closest && t.closest(".swh-notecompose");
                const cnt = box && box.querySelector("[data-notecount]");
                if (cnt) cnt.textContent = `${t.value.length}/2000`;
                return;
            }
            if (t.dataset.draft === "todo") { this.draftTodo = t.value; return; }
            if (t.dataset.draft === "todo-page") { this.draftTodoPage = t.value; return; }
            if (t.dataset.todoEdit !== undefined) { this.todoEditText = t.value; return; }
            if (t.dataset.noteEdit !== undefined) { this.noteEditText = t.value; return; }
            if (t.dataset.noteQ !== undefined) { const ui = this.noteUI(); ui.q = t.value; this.refreshNotesPage(); return; }
            if (t.dataset.todoQ !== undefined) { const ui = this.todoUI(); ui.q = t.value; this.refreshTodoPage(); return; }
            if (t.dataset.bmQ !== undefined) { this.ui.bm.q = t.value; this.refreshBookmarksPage(); return; }
            if (t.dataset.movQ !== undefined) { this.moviesUI().q = t.value; this.refreshMoviesPage(); return; }
            if (t.dataset.set) this.onSettingInput(t);
        };
        this._onChange = (e) => {
            if (this.detached) return;
            const t = e.target;
            if (t && t.dataset && t.dataset.set) this.onSettingChange(t);
        };
        this._onKeydown = (e) => {
            if (this.detached) return;
            const t = e.target;
            if (e.key === "Escape") {
                if (t && t.dataset && t.dataset.todoEdit !== undefined) { this.cancelTodoEdit(); e.stopPropagation(); return; }
                if (t && t.dataset && t.dataset.noteEdit !== undefined) { this.cancelNoteEdit(); e.stopPropagation(); return; }
                if (this.modalEl) { this.closeModal(); e.stopPropagation(); return; }
                if (this.ddEl) { this.closeDD(); e.stopPropagation(); return; }
                if (this.ui.search.open) { this.closeSearchPop(); e.stopPropagation(); }
                return;
            }
            if (t && t.classList && t.classList.contains("swh-dd") && ["Enter", " ", "ArrowDown"].indexOf(e.key) !== -1) {
                e.preventDefault();
                this.openDD(t);
                return;
            }
            if (t && t.dataset && t.dataset.filter === "q") {
                const s = this.ui.search;
                if (!s.open || !s.items.length) return;
                if (e.key === "ArrowDown") { e.preventDefault(); s.active = (s.active + 1) % s.items.length; this.renderSearchPop(); }
                else if (e.key === "ArrowUp") { e.preventDefault(); s.active = (s.active - 1 + s.items.length) % s.items.length; this.renderSearchPop(); }
                else if (e.key === "Enter") {
                    e.preventDefault();
                    const it = s.items[s.active >= 0 ? s.active : 0];
                    if (it) this.openSearchItem(it);
                }
                return;
            }
            const draft = t && (t.dataset && (t.dataset.draft === "note" || t.dataset.draft === "note-page"));
            if (draft && !e.isComposing && e.keyCode !== 229 && e.key === "Enter" && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                this.addNote();
                return;
            }
            if (t && t.dataset && t.dataset.movDbq !== undefined && !e.isComposing && e.keyCode !== 229 && e.key === "Enter") {
                e.preventDefault();
                this.searchDoubanInModal();
                return;
            }
            if (t && t.dataset && t.dataset.draft === "todo" && e.key === "Enter") {
                e.preventDefault();
                this.addTodo();
                return;
            }
            if (t && t.dataset && t.dataset.draft === "todo-page" && e.key === "Enter") {
                e.preventDefault();
                this.addTodoPage();
                return;
            }
            if (t && t.dataset && t.dataset.todoEdit !== undefined && e.key === "Enter") {
                e.preventDefault();
                this.saveTodoEdit();
                return;
            }
            if (t && t.dataset && t.dataset.noteEdit !== undefined && !e.isComposing && e.keyCode !== 229 && e.key === "Enter" && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                this.saveNoteEdit();
                return;
            }
            if (t && t.dataset && t.dataset.set && e.key === "Enter" && t.tagName === "INPUT") {
                t.blur();
            }
        };
        this._onDocClick = (e) => {
            if (this.detached) return;
            const t = e.target;
            if (this.ctxEl && !(t.closest && t.closest(".swh-ctx"))) this.closeCtx();
            if (this.ddEl) {
                const inDD = t.closest && (t.closest(".swh-dd") || t.closest(".swh-dd-portal"));
                if (!inDD) this.closeDD();
            }
            if (!this.ui.search.open) return;
            if (t.closest && (t.closest(".swh-search") || t.closest(".swh-searchpop"))) return;
            this.closeSearchPop();
        };
        this._onDocScroll = (e) => {
            if (this.detached) return;
            if (this.ctxEl) this.closeCtx();
            if (!this.ddEl) return;
            const t = e.target;
            if (t && t.classList && (t.classList.contains("swh-dd-portal") || (t.closest && t.closest(".swh-dd-portal")))) return;
            this.closeDD();
        };
        this._onDocKey = (e) => {
            if (this.detached) return;
            if (this._modalKey === "gallery" && this.modalEl && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
                e.preventDefault();
                e.stopPropagation();
                this.galleryStep(e.key === "ArrowRight" ? 1 : -1);
                return;
            }
            if (e.key === "Escape" && this.ctxEl) { this.closeCtx(); e.stopPropagation(); return; }
            if (e.key === "Escape" && this.ddEl) {
                e.preventDefault();
                e.stopPropagation();
                this.closeDD();
                return;
            }
            if (e.key === "Escape" && this.modalEl) {
                e.stopPropagation();
                this.closeModal();
                return;
            }
            const key = (e.key || "").toLowerCase();
            if ((e.metaKey || e.ctrlKey) && key === "k") {
                if (!this.isVisible()) return;
                e.preventDefault();
                this.focusSearch();
            }
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && (key === "n" || e.code === "KeyN")) {
                if (!this.isVisible() || this.isTyping()) return;
                e.preventDefault();
                this.openCapture();
                return;
            }
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && /^[1-9]$/.test(key)) {
                if (!this.isVisible() || this.isTyping() || this.modalEl) return;
                const seq = this.navItems();
                const ni = parseInt(key, 10) - 1;
                if (ni >= 0 && ni < seq.length) {
                    e.preventDefault();
                    this.go(seq[ni].key);
                }
            }
        };
        this._onCtxMenu = (e) => {
            if (this.detached) return;
            const rcard = e.target.closest && e.target.closest(".swh-rcard[data-card]");
            if (rcard && this.el.contains(rcard)) {
                e.preventDefault();
                this.openRailCtx(e.clientX, e.clientY, rcard.dataset.card);
                return;
            }
            const grip = e.target.closest && e.target.closest(".swh-cardgrip");
            if (grip) {
                const card = grip.closest(".swh-card");
                if (card && card.dataset.card) {
                    e.preventDefault();
                    this.openCardCtx(e.clientX, e.clientY, card.dataset.card);
                }
                return;
            }
            const row = e.target.closest && e.target.closest(".swh-qitem, .swh-docrow, .swh-qmrow");
            if (!row || !this.el.contains(row)) return;
            const id = row.dataset.id || (row.querySelector("[data-id]") && row.querySelector("[data-id]").dataset.id);
            if (!id) return;
            e.preventDefault();
            this.openCtx(e.clientX, e.clientY, id);
        };
        this._onDragStart = (e) => this.onDragStart(e);
        this._onDragOver = (e) => this.onDragOver(e);
        this._onDragLeave = (e) => this.onDragLeave(e);
        this._onDrop = (e) => this.onDrop(e);
        this._onDragEnd = () => this.clearDrag();
        this._onDocDragStart = (e) => this.captureExternalDragStart(e);
        this._onDocDragEnd = () => {
            this._extDragDocs = null;
            if (!this._drag && this.el) this.clearDropMarks(this.el);
        };
        this._onKey = (e) => this._onKeydown(e);

        this._onImgErr = (e) => {
            const img = e.target;
            if (img && img.classList && (img.classList.contains("swh-bm__fav") || img.classList.contains("swh-rbook__img") || img.classList.contains("swh-mov__img"))) img.classList.add("is-bad");
        };
        this.el.addEventListener("click", this._onClick);
        this.el.addEventListener("error", this._onImgErr, true);
        this.el.addEventListener("input", this._onInput);
        this.el.addEventListener("change", this._onChange);
        this.el.addEventListener("keydown", this._onKey);
        this.el.addEventListener("dragstart", this._onDragStart);
        this.el.addEventListener("dragover", this._onDragOver, true);
        this.el.addEventListener("dragleave", this._onDragLeave, true);
        this.el.addEventListener("drop", this._onDrop, true);
        this.el.addEventListener("dragend", this._onDragEnd);
        document.addEventListener("dragstart", this._onDocDragStart, true);
        document.addEventListener("dragend", this._onDocDragEnd, true);
        this.el.addEventListener("contextmenu", this._onCtxMenu);
        document.addEventListener("click", this._onDocClick, true);
        document.addEventListener("keydown", this._onDocKey, true);
        this._onResize = () => {
            if (this.detached) return;
            if (this.ddEl) this.closeDD();
        };
        document.addEventListener("scroll", this._onDocScroll, true);
        window.addEventListener("resize", this._onResize);
        /* 圆点进度：滚动时高亮，停止 1 秒后淡化（不隐藏）；在其他页面滚动时也触发重绘以隐藏 */
        this._onScrollMark = (e) => {
            const t = e && e.target;
            if (t && t !== document && t.nodeType === 1 && !t.closest(".swh-body,.swh-railcard")) {
                this.scheduleScrollMark();
                return;
            }
            this._smActive = Date.now() + 1000;
            clearTimeout(this._smHideT);
            this._smHideT = setTimeout(() => { this._smActive = 0; if (!this.detached) this.scheduleScrollMark(); }, 1000);
            this.scheduleScrollMark();
        };
        this._onResizeMark = () => this.scheduleScrollMark();
        this._onTabMarkClick = (e) => {
            const t = e.target;
            if (!(t && t.closest && t.closest(".layout-tab-bar .item, .layout__dock .dock__item, .b3-list-item"))) return;
            this.scheduleScrollMark();
            clearTimeout(this._tabMarkT);
            this._tabMarkT = setTimeout(() => { if (!this.detached) this.scheduleScrollMark(); }, 180);
        };
        document.addEventListener("scroll", this._onScrollMark, true);
        document.addEventListener("click", this._onTabMarkClick, true);
        window.addEventListener("resize", this._onResizeMark);
        if (typeof MutationObserver !== "undefined") {
            /* 监听弹窗挂载与 class/style 变化（思源 .b3-dialog 先挂到 body，稍后才加 --open 类）；同时监听页签切换 */
            this._scObs = new MutationObserver((muts) => {
                for (const m of muts) {
                    const t = m.target;
                    if (m.type === "childList") {
                        if (t === document.body || (t && t.nodeType === 1 && (t.id === "dialogContainer" || (t.closest && t.closest("#dialogContainer,.b3-dialog")) || t === this.el || (t.contains && t.contains(this.el)) || (t.matches && t.matches(".layout-tab-bar,.layout-tab-container"))))) {
                            this.scheduleScrollMark();
                            break;
                        }
                    } else if (t && t.nodeType === 1) {
                        if (t === document.body || (t.matches && t.matches(".b3-dialog,.b3-dialog__scrim,.b3-menu,.protyle-hint")) || (t.closest && t.closest(".b3-dialog,.b3-menu")) || t === this.el || (t.contains && t.contains(this.el)) || (t.matches && t.matches(".layout-tab-bar .item,.layout-tab-container,.layout-tab"))) {
                            this.scheduleScrollMark();
                            break;
                        }
                    }
                }
            });
            this._scObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
        }
        this.scheduleScrollMark();
    }

    unbind() {
        this.el.removeEventListener("click", this._onClick);
        if (this._onImgErr) this.el.removeEventListener("error", this._onImgErr, true);
        this.el.removeEventListener("input", this._onInput);
        this.el.removeEventListener("change", this._onChange);
        this.el.removeEventListener("keydown", this._onKey);
        this.el.removeEventListener("dragstart", this._onDragStart);
        this.el.removeEventListener("dragover", this._onDragOver, true);
        if (this._onDragLeave) this.el.removeEventListener("dragleave", this._onDragLeave, true);
        this.el.removeEventListener("drop", this._onDrop, true);
        this.el.removeEventListener("dragend", this._onDragEnd);
        if (this._onDocDragStart) document.removeEventListener("dragstart", this._onDocDragStart, true);
        if (this._onDocDragEnd) document.removeEventListener("dragend", this._onDocDragEnd, true);
        this.el.removeEventListener("contextmenu", this._onCtxMenu);
        document.removeEventListener("click", this._onDocClick, true);
        document.removeEventListener("keydown", this._onDocKey, true);
        document.removeEventListener("scroll", this._onDocScroll, true);
        window.removeEventListener("resize", this._onResize);
        if (this._onScrollMark) {
            document.removeEventListener("scroll", this._onScrollMark, true);
            window.removeEventListener("resize", this._onResizeMark);
            this._onScrollMark = null;
            this._onResizeMark = null;
        }
        if (this._onTabMarkClick) {
            document.removeEventListener("click", this._onTabMarkClick, true);
            this._onTabMarkClick = null;
        }
        if (this._tabMarkT) { clearTimeout(this._tabMarkT); this._tabMarkT = 0; }
        if (this._scObs) { this._scObs.disconnect(); this._scObs = null; }
        if (this._smHideT) { clearTimeout(this._smHideT); this._smHideT = 0; }
        this._smActive = 0;
        if (this._smRaf) { cancelAnimationFrame(this._smRaf); this._smRaf = 0; }
        if (this._smMarks) {
            this._smMarks.forEach((rec) => { if (rec.bar && rec.bar.parentNode) rec.bar.remove(); });
            this._smMarks.clear();
        }
    }

    isVisible() {
        try {
            const r = this.el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && this.el.offsetParent !== null;
        } catch (e) { return false; }
    }

    /* 主页是否位于当前可见页签（而非被其他页签/浮层盖住）；用于隐藏挂在 body 上的滚动圆点 */
    isFrontVisible() {
        try {
            if (!this.el || !this.el.getClientRects().length) return false;
            const cs = getComputedStyle(this.el);
            if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") <= 0) return false;
            const r = this.el.getBoundingClientRect();
            const vw = window.innerWidth || document.documentElement.clientWidth || 0;
            const vh = window.innerHeight || document.documentElement.clientHeight || 0;
            if (r.width < 40 || r.height < 120 || r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) return false;
            const xs = [
                r.left + r.width / 2,
                r.left + Math.min(r.width - 24, Math.max(24, r.width * 0.35))
            ];
            const ys = [
                r.top + r.height / 2,
                r.top + Math.min(r.height - 24, Math.max(24, 120))
            ];
            for (const x of xs) {
                for (const y of ys) {
                    const px = Math.min(vw - 2, Math.max(2, Math.round(x)));
                    const py = Math.min(vh - 2, Math.max(2, Math.round(y)));
                    const hit = document.elementFromPoint(px, py);
                    if (hit && (hit === this.el || this.el.contains(hit))) return true;
                }
            }
            return false;
        } catch (e) {
            return true;
        }
    }

    isTyping() {
        try {
            const a = document.activeElement;
            if (a && this.el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
            if (a && this.modalEl && this.modalEl.contains(a)) return true;
            return false;
        } catch (e) { return false; }
    }

    startClock() {
        clearInterval(this._clock);
        this._clock = setInterval(() => {
            if (this.detached) return;
            const ck = this.el.querySelector(".swh-calclock");
            if (ck) ck.textContent = hmNow();
            const g = this.el.querySelector(".swh-greet__title");
            if (g) {
                const txt = this.greetingText();
                if (g.textContent !== txt) g.textContent = txt;
            }
            // 跨天后刷新统计
            const d = new Date();
            if (fmtDateKey(d) !== fmtDateKey(this.now)) {
                this.now = d;
                this.load();
            }
        }, 20000);
    }

    go(page) {
        if (!page) return;
        if ((page === "subscriptions" || page === "assets" || page === "movies") && this.plugin.cardLocked(page)) {
            this.openLicense(page);
            return;
        }
        this.page = page;
        this.todoEditId = "";
        this.todoEditText = "";
        this.noteEditId = "";
        this.noteEditText = "";
        this.closeSearchPop();
        this.render();
        this.el.scrollTop = 0;
        const body = this.el.querySelector(".swh-body");
        if (body) body.scrollTop = 0;
        if (page === "settings") { this.refreshGalleryState(); this.refreshProjectState(); this.refreshReaderState(); }
    }

    /* ---------------- 数据加载 ---------------- */

    async load() {
        if (this.detached) return;
        if (this.loading) { this._again = true; return; }
        this.loading = true;
        try {
            const now = new Date();
            this.now = now;
            const [recent, stats, dots, nodes, heat, spaces, reader, gallery] = await Promise.all([
                this.fetchRecent().catch(() => this.data.recent),
                this.fetchStats().catch(() => this.data.stats),
                this.fetchMonthDots(this.ui.cal.y, this.ui.cal.m).catch(() => this.data.dots),
                this.fetchNodes().catch(() => this.data.nodes),
                this.fetchHeat().catch(() => this.data.heat),
                this.fetchSpaces().catch(() => this.data.spaces),
                this.fetchReader().catch(() => this.data.reader),
                this.fetchGallery().catch(() => this.data.gallery)
            ]);
            if (this.detached) return;
            this.data.recent = recent || [];
            this.data.stats = stats || { notes: 0, words: 0 };
            this.data.dots = dots || {};
            this.data.nodes = nodes || { items: [], overdue: 0, soon: 0, docs: 0 };
            this.data.heat = heat || {};
            this.data.spaces = spaces || [];
            this.data.reader = reader || readerEmpty();
            this.data.gallery = gallery || galleryEmpty();
            // 最近查看时间也计入「上次打开」，常用文档里据此判断多少天没点开
            const seen = this.plugin.seen || (this.plugin.seen = {});
            let seenChanged = false;
            (this.data.recent || []).forEach((d) => {
                const ts = Number(d.viewedAt) || 0;
                if (ts > (Number(seen[d.id]) || 0)) { seen[d.id] = ts; seenChanged = true; }
            });
            if (seenChanged) this.plugin.saveSeen();
            if (!this.plugin.notebooks.length) {
                try { await this.plugin.loadNotebooks(); } catch (e) { /* ignore */ }
            }
            // 同步常用文档里文档的标题 / 路径（文档改名后自动更新）
            const changed = await this.refreshPinnedMeta();
            this.loaded = true;
            if (changed) this.plugin.saveQuick();
        } finally {
            this.loading = false;
        }
        if (this.detached) return;
        this.render();
        this.refreshWeather(false);
        if (this._again) { this._again = false; this.load(); }
    }

    /* 城市地理编码：Open-Meteo（精确匹配城市名，自动尝试去掉市/县/区后缀），
       找不到时回退 OpenStreetMap Nominatim，覆盖「都江堰」「稻城」这类区县 */
    async geocodeWeatherCity(city) {
        const trimCity = (s) => String(s || "").trim().replace(/(市|县|区)$/u, "");
        const trimRegion = (s) => String(s || "").trim().replace(/(省|市)$/u, "");
        const variants = [];
        const addVariant = (q) => {
            const v = String(q || "").trim();
            if (v && !variants.includes(v)) variants.push(v);
        };
        addVariant(city);
        addVariant(city.replace(/(特别行政区|自治区|自治州|地区|市|县|区|旗|盟|州)$/u, ""));
        for (const q of variants) {
            const res = await wxFetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=zh&format=json`, 8000);
            if (!res.ok) {
                if (res.status >= 500) throw new Error(`城市查询失败（${res.status}）`);
                continue;
            }
            const geo = await res.json();
            const g = geo && Array.isArray(geo.results) ? geo.results[0] : null;
            if (!g) continue;
            const lat = Number(g.latitude);
            const lon = Number(g.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            const place = trimCity(g.name || q) || trimCity(q) || trimCity(city) || city;
            const parts = [];
            if (g.admin1) {
                const r = trimRegion(g.admin1);
                if (r && r !== place) parts.push(r);
            }
            if (g.country && g.country !== "中国" && g.country !== place) parts.push(String(g.country));
            return { place, region: parts.slice(0, 2).join(" · ").slice(0, 60), lat, lon, source: "open-meteo" };
        }
        // Open-Meteo 未收录时回退 Nominatim（只查一次，低频率）
        try {
            const res = await wxFetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=jsonv2&limit=1&accept-language=zh-CN&addressdetails=1`, 7000);
            if (res.ok) {
                const arr = await res.json();
                const it = Array.isArray(arr) ? arr[0] : null;
                const lat = Number(it && it.lat);
                const lon = Number(it && it.lon);
                if (it && Number.isFinite(lat) && Number.isFinite(lon)) {
                    const ad = it.address || {};
                    const rawPlace = it.name || ad.city || ad.town || ad.county || ad.village || ad.municipality || city;
                    const place = trimCity(rawPlace) || trimCity(city) || city;
                    const parts = [];
                    const st = trimRegion(ad.state || ad.province || ad.region || "");
                    if (st && st !== place) parts.push(st);
                    if (ad.country && ad.country !== "中国" && ad.country !== place) parts.push(String(ad.country));
                    return { place, region: parts.slice(0, 2).join(" · ").slice(0, 60), lat, lon, source: "osm" };
                }
            }
        } catch (e) {
            // 已确认 Open-Meteo 可访问，只是区县名没匹配上；不要让 Nominatim 的慢/失败盖过「未找到」
        }
        throw new Error(`未找到「${city}」，换个城市名试试`);
    }

    /* 天气：Open-Meteo 免费接口（地理编码 + 当前/4 日预报），30 分钟缓存，可手动刷新 */
    async refreshWeather(force = false) {
        if (this.detached) return null;
        const cfg = this.plugin.config || {};
        const city = String(cfg.weatherCity || WEATHER_DEFAULT_CITY).trim() || WEATHER_DEFAULT_CITY;
        const rawPrev = this.data.weather || this.plugin.weather;
        const prev = normalizeWeather(rawPrev);
        const fresh = !!(prev.current && prev.city === city && prev.updatedAt && (Date.now() - prev.updatedAt < WEATHER_TTL));
        if (!force && fresh) return prev;
        if (!force && rawPrev && rawPrev.loading && rawPrev.city === city) return prev;
        const seq = (this._wxSeq || 0) + 1;
        this._wxSeq = seq;
        if (prev.city !== city) {
            prev.city = city;
            prev.place = "";
            prev.region = "";
            prev.current = null;
            prev.daily = [];
            prev.updatedAt = 0;
            prev.error = "";
        }
        const loading = Object.assign({}, prev, { city, loading: true, error: "" });
        this.data.weather = loading;
        this.plugin.weather = loading;
        this.render();
        try {
            const geo = await this.geocodeWeatherCity(city);
            const { place, region, lat, lon } = geo;
            const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4`;
            const wxRes = await wxFetch(wxUrl, 10000);
            if (!wxRes.ok) throw new Error(`天气更新失败（${wxRes.status}）`);
            const wx = await wxRes.json();
            const cur = wx && wx.current ? wx.current : {};
            const d = wx && wx.daily ? wx.daily : {};
            const times = Array.isArray(d.time) ? d.time : [];
            const daily = times.map((t, i) => {
                const mx = numOrNull(Array.isArray(d.temperature_2m_max) ? d.temperature_2m_max[i] : null);
                const mn = numOrNull(Array.isArray(d.temperature_2m_min) ? d.temperature_2m_min[i] : null);
                if (mx === null || mn === null) return null;
                const pop = numOrNull(Array.isArray(d.precipitation_probability_max) ? d.precipitation_probability_max[i] : null);
                return {
                    date: String(t || ""),
                    code: Math.round(numOrNull(Array.isArray(d.weather_code) ? d.weather_code[i] : null) ?? 0),
                    max: Math.round(mx),
                    min: Math.round(mn),
                    pop: pop === null ? null : Math.round(pop)
                };
            }).filter(Boolean).slice(0, 4);
            const temp = numOrNull(cur.temperature_2m);
            if (temp === null) throw new Error("天气数据不完整");
            const feels = numOrNull(cur.apparent_temperature);
            const humidity = numOrNull(cur.relative_humidity_2m);
            const wind = numOrNull(cur.wind_speed_10m);
            const out = {
                city,
                place,
                region,
                geoSource: geo.source || "",
                lat,
                lon,
                current: {
                    temp: Math.round(temp),
                    feels: feels === null ? null : Math.round(feels),
                    humidity: humidity === null ? null : Math.round(humidity),
                    wind: wind === null ? null : Math.round(wind),
                    code: Math.round(numOrNull(cur.weather_code) ?? 0),
                    isDay: cur.is_day !== 0
                },
                daily,
                updatedAt: Date.now(),
                error: "",
                loading: false
            };
            if (this.detached || seq !== this._wxSeq) return out;
            this.data.weather = out;
            this.plugin.weather = out;
            this.plugin.saveWeather();
            this.render();
            return out;
        } catch (e) {
            if (this.detached || seq !== this._wxSeq) return prev;
            const msg = (e && e.name === "AbortError")
                ? "天气服务响应超时，稍后再试"
                : ((e && e.name === "TypeError") ? "网络连接失败，稍后再试" : ((e && e.message) || "天气获取失败"));
            const fail = Object.assign({}, prev, { city, loading: false, error: msg });
            this.data.weather = fail;
            this.plugin.weather = fail;
            this.render();
            return fail;
        }
    }

    /* 光影图库联动：读图库目录和收藏/标签元数据（只读，不改图库任何数据） */
    async pluginEnabled(pkgName) {
        try {
            const pres = await fetch("/api/file/getFile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: GALLERY_PETALS_PATH }) });
            if (pres && pres.ok) {
                const ptxt = await pres.text();
                let plist = null;
                try { plist = JSON.parse(ptxt); } catch (e) { plist = null; }
                if (Array.isArray(plist)) return plist.some((v) => v && v.name === pkgName && v.enabled !== false);
            }
        } catch (e) { /* 读不到插件清单时按启用处理，避免误隐藏 */ }
        return true;
    }

    /* 书房联动：只读 books.json / stats.json，封面走书房静态目录；不改书房数据 */
    async fetchReader() {
        if (!(await this.pluginEnabled("swc-reader"))) return Object.assign(readerEmpty(), { pluginOn: false });
        const readJson = async (path) => {
            try {
                const res = await fetch("/api/file/getFile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
                if (!res || !res.ok) return null;
                const txt = await res.text();
                return JSON.parse(txt);
            } catch (e) { return null; }
        };
        const raw = await readJson(READER_BOOKS_PATH);
        const arr = raw && Array.isArray(raw.books) ? raw.books : [];
        const books = arr.filter((x) => x && x.id && x.title).map((x) => {
            const title = String(x.title).trim() || "未命名";
            const author = String(x.author || "").trim();
            const base = String(x.cover || "").split("/").pop();
            const full = Number(x.progress && x.progress.p);
            const pct = x.status === "finished" ? 100 : (Number.isFinite(full) ? Math.max(0, Math.min(100, full)) : 0);
            const status = x.status === "finished" ? "finished" : (pct > 0 || x.status === "reading" ? "reading" : "unread");
            return {
                id: String(x.id), title: title.slice(0, 120), author: author.slice(0, 60),
                format: String(x.format || "BOOK").toUpperCase().slice(0, 8),
                status, pct: Math.round(pct * 10) / 10,
                fav: !!x.fav,
                lastReadAt: Number(x.lastReadAt) || 0,
                addedAt: Number(x.addedAt) || 0,
                cover: base ? `${READER_URL_PREFIX}/covers/${encodeURIComponent(base)}?v=${encodeURIComponent(String(x.updatedAt || x.addedAt || 0).slice(-6))}` : ""
            };
        });
        // 在读优先，其次按最近阅读 / 加入时间；卡片最多铺 24 本，轮播用
        books.sort((a, b) => (Number(b.status === "reading") - Number(a.status === "reading")) || ((b.lastReadAt || b.addedAt) - (a.lastReadAt || a.addedAt)));
        const [stats, marksRaw] = await Promise.all([readJson(READER_STATS_PATH), readJson(READER_MARKS_PATH)]);
        const todayMin = Math.max(0, Math.round(Number(stats && stats.days && stats.days[fmtDateKey(new Date())]) || 0));
        const bookTitles = new Map(books.map((b) => [b.id, b.title]));
        const marksArr = marksRaw && Array.isArray(marksRaw.marks) ? marksRaw.marks : [];
        const ideas = marksArr
            .filter((m) => m && m.id && String(m.note || "").trim())
            .map((m) => {
                const bookId = String(m.bookId || "");
                return {
                    id: String(m.id),
                    bookId,
                    bookTitle: bookTitles.get(bookId) || "未知书籍",
                    text: String(m.text || "").trim().replace(/\s+/g, " ").slice(0, 140),
                    note: String(m.note || "").trim().slice(0, 240),
                    color: READER_HL_COLORS[m.color] ? m.color : "yellow",
                    time: Number(m.updatedAt || m.createdAt) || 0
                };
            })
            .sort((a, b) => b.time - a.time);
        return {
            books: books.slice(0, 24),
            ideas: ideas.slice(0, 12),
            total: books.length,
            reading: books.filter((b) => b.status === "reading").length,
            finished: books.filter((b) => b.status === "finished").length,
            todayMin,
            ideaTotal: ideas.length,
            markTotal: marksArr.length,
            exists: !!raw,
            pluginOn: true
        };
    }

    async refreshReaderState() {
        const on = await this.pluginEnabled("swc-reader");
        if (this.detached) return;
        const cur = !(this.data.reader && this.data.reader.pluginOn === false);
        if (cur === on) return;
        if (on) {
            try { this.data.reader = await this.fetchReader(); } catch (e) { this.data.reader = readerEmpty(); }
        } else {
            this.data.reader = Object.assign(readerEmpty(), { pluginOn: false });
        }
        if (!this.detached) this.render();
    }

    async toggleReaderCard(scope) {
        const on = await this.pluginEnabled("swc-reader");
        if (this.detached) return;
        const cardState = this.getCardState(scope || this.cardsScope());
        if (!on) {
            this.data.reader = Object.assign(readerEmpty(), { pluginOn: false });
            showMessage("未启用或未下载书房插件，请先启用或下载后再打开卡片", 2800);
            if (this.page === "settings") this.render();
            return;
        }
        // 书房停用期间卡片是临时隐藏的（不写入 hiddenCards），重新启用后第一次点击直接打开
        const visible = !cardState.has("reader") && !(this.data.reader && this.data.reader.pluginOn === false);
        if (!visible) {
            cardState.removeHidden("reader");
            if (!this.data.reader) this.data.reader = readerEmpty();
            this.data.reader.pluginOn = true;
            this.plugin.saveConfigNow();
            showMessage("已打开「书房」卡片", 1600);
            this.fetchReader().then((rd) => {
                if (this.detached) return;
                this.data.reader = rd || readerEmpty();
                this.render();
            }).catch(() => { this.render(); });
            this.render();
        } else {
            cardState.addHidden("reader");
            this.plugin.saveConfigNow();
            this.render();
        }
    }

    refreshReaderCard() {
        this.fetchReader().then((rd) => {
            if (this.detached) return;
            this.data.reader = rd || readerEmpty();
            this.render();
        }).catch(() => {});
    }

    async refreshGalleryState() {
        const on = await this.pluginEnabled("swc-gallery");
        if (this.detached) return;
        const cur = !(this.data.gallery && this.data.gallery.pluginOn === false);
        if (cur === on) return;
        if (on) {
            try { this.data.gallery = await this.fetchGallery(); } catch (e) { this.data.gallery = galleryEmpty(); }
        } else {
            this.data.gallery = Object.assign(galleryEmpty(), { pluginOn: false });
        }
        if (!this.detached) this.render();
    }

    async refreshProjectState() {
        const on = await this.pluginEnabled("swc-project-hub");
        if (this.detached) return;
        const cur = !(this.data.nodes && this.data.nodes.pluginOn === false);
        if (cur === on) return;
        if (on) {
            try { this.data.nodes = await this.fetchNodes(); } catch (e) { this.data.nodes = nodesEmpty(); }
        } else {
            this.data.nodes = Object.assign(nodesEmpty(), { pluginOn: false });
        }
        if (!this.detached) this.render();
    }

    async toggleProjectCard(scope) {
        if (this.plugin.cardLocked("project")) { this.openLicense("project"); return; }
        const on = await this.pluginEnabled("swc-project-hub");
        if (this.detached) return;
        const cardState = this.getCardState(scope || this.cardsScope());
        if (!on) {
            this.data.nodes = Object.assign(nodesEmpty(), { pluginOn: false });
            showMessage("未启用或未下载项目管家插件，请先启用或下载后再打开卡片", 2800);
            if (this.page === "settings") this.render();
            return;
        }
        // 目标插件停用期间卡片是「临时隐藏」的（未写入 hiddenCards），重新启用后第一次点击应当直接打开
        const visible = !cardState.has("project") && !(this.data.nodes && this.data.nodes.pluginOn === false);
        if (!visible) {
            cardState.removeHidden("project");
            if (!this.data.nodes) this.data.nodes = nodesEmpty();
            this.data.nodes.pluginOn = true;
            this.plugin.saveConfigNow();
            showMessage("已打开「项目节点」卡片", 1600);
            this.fetchNodes().then((nd) => {
                if (this.detached) return;
                this.data.nodes = nd || nodesEmpty();
                this.render();
            }).catch(() => { this.render(); });
            this.render();
        } else {
            cardState.addHidden("project");
            this.plugin.saveConfigNow();
            this.render();
        }
    }

    async toggleGalleryCard(scope) {
        if (this.plugin.cardLocked("gallery")) { this.openLicense("gallery"); return; }
        const on = await this.pluginEnabled("swc-gallery");
        if (this.detached) return;
        const cardState = this.getCardState(scope || this.cardsScope());
        if (!on) {
            this.data.gallery = Object.assign(galleryEmpty(), { pluginOn: false });
            showMessage("未启用或未下载光影图库插件，请先启用或下载后再打开卡片", 2800);
            if (this.page === "settings") this.render();
            return;
        }
        const visible = !cardState.has("gallery") && !(this.data.gallery && this.data.gallery.pluginOn === false);
        if (!visible) {
            cardState.removeHidden("gallery");
            if (!this.data.gallery) this.data.gallery = galleryEmpty();
            this.data.gallery.pluginOn = true;
            this.plugin.saveConfigNow();
            showMessage("已打开「光影图库」卡片", 1600);
            this.fetchGallery().then((g) => {
                if (this.detached) return;
                this.data.gallery = g || galleryEmpty();
                this.render();
            }).catch(() => { this.render(); });
            this.render();
        } else {
            cardState.addHidden("gallery");
            this.plugin.saveConfigNow();
            this.render();
        }
    }

    async fetchGallery() {
        // 光影图库插件被关闭/停用时，主页不再展示联动卡片
        if (!(await this.pluginEnabled("swc-gallery"))) return Object.assign(galleryEmpty(), { pluginOn: false });
        if (this.plugin.cardLocked("gallery")) return galleryEmpty();
        let dirs;
        try { dirs = await post("/api/file/readDir", { path: GALLERY_ROOT }); } catch (e) { return galleryEmpty(); }
        if (!Array.isArray(dirs)) return galleryEmpty();
        const albumNames = dirs.filter((d) => d && d.isDir && !String(d.name || "").startsWith(".")).map((d) => String(d.name));
        let meta = {};
        try {
            const res = await fetch("/api/file/getFile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: GALLERY_META_PATH }) });
            if (res && res.ok) {
                const txt = await res.text();
                try { const j = JSON.parse(txt); if (j && typeof j === "object") meta = j; } catch (e) { /* 无元数据 */ }
            }
        } catch (e) { /* 无元数据时照常展示照片 */ }
        const favs = meta && meta.favorites && typeof meta.favorites === "object" ? meta.favorites : {};
        const lists = await Promise.all(albumNames.map(async (album) => {
            let items = [];
            try { items = await post("/api/file/readDir", { path: GALLERY_ROOT + "/" + album }); } catch (e) { items = []; }
            return (Array.isArray(items) ? items : []).filter((it) => it && !it.isDir && !String(it.name || "").startsWith(".") && GALLERY_IMG_RE.test(String(it.name))).map((it) => {
                const name = String(it.name);
                const key = album + "/" + name;
                const raw = Number(it.updated) || 0;
                const updated = raw && raw < 1e12 ? raw * 1000 : raw; // 图库接口给的是秒，统一成毫秒
                return { key, album, name, updated, fav: !!favs[key], url: GALLERY_URL_PREFIX + "/" + album.split("/").map(encodeURIComponent).join("/") + "/" + encodeURIComponent(name) };
            });
        }));
        const photos = [].concat(...lists).sort((a, b) => (b.updated - a.updated) || b.name.localeCompare(a.name));
        return { photos, total: photos.length, albums: albumNames.length, favs: photos.filter((x) => x.fav).length, albumNames, exists: true, pluginOn: true };
    }

    async fetchRecent() {
        const raw = await post("/api/storage/getRecentDocs");
        const list = Array.isArray(raw) ? raw : [];
        const ids = [];
        list.forEach((r) => {
            const id = r && (r.rootID || r.id);
            if (id && ids.indexOf(id) === -1) ids.push(id);
        });
        const meta = await this.queryDocsMeta(ids);
        const out = [];
        const seen = new Set();
        list.forEach((r) => {
            const id = r && (r.rootID || r.id);
            if (!id || seen.has(id)) return;
            seen.add(id);
            const m = meta[id];
            if (!m) return; // 已删除的文档不显示
            out.push({ id, title: m.content || r.title || "未命名文档", path: m.hpath || "", box: m.box || "", viewedAt: r.viewedAt || 0 });
            this._docs.set(id, { id, title: m.content || r.title || "未命名文档", path: m.hpath || "" });
        });
        return out;
    }

    async queryDocsMeta(ids) {
        const meta = {};
        const list = (ids || []).filter(Boolean);
        if (!list.length) return meta;
        try {
            const stmt = `select id, content, hpath, box, path from blocks where id in (${list.map((id) => "'" + sqlEsc(id) + "'").join(",")})`;
            const rows = await post("/api/query/sql", { stmt });
            (Array.isArray(rows) ? rows : []).forEach((r) => { if (r && r.id) meta[r.id] = r; });
        } catch (e) { /* ignore */ }
        return meta;
    }

    async refreshPinnedMeta() {
        const q = this.plugin.quick;
        const ids = q.items.map((it) => it.id).filter(Boolean);
        if (!ids.length) return false;
        // 始终按最新元数据刷新，不能因为 _docs 里缓存过就跳过：同一会话内改名/移动后也要跟着更新
        const meta = await this.queryDocsMeta(ids);
        let changed = false;
        q.items.forEach((it) => {
            const m = meta[it.id];
            if (!m) return; // 文档暂时查不到（已删除或尚未同步）时保留原来的固定项
            const title = m.content || it.title;
            const path = m.hpath || it.path;
            this._docs.set(it.id, { id: it.id, title, path });
            if (title && title !== it.title) { it.title = title; changed = true; }
            if (path && path !== it.path) { it.path = path; changed = true; }
        });
        return changed;
    }

    async fetchStats() {
        const day = sqlDay(new Date());
        const [noteRows, wordRows] = await Promise.all([
            post("/api/query/sql", { stmt: "select count(*) as c from blocks where type='d'" }),
            post("/api/query/sql", {
                stmt: `select coalesce(sum(length(content)),0) as s from blocks where type in ('p','h','l','i','c','t','b','callout','m','tb') and updated >= '${day}000000'`
            })
        ]);
        return {
            notes: Number((noteRows && noteRows[0] && noteRows[0].c) || 0),
            words: Number((wordRows && wordRows[0] && wordRows[0].s) || 0)
        };
    }

    async fetchMonthDots(y, m) {
        const ym = `${y}${pad2(m + 1)}`;
        const rows = await post("/api/query/sql", {
            stmt: `select substr(created,1,8) as d, count(*) as c from blocks where type='d' and created >= '${ym}01000000' and created <= '${ym}31235959' group by substr(created,1,8)`
        });
        const dots = {};
        (Array.isArray(rows) ? rows : []).forEach((r) => {
            if (r && r.d) dots[String(r.d)] = Number(r.c) || 1;
        });
        return dots;
    }

    async fetchHeat() {
        const end = new Date();
        const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 90);
        const rows = await post("/api/query/sql", {
            stmt: `select substr(updated,1,8) as d, coalesce(sum(length(content)),0) as s from blocks where type in ('p','h','l','i','c','t','b','callout','m','tb') and updated >= '${sqlDay(start)}000000' group by substr(updated,1,8)`
        });
        const out = {};
        (Array.isArray(rows) ? rows : []).forEach((r) => { if (r && r.d) out[String(r.d)] = Number(r.s) || 0; });
        return out;
    }

    async fetchSpaces() {
        const d = new Date();
        const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 30);
        const rows = await post("/api/query/sql", {
            stmt: `select box, count(*) as c from blocks where type='d' and updated >= '${sqlDay(start)}000000' group by box order by c desc limit 6`
        });
        const books = this.plugin.notebooks || [];
        return (Array.isArray(rows) ? rows : []).map((r) => {
            const b = books.find((x) => x.id === r.box);
            return { id: String(r.box || ""), name: b ? b.name : String(r.box || "笔记本"), count: Number(r.c) || 0 };
        }).filter((x) => x.id);
    }

    async fetchNodes() {
        // 项目管家插件被关闭/停用时，右栏不再展示项目节点卡片
        if (!(await this.pluginEnabled("swc-project-hub"))) return Object.assign(nodesEmpty(), { pluginOn: false });
        if (this.plugin.cardLocked("project")) return nodesEmpty();
        const stmt = "select a.block_id as id, a.value as nodes, b.content as name, b.hpath as hpath, s.value as stage from attributes a join blocks b on b.id = a.block_id left join attributes s on s.block_id = a.block_id and s.name = 'custom-swc-stage' where a.name = 'custom-swc-nodes'";
        const rows = await post("/api/query/sql", { stmt });
        return Object.assign(parseProjectNodes(rows), { pluginOn: true });
    }

    /* ---------------- 文案 ---------------- */

    greetingText() {
        const h = new Date().getHours();
        const word = h < 6 ? "凌晨好" : (h < 9 ? "早上好" : (h < 12 ? "上午好" : (h < 14 ? "中午好" : (h < 18 ? "下午好" : "晚上好"))));
        let name = String(this.plugin.config.name || "").trim();
        if (!name) {
            try {
                const sy = typeof window !== "undefined" ? window.siyuan : null;
                name = (sy && sy.user && sy.user.name) || "";
            } catch (e) { /* ignore */ }
        }
        return name ? `${word}，${name}` : word;
    }

    quoteText() {
        const cfg = this.plugin.config;
        const custom = String(cfg.quoteText || "").trim();
        if (cfg.quoteMode === "fixed") return custom || QUOTES[0];
        const pool = QUOTES.concat(custom ? [custom] : []);
        const dayNum = Math.floor(todayStart() / 86400000);
        return pool[((dayNum % pool.length) + pool.length) % pool.length];
    }

    nowText() {
        const d = new Date();
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} 周${WEEKDAY_CN[d.getDay()]} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    }

    dateCN() {
        const d = new Date();
        return `${d.getMonth() + 1}月${d.getDate()}日 星期${WEEKDAY_CN[d.getDay()]}`;
    }

    isPinned(id) {
        return this.plugin.quick.items.some((it) => it.id === id);
    }

    /* ---------------- 渲染 ---------------- */

    render() {
        if (this.detached) return;
        clearInterval(this._galleryTimer);
        this._galleryTimer = null;
        this.closeDD();
        const oldRoot = this.el.querySelector(".swh-root");
        const oldBody = this.el.querySelector(".swh-body");
        const oldRail = this.el.querySelector(".swh-railcard");
        const keepRoot = oldRoot ? [oldRoot.scrollTop, oldRoot.scrollLeft] : null;
        const keepBody = oldBody ? [oldBody.scrollTop, oldBody.scrollLeft] : null;
        const keepRail = oldRail ? [oldRail.scrollTop, oldRail.scrollLeft] : null;
        this.el.innerHTML = this.shellHTML();
        // 先完成双列瀑布流高度计算，再恢复滚动位置，避免高度变化导致页面上跳
        this.syncCardsMasonry();
        const newRoot = this.el.querySelector(".swh-root");
        if (newRoot && keepRoot) { newRoot.scrollTop = keepRoot[0]; newRoot.scrollLeft = keepRoot[1]; }
        const newBody = this.el.querySelector(".swh-body");
        if (newBody && keepBody) { newBody.scrollTop = keepBody[0]; newBody.scrollLeft = keepBody[1]; }
        const newRail = this.el.querySelector(".swh-railcard");
        if (newRail && keepRail) { newRail.scrollTop = keepRail[0]; newRail.scrollLeft = keepRail[1]; }
        const qseg = this.el.querySelector('[data-card="quick"] .swh-qseg');
        const qon = qseg && qseg.querySelector("button.is-on");
        if (qon) {
            const qr = qseg.getBoundingClientRect();
            const br = qon.getBoundingClientRect();
            if (br.left < qr.left - 1 || br.right > qr.right + 1) qseg.scrollLeft += (br.left - qr.left) - (qr.width - br.width) / 2;
        }
        this.syncSearchPop();
        this.startGallerySpot();
        this.scheduleScrollMark();
    }

    /* 主栏双列瀑布流：让矮卡片下方的空白能自动由后续卡片填上（保留 wide 整行卡片与拖拽顺序） */
    syncCardsMasonry() {
        if (this._masonryRO) { this._masonryRO.disconnect(); this._masonryRO = null; }
        const grid = this.el && this.el.querySelector(".swh-cards");
        if (!grid) return;
        this.layoutCardsMasonry();
        if (typeof ResizeObserver === "function") {
            const schedule = () => {
                if (this._masonryRaf || this.detached) return;
                this._masonryRaf = requestAnimationFrame(() => {
                    this._masonryRaf = 0;
                    if (!this.detached) this.layoutCardsMasonry();
                });
            };
            const ro = new ResizeObserver(schedule);
            ro.observe(grid);
            grid.querySelectorAll(":scope > .swh-card").forEach((c) => ro.observe(c));
            this._masonryRO = ro;
        }
    }

    layoutCardsMasonry() {
        if (this.detached || !this.el) return;
        const grid = this.el.querySelector(".swh-cards");
        if (!grid) return;
        const cs = getComputedStyle(grid);
        const cols = (cs.gridTemplateColumns || "").split(" ").filter(Boolean).length;
        const cards = Array.from(grid.querySelectorAll(":scope > .swh-card"));
        if (cols < 2) {
            grid.classList.remove("is-masonry");
            cards.forEach((c) => {
                c.style.gridColumn = "";
                c.style.gridRow = "";
                c.style.gridRowEnd = "";
                delete c.dataset.col;
            });
            return;
        }
        grid.classList.add("is-masonry");
        const rowH = 4;
        const vGap = 22;
        const cardCols = (this.plugin.config && this.plugin.config.cardCols) || {};
        let row1 = 1;
        let row2 = 1;
        cards.forEach((c) => {
            const key = c.dataset.card || "";
            const isWide = c.classList.contains("swh-card--wide");
            const h = c.getBoundingClientRect().height;
            const span = h > 0 ? Math.ceil((h + vGap) / rowH) : 1;
            if (isWide) {
                const start = Math.max(row1, row2);
                c.style.gridColumn = "1 / -1";
                c.style.gridRow = `${start} / span ${span}`;
                c.dataset.col = "0";
                row1 = start + span;
                row2 = start + span;
            } else {
                const pref = (cardCols[key] === 1 || cardCols[key] === 2) ? cardCols[key] : 0;
                const col = pref || (row1 <= row2 ? 1 : 2);
                const start = col === 1 ? row1 : row2;
                c.style.gridColumn = String(col);
                c.style.gridRow = `${start} / span ${span}`;
                c.dataset.col = String(col);
                if (col === 1) row1 = start + span;
                else row2 = start + span;
            }
        });
    }


    /* ---------------- 滚动提示：间隙内的圆点进度（3 段，滑动时不透明、静止时淡化） ---------------- */
    scheduleScrollMark() {
        if (this._smRaf || this.detached) return;
        this._smRaf = requestAnimationFrame(() => {
            this._smRaf = 0;
            if (!this.detached) this.paintScrollMarks();
        });
    }

    paintScrollMarks() {
        if (this.detached || !this.el) return;
        /* 清理旧版指示条/渐隐残留 */
        document.querySelectorAll(".swh-sthumb").forEach((b) => b.remove());
        const sel = ".swh-body,.swh-railcard,.swh-root,.swh-rail,.swh-searchpop,.swh-picklist,.swh-daylist";
        this.el.querySelectorAll(sel).forEach((c) => { c.style.maskImage = ""; c.style.webkitMaskImage = ""; });
        if (!this._smMarks) this._smMarks = new Map();
        /* 思源原生弹窗/菜单打开、或主页页签不可见时，隐藏圆点，避免浮在弹窗之上 */
        const visible = (n) => {
            if (!n || !n.getClientRects().length) return false;
            const cs = getComputedStyle(n);
            return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity || "1") > 0;
        };
        const covered = !this.isFrontVisible() || !!Array.from(document.querySelectorAll("#dialogContainer > .dialog--open, .b3-dialog, .b3-dialog--open, .b3-dialog__scrim, .b3-menu, .protyle-hint")).find(visible);
        if (covered) {
            this._smMarks.forEach((rec) => { rec.bar.style.opacity = "0"; });
            return;
        }
        const live = new Set();
        const vw = window.innerWidth;
        const inDock = this.viewScope === "dock";
        const accent = (getComputedStyle(this.el).getPropertyValue("--swh-accent") || "").trim() || "#4b55c8";
        const SEG = 3;
        const armed = Date.now() < (this._smActive || 0);
        const scrollers = [".swh-body", ".swh-railcard"];
        scrollers.forEach((sc) => {
            const c = this.el.querySelector(sc);
            if (!c) return;
            const over = c.scrollHeight - c.clientHeight;
            const r = c.getBoundingClientRect();
            const rec0 = this._smMarks.get(c);
            if (over < 8 || r.width < 40 || r.height < 120 || r.bottom < 8 || r.top > window.innerHeight - 8) {
                if (rec0) rec0.bar.style.opacity = "0";
                return;
            }
            let rec = rec0;
            if (!rec) {
                const wrap = document.createElement("div");
                wrap.className = "swh-sdots";
                for (let k = 0; k < SEG; k++) {
                    const slot = document.createElement("span");
                    slot.className = "swh-sdot";
                    slot.innerHTML = "<i></i>";
                    wrap.appendChild(slot);
                }
                document.body.appendChild(wrap);
                rec = { bar: wrap };
                this._smMarks.set(c, rec);
            }
            live.add(c);
            const p = Math.min(1, Math.max(0, c.scrollTop / Math.max(1, over)));
            const idx = Math.min(SEG - 1, Math.floor(p * SEG));
            rec.bar.querySelectorAll(".swh-sdot").forEach((slot, k) => {
                const on = k === idx;
                slot.classList.toggle("is-on", on);
                slot.firstChild.style.background = on ? accent : `color-mix(in srgb, ${accent} 24%, transparent)`;
            });
            const hgt = 48;
            /* 主区/右栏圆点放进右侧留白间隙；不压内容 */
            let left;
            if (c.classList.contains("swh-body")) left = inDock ? r.right + 10 : r.right + 8 - 2.5;
            else left = r.right + 5;
            const s = rec.bar.style;
            s.display = "flex";
            s.left = `${Math.round(Math.max(2, Math.min(vw - 8, left)))}px`;
            s.top = `${Math.round(r.top + (r.height - hgt) / 2)}px`;
            s.opacity = armed ? "1" : "0.32";
        });
        this._smMarks.forEach((rec, c) => {
            if (!live.has(c)) {
                if (!c.isConnected) { rec.bar.remove(); this._smMarks.delete(c); }
                else rec.bar.style.opacity = "0";
            }
        });
    }

    shellHTML() {
        if ((this.page === "subscriptions" || this.page === "assets" || this.page === "movies") && this.plugin.cardLocked(this.page)) {
            this.page = "home";
        }
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        const isDock = this.viewScope === "dock";
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const railOn = !isDock && this.page !== "settings" && RAIL_KEYS.some((k) => !cardState.has(k) && !this.plugin.cardLocked(k) && !(k === "project" && projectOff));
        return `
<div class="swh-root" data-view="${isDock ? "dock" : "main"}" data-amb="${esc(cfg.ambience || "theme")}" data-page="${esc(this.page)}">
    <div class="swh-dash${railOn ? "" : " is-norail"}">
        <div class="swh-center">
            <div class="swh-hero">
                ${this.topbarHTML()}
                <div class="swh-greet swh-greet--cat">
                    ${this.panelHeadHTML()}
                    ${!isDock && cfg.showGreeting && this.page === "home" ? `<div class="swh-greet__whose">
                        <div class="swh-greet__title swh-greet__hello">${esc(this.greetingText())}</div>
                        <div class="swh-greet__sub swh-greet__quote">${esc(this.quoteText())}</div>
                    </div>` : ""}
                    ${this.pageActionsHTML()}
                    ${isDock ? "" : this.petHTML()}
                </div>
            </div>
            <section class="swh-panel">
                <div class="swh-body">${this.bodyHTML()}</div>
            </section>
        </div>
        ${railOn ? this.railHTML() : ""}
    </div>
    ${isDock ? `<div class="swh-docknavfloat">${this.segHTML()}</div>` : ""}
</div>`;
    }

    petHTML() {
        const k = this.plugin.config.pet || "cat";
        if (k === "none") return "";
        if (k === "weather") return weatherPetHTML(this.data.weather || this.plugin.weather);
        return PET_DOODLES[k] || PET_DOODLES.cat;
    }

    topbarHTML() {
        const q = this.ui.search.q || "";
        if (this.viewScope === "dock") {
            const now = new Date();
            const wk = "日一二三四五六"[now.getDay()];
            const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日 周${wk}`;
            return `
<div class="swh-topbar swh-topbar--dock">
    <div class="swh-docktop">
        <div class="swh-dockbrand">
            <span class="swh-topmark" title="个人主页"><i class="swh-topmark__halo" aria-hidden="true"></i><img class="swh-topmark__img" src="/plugins/swc-homepage/brand-glyph.png" alt=""></span>
            <div class="swh-dockbrand__txt"><b>个人主页</b><span>${esc(dateLabel)}</span></div>
        </div>
        ${this.petHTML()}
    </div>
</div>`;
        }
        return `
<div class="swh-topbar">
    <span class="swh-topmark" title="个人主页"><i class="swh-topmark__halo" aria-hidden="true"></i><img class="swh-topmark__img" src="/plugins/swc-homepage/brand-glyph.png" alt=""></span>
    ${this.segHTML()}
    <div class="swh-search">
        ${ICON.search}
        <input type="text" data-filter="q" value="${esc(q)}" placeholder="搜索文档标题和内容…" autocomplete="off" spellcheck="false" title="搜索文档标题与内容（${esc(kbdText())}）· 快速捕获 ${esc(isMac() ? "⌘⇧N" : "Ctrl Shift N")} · 切换页面 ${esc((isMac() ? "⌘1–" : "Ctrl 1–") + this.navItems().length)}">
        <kbd class="swh-search__kbd">${esc(kbdText())}</kbd>
    </div>
    <div class="swh-tbgroup" role="group" aria-label="顶栏操作">
        <button type="button" class="swh-ibtn" data-act="layout-open" title="页面布局" aria-label="页面布局">${ICON.layout}</button>
        <button type="button" class="swh-ibtn" data-act="appearance" title="外观：夜间模式与皮肤" aria-label="外观">${ICON.palette}</button>
    </div>
</div>`;
    }

    navItems() {
        const cfg = this.plugin.config;
        const order = normalizeOrder(cfg.navOrder, NAV_MID_KEYS);
        const hidden = cfg.hiddenNav || [];
        const items = [{ key: "home", label: NAV_META.home.label }];
        order.forEach((k) => {
            if (!hidden.includes(k) && !((k === "subscriptions" || k === "assets" || k === "movies") && this.plugin.cardLocked(k))) items.push({ key: k, label: NAV_META[k].label });
        });
        items.push({ key: "settings", label: NAV_META.settings.label });
        return items;
    }

    segHTML() {
        const item = (key, label) => `<button type="button" class="${this.page === key ? "is-on" : ""}" data-act="page" data-page="${key}" aria-pressed="${this.page === key ? "true" : "false"}">${label}</button>`;
        return `<div class="swh-seg swh-navseg" role="group" aria-label="页面切换">${this.navItems().map((it) => item(it.key, it.label)).join("")}</div>`;
    }

    panelHeadHTML() {
        const cfg = this.plugin.config;
        const stats = this.data.stats;
        let title = "今日总览";
        let sub = "";
        if (this.page === "quick") {
            title = "常用文档";
            const gN = this.plugin.quick.groups.length;
            sub = `${this.plugin.quick.items.length} 篇文档${gN ? ` · ${gN} 个自定义分组` : ""} · 拖动条目可排序，或拖到别的分组`;
        } else if (this.page === "notes") {
            title = "随手记";
            const append = cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id;
            sub = `共 ${this.plugin.notes.items.length} 条 · ${append ? `同时追加到「${esc(cfg.noteDoc.title)}」` : "保存在本地，随思源同步"}`;
        } else if (this.page === "todos") {
            title = "今日待办";
            sub = this.todoPageSubText();
        } else if (this.page === "bookmarks") {
            title = "网页书签";
            sub = this.bookmarksSubText();
        } else if (this.page === "subscriptions") {
            title = "订阅管理";
            sub = this.subsSubText();
        } else if (this.page === "assets") {
            title = "我的装备";
            sub = this.assetsSubText();
        } else if (this.page === "movies") {
            title = "影视库";
            sub = this.moviesSubText();
        } else if (this.page === "settings") {
            title = "设置";
            sub = this.viewScope === "dock" ? "外观、天气与卡片偏好，改完自动保存" : "外观、卡片与记录偏好，改完自动保存";
        } else {
            sub = `${esc(this.dateCN())} · 笔记 <b>${this.loaded ? fmtNum(stats.notes) : "—"}</b> 篇 · 今日写作 <b>${this.loaded ? fmtNum(stats.words) : "—"}</b> 字`;
        }
        return `
<div class="swh-panel__head">
    <span class="swh-panel__title">${title}</span>
    <span class="swh-panel__sub">${sub}</span>
</div>`;
    }

    bodyHTML() {
        if (this.page === "quick") return this.quickPageHTML();
        if (this.page === "notes") return this.notesPageHTML();
        if (this.page === "todos") return this.todosPageHTML();
        if (this.page === "bookmarks") return this.bookmarksPageHTML();
        if (this.page === "subscriptions") {
            if (this.plugin.cardLocked("subscriptions")) { this.page = "home"; return this.homeHTML(); }
            return this.subsPageHTML();
        }
        if (this.page === "assets") {
            if (this.plugin.cardLocked("assets")) { this.page = "home"; return this.homeHTML(); }
            return this.assetsPageHTML();
        }
        if (this.page === "movies") {
            if (this.plugin.cardLocked("movies")) { this.page = "home"; return this.homeHTML(); }
            return this.moviesPageHTML();
        }
        if (this.page === "settings") return this.settingsHTML();
        return this.homeHTML();
    }

    /* ---------------- 总览 ---------------- */

    gripHTML(key) {
        return `<span class="swh-cardgrip" draggable="true" data-drag="card" data-id="${esc(key)}" title="按住拖动调整卡片顺序" aria-label="拖动调整卡片顺序">${ICON.grip}</span>`;
    }

    homeHTML() {
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        const hidden = cardState.hidden;
        const makers = {
            quick: () => this.cardQuickHTML(),
            recent: () => this.cardRecentHTML(),
            notes: () => this.cardNotesHTML(),
            todos: () => this.cardTodosHTML(),
            spaces: () => this.cardSpacesHTML(),
            bookmarks: () => this.cardBookmarksHTML(),
            reader: () => this.cardReaderHTML(),
            gallery: () => this.cardGalleryHTML(),
            subscriptions: () => this.cardSubscriptionsHTML(),
            templates: () => this.cardTemplatesHTML(),
            assets: () => this.cardAssetsHTML(),
            habits: () => this.cardHabitsHTML(),
            movies: () => this.cardMoviesHTML()
        };
        const order = cardState.cardOrder;
        const wide = cfg.wideCards || [];
        const galleryOff = !!(this.data.gallery && this.data.gallery.pluginOn === false);
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const readerOff = !!(this.data.reader && this.data.reader.pluginOn === false);
        const cards = order.filter((k) => makers[k] && !hidden.includes(k) && !this.plugin.cardLocked(k) && !(k === "gallery" && galleryOff) && !(k === "reader" && readerOff)).map((k) => {
            const html = makers[k]();
            return wide.includes(k) ? html.replace('class="swh-card"', 'class="swh-card swh-card--wide"') : html;
        });
        if (this.viewScope === "dock") {
            /* 思源侧栏不显示右侧栏，把原右栏卡片并入单列信息流 */
            const railMakers = {
                weather: () => this.weatherHTML(),
                calendar: () => this.calendarHTML(),
                usage: () => this.usageHTML(),
                heatmap: () => this.heatmapHTML(),
                countdowns: () => this.countdownsHTML(),
                project: () => this.nodesHTML(),
                focus: () => this.focusHTML()
            };
            cardState.railOrder.forEach((k) => {
                if (!railMakers[k] || hidden.includes(k) || this.plugin.cardLocked(k) || (k === "project" && projectOff)) return;
                cards.push(railMakers[k]());
            });
        }
        if (!cards.length) {
            return `<div class="swh-empty">
                <div class="swh-empty__ico">${ICON.home}</div>
                <div class="swh-empty__title">卡片都藏起来了</div>
                <div class="swh-empty__desc">去「设置 → 卡片 → ${this.viewScope === "dock" ? "思源侧栏" : "主页"}」把想看的卡片打开</div>
                <button type="button" class="swh-btn swh-btn--primary" data-act="page" data-page="settings">去设置</button>
            </div>`;
        }
        return `<div class="swh-cards">${cards.join("")}</div>`;
    }

    cardQuickHTML() {
        const q = this.plugin.quick;
        const items = q.items;
        this._quickGroups = [];
        this._quickGroupActive = "";
        const groups = [{ id: "default", name: "未分类" }].concat(q.groups);
        let inner = "";
        if (!items.length) {
            inner = `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>还没有固定的文档</b><span>把常用文档固定到这里，点开主页就能直达</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="quick-add">${ICON.plus}<span>添加文档</span></button>
            </div>`;
        } else {
            const filled = groups.map((g) => ({ g, list: items.filter((it) => it.group === g.id) })).filter((x) => x.list.length);
            const prefer = this.plugin.config.quickGroupActive;
            const activeId = filled.some((x) => x.g.id === prefer) ? prefer : (filled[0] ? filled[0].g.id : "default");
            const shown = filled.filter((x) => x.g.id === activeId);
            inner = shown.map(({ g, list }) => {
                const named = g.id !== "default" && filled.length <= 1;
                return `<div class="swh-qgroup">
                    ${named ? `<div class="swh-qgroup__name"><span>${esc(g.name)}</span><i>${list.length}</i></div>` : ""}
                    <div class="swh-qgroup__items">
                        ${list.map((it) => {
                            const last = Number((this.plugin.seen || {})[it.id]) || 0;
                            const days = last ? Math.floor((Date.now() - last) / 86400000) : -1;
                            const stale = days >= 14 || days < 0;
                            const meta = days >= 0 ? `${days} 天未打开` : "还没点开过";
                            return `<div class="swh-qitem${stale ? " is-stale" : ""}" role="link" tabindex="0" data-act="open" data-id="${esc(it.id)}" title="${esc(it.path || it.title)}${last ? ` · 上次打开 ${fmtNoteTime(last)}` : ""}">
                            <span class="swh-qitem__ico">${ICON.doc}</span>
                            <span class="swh-qitem__title">${esc(it.title)}</span>
                            ${stale ? `<span class="swh-qitem__meta" title="很久没打开了，右键可取消固定">${meta}</span>` : ""}
                            <button type="button" class="swh-qitem__x" data-act="unpin" data-id="${esc(it.id)}" title="取消固定" aria-label="取消固定">${ICON.close}</button>
                        </div>`;
                        }).join("")}
                    </div>
                </div>`;
            }).join("");
            this._quickGroups = filled.map((x) => x.g);
            this._quickGroupActive = activeId;
        }
        return `
<section class="swh-card" data-card="quick">
    <div class="swh-card__head">
        ${this.gripHTML("quick")}
        <span class="swh-card__ico swh-card__ico--tip" data-tip="支持从左侧文档树直接拖入固定" aria-label="支持从左侧文档树直接拖入固定">${ICON.pin}</span>
        <div class="swh-card__titles"><span class="swh-card__title">常用文档</span><span class="swh-card__sub">${items.length ? `${items.length} 篇文档${q.groups.length ? ` · ${q.groups.length} 个分组` : ""}` : "把常用文档固定在这里"}</span></div>
        <div class="swh-card__ops">${(this._quickGroups || []).length > 1 ? `<div class="swh-qseg" role="tablist" aria-label="切换常用文档分组">${this._quickGroups.map((g) => `<button type="button" class="${g.id === this._quickGroupActive ? "is-on" : ""}" role="tab" aria-selected="${g.id === this._quickGroupActive ? "true" : "false"}" data-act="quick-group-tab" data-group="${esc(g.id)}" title="${esc(g.name)}">${esc(g.name)}</button>`).join("")}</div>` : ""}<button type="button" class="swh-btn swh-btn--mini" data-act="quick-add">${ICON.plus}<span>添加</span></button></div>
    </div>
    <div class="swh-quick">${inner}</div>
</section>`;
    }

    cardGalleryHTML() {
        const cfg = this.plugin.config;
        const style = GALLERY_STYLE_KEYS.includes(cfg.galleryStyle) ? cfg.galleryStyle : "collage";
        const styleMeta = GALLERY_STYLES.find((x) => x.key === style) || GALLERY_STYLES[0];
        const g = this.data.gallery || galleryEmpty();
        const albumNames = g.albumNames || [];
        const picked = cfg.galleryAlbum && albumNames.includes(cfg.galleryAlbum) ? cfg.galleryAlbum : "";
        const albumLabel = picked || "全部相册";
        const photos = picked ? (g.photos || []).filter((p) => p.album === picked) : (g.photos || []);
        const favN = photos.filter((p) => p.fav).length;
        const sub = !this.loaded
            ? "正在载入…"
            : picked
                ? (photos.length ? `${photos.length} 张照片${favN ? ` · ${favN} 张收藏` : ""}` : "这个相册里还没有照片")
                : photos.length
                    ? `${g.total} 张照片 · ${g.albums} 个相册${g.favs ? ` · ${g.favs} 张收藏` : ""}`
                    : "还没有照片";
        const ph = (p, extra = "", no = 0) => `<button type="button" class="swh-gph${extra ? ` ${extra}` : ""}" data-act="gallery-open" data-key="${esc(p.key)}" title="${esc(p.album)} · ${esc(p.name)}" aria-label="查看照片 ${esc(p.name)}">
                    <img src="${esc(p.url)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
                    ${no ? `<span class="swh-gph__no">${String(no).padStart(2, "0")}</span>` : ""}
                    ${p.fav ? `<span class="swh-gph__fav" title="已收藏">${ICON.heartFill}</span>` : ""}
                    <span class="swh-gph__album">${esc(p.album)}</span>
                </button>`;
        let inner;
        if (!this.loaded) {
            inner = `<div class="swh-skel">正在载入光影图库…</div>`;
        } else if (!photos.length) {
            inner = picked
                ? `<div class="swh-emptybox">
                    <div class="swh-emptybox__tx"><b>「${esc(picked)}」里还没有照片</b><span>换个相册看看，或到光影图库上传照片</span></div>
                    <button type="button" class="swh-btn swh-btn--mini" data-act="gallery-go">${ICON.gallery}<span>打开图库</span></button>
                </div>`
                : `<div class="swh-emptybox">
                    <div class="swh-emptybox__tx"><b>光影图库里还没有照片</b><span>在光影图库上传照片后，最近的照片会自动出现在这里</span></div>
                    <button type="button" class="swh-btn swh-btn--mini" data-act="gallery-go">${ICON.gallery}<span>打开图库</span></button>
                </div>`;
        } else if (style === "grid") {
            const wide = (cfg.wideCards || []).includes("gallery");
            const shown = photos.slice(0, wide ? 12 : 9);
            inner = `<div class="swh-gwall swh-gwall--grid">${shown.map((p) => ph(p)).join("")}</div>`;
        } else if (style === "cover") {
            const shown = photos.slice(0, 5);
            const rest = shown.slice(1);
            inner = `<div class="swh-gwall swh-gwall--cover">
                ${ph(shown[0], "swh-gph--hero")}
                ${rest.length ? `<div class="swh-gcover__row">${rest.map((p) => ph(p, "swh-gph--thumb")).join("")}</div>` : ""}
            </div>`;
        } else if (style === "strip") {
            const shown = photos.slice(0, 16);
            inner = `<div class="swh-gwall swh-gwall--strip">${shown.map((p, i) => ph(p, "swh-gph--film", i + 1)).join("")}</div>`;
        } else if (style === "spotlight") {
            if (this._gallerySpotAlbum !== picked) {
                this._gallerySpotAlbum = picked;
                this._gallerySpotIdx = 0;
            }
            const curIdx = (this._gallerySpotIdx >= 0 && this._gallerySpotIdx < photos.length) ? this._gallerySpotIdx : 0;
            this._gallerySpotIdx = curIdx;
            const first = photos[curIdx];
            const many = photos.length > 10;
            const spot = `<button type="button" class="swh-gph swh-gph--spot" data-act="gallery-open" data-key="${esc(first.key)}" title="${esc(first.album)} · ${esc(first.name)}" aria-label="查看照片 ${esc(first.name)}">
                    <img class="swh-gspot__img is-on" src="${esc(first.url)}" alt="${esc(first.name)}" decoding="async">
                    <img class="swh-gspot__img" alt="" aria-hidden="true" decoding="async">
                    ${first.fav ? `<span class="swh-gph__fav" title="已收藏">${ICON.heartFill}</span>` : ""}
                    <span class="swh-gph__album">${esc(first.album)}</span>
                </button>`;
            inner = `<div class="swh-gspot">
                ${spot}
                <button type="button" class="swh-gspot__nav swh-gspot__nav--prev" data-act="gallery-spot" data-dir="-1" title="上一张" aria-label="上一张">${ICON.chevL}</button>
                <button type="button" class="swh-gspot__nav swh-gspot__nav--next" data-act="gallery-spot" data-dir="1" title="下一张" aria-label="下一张">${ICON.chevR}</button>
                <span class="swh-gspot__count">${curIdx + 1} / ${photos.length}</span>
                ${many ? "" : `<div class="swh-gspot__dots">${photos.map((p, i) => `<button type="button" class="swh-gspot__dot${i === curIdx ? " is-on" : ""}" data-act="gallery-spot" data-idx="${i}" title="第 ${i + 1} 张" aria-label="第 ${i + 1} 张"></button>`).join("")}</div>`}
            </div>`;
        } else {
            const shown = photos.slice(0, 5);
            const main = shown.length >= 3;
            const cls = shown.length === 1 ? " swh-gwall--one" : (shown.length === 2 ? " swh-gwall--two" : "");
            inner = `<div class="swh-gwall${cls}">${shown.map((p, i) => ph(p, main && i === 0 ? "swh-gph--main" : "")).join("")}</div>`;
        }
        return `
<section class="swh-card" data-card="gallery" data-gstyle="${style}">
    <div class="swh-card__head">
        ${this.gripHTML("gallery")}
        <span class="swh-card__ico">${ICON.gallery}</span>
        <div class="swh-card__titles"><div class="swh-card__title swh-galtitle"><span>光影图库</span><span class="swh-gstyle-tag" title="${esc(styleMeta.desc)}">${styleMeta.label}</span>${this.ddHTML("galleryAlbum", albumLabel)}</div><span class="swh-card__sub">${esc(sub)}</span></div>
        <div class="swh-card__ops">
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="gallery-style-next" title="切换图片风格（当前：${esc(styleMeta.label)}，右键卡片可选全部 ${GALLERY_STYLES.length} 种）" aria-label="切换图片风格">${ICON.layout}</button>
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="gallery-refresh" title="刷新图库" aria-label="刷新图库">${ICON.refresh}</button>
            <button type="button" class="swh-btn swh-btn--mini" data-act="gallery-go">${ICON.gallery}<span>打开</span></button>
        </div>
    </div>
    ${inner}
</section>`;
    }

    cardRecentHTML() {
        const cfg = this.plugin.config;
        const list = this.data.recent.slice(0, cfg.recentCount);
        let inner;
        if (!this.loaded) inner = `<div class="swh-skel">正在载入最近文档…</div>`;
        else if (!list.length) inner = `<div class="swh-emptybox swh-emptybox--plain"><div class="swh-emptybox__tx"><b>还没有最近打开的文档</b><span>打开几篇文档后，这里会按最近查看顺序列出来</span></div></div>`;
        else inner = list.map((d) => {
            this._docs.set(d.id, { id: d.id, title: d.title, path: d.path });
            const pinned = this.isPinned(d.id);
            return `<div class="swh-docrow" role="link" tabindex="0" data-act="open" data-id="${esc(d.id)}" title="${esc(d.path || d.title)}">
                <span class="swh-docrow__ico">${ICON.doc}</span>
                <div class="swh-docrow__tx"><div class="swh-docrow__t">${esc(d.title)}</div><div class="swh-docrow__p">${esc(d.path || "")}</div></div>
                <button type="button" class="swh-docrow__pin${pinned ? " is-on" : ""}" data-act="pin" data-id="${esc(d.id)}" title="${pinned ? "取消固定" : "固定到常用文档"}" aria-label="固定到常用文档">${ICON.pin}</button>
            </div>`;
        }).join("");
        return `
<section class="swh-card" data-card="recent">
    <div class="swh-card__head">
        ${this.gripHTML("recent")}
        <span class="swh-card__ico">${ICON.clock}</span>
        <div class="swh-card__titles"><span class="swh-card__title">最近文档</span><span class="swh-card__sub">最近打开过的文档</span></div>
        <div class="swh-card__ops"><button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="refresh" title="刷新" aria-label="刷新">${ICON.refresh}</button></div>
    </div>
    <div class="swh-doclist">${inner}</div>
</section>`;
    }

    notesListHTML(limit) {
        const list = this.notesSorted().slice(0, limit);
        if (!list.length) return `<div class="swh-emptybox swh-emptybox--plain"><div class="swh-emptybox__tx"><b>还没有随记</b><span>写一句想法，⌘/Ctrl + Enter 就能记下来</span></div></div>`;
        return list.map((n) => `
<div class="swh-note${n.pinned ? " is-pinned" : ""}" data-id="${esc(n.id)}">
    <div class="swh-note__text">${esc(n.text)}</div>
    <div class="swh-note__meta"><span class="swh-note__when">${n.pinned ? `<span class="swh-note__pinmark">${ICON.pin}<span>置顶</span></span>` : ""}${esc(fmtNoteTime(n.ts))}</span><button type="button" class="swh-note__del" data-act="note-del" data-id="${esc(n.id)}" title="删除这条随记" aria-label="删除">${ICON.close}</button></div>
</div>`).join("");
    }

    notesSorted() {
        const items = ((this.plugin.notes && this.plugin.notes.items) || []).slice();
        return items.sort((a, b) => (Number(!!b.pinned) - Number(!!a.pinned)) || ((Number(b.ts) || 0) - (Number(a.ts) || 0)));
    }

    noteUI() {
        const ui = this.ui.note || (this.ui.note = {});
        if (["all", "pinned"].indexOf(ui.filter) === -1) ui.filter = "all";
        if (typeof ui.q !== "string") ui.q = "";
        return ui;
    }

    notePageModel() {
        const ui = this.noteUI();
        const all = this.notesSorted();
        const q = String(ui.q || "").trim().toLowerCase();
        const pinnedN = all.filter((n) => n.pinned).length;
        let list = all;
        if (ui.filter === "pinned") list = list.filter((n) => n.pinned);
        if (q) list = list.filter((n) => String(n.text || "").toLowerCase().includes(q));
        return { ui, filter: ui.filter, q: ui.q, counts: { all: all.length, pinned: pinnedN }, list, total: all.length };
    }

    notePageRowHTML(n) {
        if (this.noteEditId === n.id) {
            const val = this.noteEditText != null ? this.noteEditText : n.text;
            const mod = isMac() ? "⌘" : "Ctrl";
            return `<div class="swh-note swh-note--editing" data-id="${esc(n.id)}">
    <textarea class="swh-note__edit" data-note-edit rows="3" maxlength="2000" placeholder="写点什么…" aria-label="编辑随记">${esc(val)}</textarea>
    <div class="swh-note__meta">
        <span class="swh-note__edithint" title="Enter 保存，Shift + Enter 换行">回车保存 · Esc 取消</span>
        <span class="swh-note__editops">
            <button type="button" class="swh-note__op swh-note__op--primary" data-act="note-edit-save">保存</button>
            <button type="button" class="swh-note__op" data-act="note-edit-cancel">取消</button>
        </span>
    </div>
</div>`;
        }
        const pinLabel = n.pinned ? "取消置顶" : "置顶这条随记";
        return `<div class="swh-note${n.pinned ? " is-pinned" : ""}" data-id="${esc(n.id)}">
    <div class="swh-note__text">${esc(n.text)}</div>
    <div class="swh-note__meta">
        <span class="swh-note__when">${n.pinned ? `<span class="swh-note__pinmark">${ICON.pin}<span>置顶</span></span>` : ""}${esc(fmtNoteTime(n.ts))}</span>
        <span class="swh-note__ops">
            <button type="button" class="swh-note__op swh-note__op--pin${n.pinned ? " is-on" : ""}" data-act="note-pin" data-id="${esc(n.id)}" title="${pinLabel}" aria-label="${pinLabel}" aria-pressed="${n.pinned ? "true" : "false"}">${ICON.pin}</button>
            <button type="button" class="swh-note__op" data-act="note-edit" data-id="${esc(n.id)}" title="编辑这条随记" aria-label="编辑">${ICON.edit}</button>
            <button type="button" class="swh-note__op" data-act="note-copy" data-id="${esc(n.id)}" title="复制内容" aria-label="复制">${ICON.copy}</button>
            <button type="button" class="swh-note__op" data-act="note-todo" data-id="${esc(n.id)}" title="加到今日待办" aria-label="加到今日待办">${ICON.plus}</button>
            <button type="button" class="swh-note__del" data-act="note-del" data-id="${esc(n.id)}" title="删除这条随记" aria-label="删除">${ICON.close}</button>
        </span>
    </div>
</div>`;
    }

    notePageListInnerHTML(m) {
        if (!m.total) return `<div class="swh-bmempty swh-bmempty--sm"><span class="swh-bmempty__ico">${ICON.note}</span><b>还没有随记</b><span>在上方写下此刻的想法，按回车就能记下来</span></div>`;
        if (!m.list.length) {
            if (m.q) return `<div class="swh-bmempty swh-bmempty--sm"><span class="swh-bmempty__ico">${ICON.search}</span><b>没有匹配的随记</b><span>换个关键词，或切回「全部」</span></div>`;
            return `<div class="swh-bmempty swh-bmempty--sm"><span class="swh-bmempty__ico">${ICON.pin}</span><b>还没有置顶随记</b><span>点随记右下角的图钉，把常用的想法固定在最上面</span></div>`;
        }
        return m.list.map((n) => this.notePageRowHTML(n)).join("");
    }

    refreshNotesPage(keepEdit) {
        if (this.page !== "notes" || !this.el) return;
        if (!keepEdit) { this.noteEditId = ""; this.noteEditText = ""; }
        const m = this.notePageModel();
        const wrap = this.el.querySelector(".swh-noteswrap");
        if (!wrap) return;
        const listEl = wrap.querySelector(".swh-notepagelist");
        if (listEl) listEl.innerHTML = this.notePageListInnerHTML(m);
        wrap.querySelectorAll('[data-act="note-filter"]').forEach((b) => {
            const on = b.dataset.f === m.filter;
            b.classList.toggle("is-on", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
            const em = b.querySelector("em");
            if (em) em.textContent = String(m.counts[b.dataset.f] || 0);
        });
    }

    cardNotesHTML() {
        const cfg = this.plugin.config;
        const total = this.plugin.notes.items.length;
        const append = cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id;
        return `
<section class="swh-card" data-card="notes">
    <div class="swh-card__head">
        ${this.gripHTML("notes")}
        <span class="swh-card__ico">${ICON.note}</span>
        <div class="swh-card__titles"><span class="swh-card__title">随手记</span><span class="swh-card__sub">${total ? `共 ${total} 条${append ? ` · 追加到「${esc(cfg.noteDoc.title)}」` : ""}` : "随手记下此刻的想法"}</span></div>
        <div class="swh-card__ops"><button type="button" class="swh-btn swh-btn--ghost swh-btn--sm" data-act="page" data-page="notes">全部</button></div>
    </div>
    <div class="swh-notecompose">
        <textarea data-draft="note" rows="2" placeholder="记下此刻的想法…">${esc(this.draftNote || "")}</textarea>
        <div class="swh-notecompose__foot">
            <span class="swh-notecompose__hint" title="Enter 保存，Shift + Enter 换行">回车保存</span>
            <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="note-add">记录</button>
        </div>
    </div>
    <div class="swh-notelist">${this.notesListHTML(cfg.noteCount)}</div>
</section>`;
    }

    /* ---------------- 今日待办页 ---------------- */

    todoUI() {
        const ui = this.ui.todo || (this.ui.todo = {});
        if (["today", "tomorrow", "all", "done"].indexOf(ui.filter) === -1) ui.filter = "today";
        if (ui.date !== "tomorrow") ui.date = "today";
        if (typeof ui.q !== "string") ui.q = "";
        if (typeof ui.imp !== "boolean") ui.imp = false;
        return ui;
    }

    todoSortOpen(a, b) {
        return (Number(a.done) - Number(b.done))
            || (Number(!!b.important) - Number(!!a.important))
            || (a.date < b.date ? -1 : (a.date > b.date ? 1 : 0))
            || ((Number(a.ts) || 0) - (Number(b.ts) || 0));
    }

    todoPageSubText() {
        const all = (this.plugin.todos && this.plugin.todos.items) || [];
        const { list } = this.todosToday();
        const done = list.filter((t) => t.done).length;
        if (!all.length) return `${this.dateCN()} · 把今天要做的事写下来`;
        return `${this.dateCN()} · 今日 ${done}/${list.length} 已完成 · 共 ${all.length} 条待办`;
    }

    todoPageModel() {
        const today = fmtDateKey(new Date());
        const dt = new Date(); dt.setDate(dt.getDate() + 1);
        const tomorrow = fmtDateKey(dt);
        const all = (this.plugin.todos && this.plugin.todos.items) || [];
        const ui = this.todoUI();
        const filter = ui.filter;
        const dateSel = ui.date === "tomorrow" ? "tomorrow" : "today";
        const sortOpen = (a, b) => this.todoSortOpen(a, b);
        const todayList = all.filter((t) => t.date === today).sort(sortOpen);
        const tomorrowList = all.filter((t) => t.date === tomorrow).sort(sortOpen);
        const doneList = all.filter((t) => t.done).sort((a, b) => (a.date < b.date ? 1 : (a.date > b.date ? -1 : ((Number(b.ts) || 0) - (Number(a.ts) || 0)))));
        const allList = all.slice().sort(sortOpen);
        const counts = { today: todayList.length, tomorrow: tomorrowList.length, all: all.length, done: doneList.length };
        const listMap = { today: todayList, tomorrow: tomorrowList, all: allList, done: doneList };
        const baseList = listMap[filter];
        const q = String(ui.q || "").trim();
        const ql = q.toLowerCase();
        const imp = !!ui.imp;
        const list = baseList.filter((t) => (!imp || t.important) && (!ql || String(t.text || "").toLowerCase().includes(ql)));
        const impCount = baseList.filter((t) => t.important).length;
        return { today, tomorrow, all, ui, filter, dateSel, counts, baseList, list, showDate: filter === "all" || filter === "done", q, imp, impCount, todayList, tomorrowList };
    }

    todoDashHTML(m) {
        const todayList = m.todayList || [];
        const total = todayList.length;
        const done = todayList.filter((t) => t.done).length;
        const pct = total ? Math.round((done / total) * 100) : 0;
        const imp = todayList.filter((t) => !t.done && t.important).length;
        const over = todayList.filter((t) => !t.done && t.date < m.today).length;
        const tomorrowOpen = (m.tomorrowList || []).filter((t) => !t.done).length;
        let msg;
        if (!total) msg = "先写下今天最想完成的一件事。";
        else if (done >= total) msg = "今天的待办全部完成，收工休息。";
        else if (pct >= 60) msg = "已完成大半，再收个尾就完成了。";
        else if (pct >= 30) msg = "稳步推进中，继续保持节奏。";
        else msg = "先挑最重要的一件开始，别急着铺开。";
        const tip = `今日进度：已完成 ${done} / ${total} · 重要 ${imp} · 顺延 ${over} · 明天 ${tomorrowOpen}｜${msg}`;
        return `<span class="swh-tododash" title="${esc(tip)}" aria-label="${esc(tip)}">
    <span class="swh-tododash__ring" style="--p:${pct}"><b>${pct}</b></span>
</span>`;
    }

    todoPageRowHTML(t, today, tomorrow, opts) {
        const o = opts || {};
        if (o.editable && this.todoEditId === t.id) {
            return `<div class="swh-todo swh-todo--editing" data-id="${esc(t.id)}">
    <span class="swh-todo__editico" aria-hidden="true">${ICON.edit}</span>
    <input class="swh-todo__edit" type="text" data-todo-edit value="${esc(this.todoEditText != null ? this.todoEditText : t.text)}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="编辑待办内容">
    <button type="button" class="swh-todo__op swh-todo__op--primary" data-act="todo-edit-save">保存</button>
    <button type="button" class="swh-todo__op" data-act="todo-edit-cancel">取消</button>
</div>`;
        }
        const old = t.date < today && !t.done;
        const imp = !!t.important;
        let tag = "";
        if (old) tag = `<span class="swh-todo__tag" title="之前没做完，已自动顺延到今天">顺延</span>`;
        else if (o.showDate && t.date) {
            const lab = t.date === today ? "今天" : (t.date === tomorrow ? "明天" : t.date.slice(5));
            tag = `<span class="swh-todo__tag swh-todo__tag--plain">${esc(lab)}</span>`;
        }
        const op = t.done ? "" : (t.date > today
            ? `<button type="button" class="swh-todo__op" data-act="todo-today" data-id="${esc(t.id)}" title="移到今天">移到今天</button>`
            : `<button type="button" class="swh-todo__op" data-act="todo-tomorrow" data-id="${esc(t.id)}" title="移到明天">移到明天</button>`);
        return `<div class="swh-todo${t.done ? " is-done" : ""}${imp ? " is-imp" : ""}" data-id="${esc(t.id)}">
    <button type="button" class="swh-todocheck${t.done ? " is-on" : ""}" data-act="todo-toggle" data-id="${esc(t.id)}" role="checkbox" aria-checked="${t.done ? "true" : "false"}" title="${t.done ? "标记为未完成" : "标记为已完成"}">${t.done ? ICON.check : ""}</button>
    <span class="swh-todo__text">${esc(t.text)}</span>
    ${tag}
    ${op}
    <button type="button" class="swh-todo__ib swh-todo__star${imp ? " is-on" : ""}" data-act="todo-important" data-id="${esc(t.id)}" title="${imp ? "取消重要" : "标为重要"}" aria-pressed="${imp ? "true" : "false"}" aria-label="${imp ? "取消重要" : "标为重要"}">${imp ? ICON.starFill : ICON.star}</button>
    <button type="button" class="swh-todo__ib" data-act="todo-edit" data-id="${esc(t.id)}" title="编辑这条待办" aria-label="编辑">${ICON.edit}</button>
    <button type="button" class="swh-todo__ib" data-act="todo-date-open" data-id="${esc(t.id)}" title="安排日期" aria-label="安排日期">${ICON.calendar}</button>
    <button type="button" class="swh-todo__x" data-act="todo-del" data-id="${esc(t.id)}" title="删除这条待办" aria-label="删除">${ICON.close}</button>
</div>`;
    }

    todoPageListInnerHTML(m) {
        if (m.list.length) return m.list.map((t) => this.todoPageRowHTML(t, m.today, m.tomorrow, { showDate: m.showDate, editable: true })).join("");
        if (m.q || m.imp) {
            return `<div class="swh-bmempty swh-bmempty--sm"><span class="swh-bmempty__ico">${ICON.search}</span><b>没有匹配的待办</b><span>换个关键词，或取消「重要」筛选</span></div>`;
        }
        const emptyMap = {
            today: ["今天还没有待办", "在上方写下今天要做的 3–5 件事，回车保存"],
            tomorrow: ["明天还没有待办", "把日期切到「明天」，提前安排明天要做的事"],
            all: ["还没有待办", "写下要做的事，之后可以按今天 / 明天 / 已完成查看"],
            done: ["还没有已完成的待办", "勾选待办后会出现在这里"]
        };
        const em = emptyMap[m.filter] || emptyMap.today;
        return `<div class="swh-bmempty swh-bmempty--sm"><span class="swh-bmempty__ico">${ICON.check}</span><b>${em[0]}</b><span>${em[1]}</span></div>`;
    }

    refreshTodoPage() {
        if (this.page !== "todos" || !this.el) return;
        const page = this.el.querySelector(".swh-todopage");
        if (!page) return;
        this.todoEditId = "";
        this.todoEditText = "";
        const m = this.todoPageModel();
        const listEl = page.querySelector(".swh-todopagelist");
        if (listEl) listEl.innerHTML = this.todoPageListInnerHTML(m);
        const impBtn = page.querySelector('[data-act="todo-imp"]');
        if (impBtn) {
            impBtn.classList.toggle("is-on", m.imp);
            impBtn.setAttribute("aria-pressed", m.imp ? "true" : "false");
            const em = impBtn.querySelector("em");
            if (em) em.textContent = String(m.impCount);
        }
    }

    todosPageHTML() {
        const m = this.todoPageModel();
        const tabs = [["today", "今日"], ["tomorrow", "明天"], ["all", "全部"], ["done", "已完成"]];
        const tabHTML = tabs.map(([k, lab]) => `<button type="button" class="swh-todotab${m.filter === k ? " is-on" : ""}" data-act="todo-filter" data-f="${k}" aria-pressed="${m.filter === k ? "true" : "false"}">${lab}<em>${m.counts[k]}</em></button>`).join("");
        const ph = m.dateSel === "tomorrow" ? "添加一条明天的待办，回车保存…" : "添加一条今日待办，回车保存…";
        return `<div class="swh-todopage">
    <div class="swh-todoadd">
        ${this.todoDashHTML(m)}
        <input class="swh-todoadd__input" type="text" data-draft="todo-page" value="${esc(this.draftTodoPage || "")}" placeholder="${ph}" maxlength="120" autocomplete="off" spellcheck="false" aria-label="添加待办">
        <div class="swh-tododates" role="group" aria-label="安排到哪天">
            <button type="button" class="${m.dateSel === "today" ? "is-on" : ""}" data-act="todo-date" data-date="today" aria-pressed="${m.dateSel === "today" ? "true" : "false"}">今天</button>
            <button type="button" class="${m.dateSel === "tomorrow" ? "is-on" : ""}" data-act="todo-date" data-date="tomorrow" aria-pressed="${m.dateSel === "tomorrow" ? "true" : "false"}">明天</button>
        </div>
        <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="todo-page-add">${ICON.plus}<span>添加</span></button>
    </div>
    <div class="swh-todotools">
        <div class="swh-todotabs" role="group" aria-label="待办筛选">${tabHTML}</div>
        <button type="button" class="swh-todoimp${m.imp ? " is-on" : ""}" data-act="todo-imp" aria-pressed="${m.imp ? "true" : "false"}" title="只看重要待办">${ICON.star}<span>重要</span><em>${m.impCount}</em></button>
        <label class="swh-todosearch">${ICON.search}<input type="text" data-todo-q value="${esc(m.ui.q || "")}" placeholder="搜索待办…" maxlength="60" autocomplete="off" spellcheck="false" aria-label="搜索待办"></label>
    </div>
    <div class="swh-todopagelist">${this.todoPageListInnerHTML(m)}</div>
</div>`;
    }

    /* ---------------- 今日待办 ---------------- */

    todosToday() {
        const today = fmtDateKey(new Date());
        const all = (this.plugin.todos && this.plugin.todos.items) || [];
        const list = all.filter((t) => t.date === today);
        list.sort((a, b) => this.todoSortOpen(a, b));
        return { list, today };
    }

    todosTomorrow() {
        const dt = new Date();
        dt.setDate(dt.getDate() + 1);
        const tomorrow = fmtDateKey(dt);
        const all = (this.plugin.todos && this.plugin.todos.items) || [];
        const list = all.filter((t) => t.date === tomorrow && !t.done);
        list.sort((a, b) => this.todoSortOpen(a, b));
        return { list, tomorrow };
    }

    cardTodoRowHTML(t, today, tomorrow) {
        const isTomorrow = t.date === tomorrow;
        const tag = `<span class="swh-todo__tag swh-todo__tag--${isTomorrow ? "tomorrow" : "today"}">${isTomorrow ? "明日" : "今日"}</span>`;
        const op = t.done ? "" : (isTomorrow
            ? `<button type="button" class="swh-todo__op" data-act="todo-today" data-id="${esc(t.id)}" title="移到今天">移到今天</button>`
            : `<button type="button" class="swh-todo__op" data-act="todo-tomorrow" data-id="${esc(t.id)}" title="移到明天">移到明天</button>`);
        return `
<div class="swh-todo${t.done ? " is-done" : ""}" data-id="${esc(t.id)}">
    <button type="button" class="swh-todocheck${t.done ? " is-on" : ""}" data-act="todo-toggle" data-id="${esc(t.id)}" role="checkbox" aria-checked="${t.done ? "true" : "false"}" title="${t.done ? "标记为未完成" : "标记为已完成"}">${t.done ? ICON.check : ""}</button>
    <span class="swh-todo__text">${esc(t.text)}</span>
    ${tag}
    ${op}
    <button type="button" class="swh-todo__ib swh-todo__star${t.important ? " is-on" : ""}" data-act="todo-important" data-id="${esc(t.id)}" title="${t.important ? "取消重要" : "标为重要"}" aria-pressed="${t.important ? "true" : "false"}" aria-label="${t.important ? "取消重要" : "标为重要"}">${t.important ? ICON.starFill : ICON.star}</button>
    <button type="button" class="swh-todo__x" data-act="todo-del" data-id="${esc(t.id)}" title="删除这条待办" aria-label="删除">${ICON.close}</button>
</div>`;
    }

    cardTodosHTML() {
        const { list, today } = this.todosToday();
        const tm = this.todosTomorrow();
        const tomorrowList = tm.list;
        const tomorrow = tm.tomorrow;
        const done = list.filter((t) => t.done).length;
        const pct = list.length ? Math.round((done / list.length) * 100) : 0;
        const rows = list.map((t) => this.cardTodoRowHTML(t, today, tomorrow)).join("");
        const todayInner = list.length ? rows : (tomorrowList.length ? "" : `<div class="swh-emptybox swh-emptybox--plain"><div class="swh-emptybox__tx"><b>今天还没有待办</b><span>写下今天要做的 3–5 件事，做完勾一下</span></div></div>`);
        const tomorrowInner = tomorrowList.length
            ? `<div class="swh-todosplit${list.length ? "" : " is-first"}"><span>明日待办</span><em>${tomorrowList.length}</em></div>${tomorrowList.map((t) => this.cardTodoRowHTML(t, today, tomorrow)).join("")}`
            : "";
        const sub = list.length
            ? `${done} / ${list.length} 已完成${tomorrowList.length ? ` · 明日 ${tomorrowList.length} 项` : ""}`
            : (tomorrowList.length ? `今日暂无 · 明日 ${tomorrowList.length} 项` : "把今天要做的事写下来");
        return `
<section class="swh-card" data-card="todos">
    <div class="swh-card__head">
        ${this.gripHTML("todos")}
        <span class="swh-card__ico">${ICON.check}</span>
        <div class="swh-card__titles"><span class="swh-card__title">今日待办</span><span class="swh-card__sub">${sub}</span></div>
        ${list.length ? `<div class="swh-card__ops"><span class="swh-todopct">${pct}%</span></div>` : ""}
    </div>
    ${list.length ? `<div class="swh-todoprop"><i style="width:${pct}%"></i></div>` : ""}
    <div class="swh-todolist">${todayInner}${tomorrowInner}</div>
    <div class="swh-todocompose">
        <input class="swh-todoinput" type="text" data-draft="todo" value="${esc(this.draftTodo || "")}" placeholder="添加一条今日待办，回车保存…" maxlength="120">
        <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="todo-add">${ICON.plus}<span>添加</span></button>
    </div>
</section>`;
    }
    /* ---------------- 网页书签 ---------------- */

    bookmarksSubText() {
        const bm = this.plugin.bookmarks || {};
        const n = (bm.items || []).length;
        const gn = (bm.groups || []).length;
        return `${n} 个书签${gn ? ` · ${gn} 个分组` : ""} · 点击在思源内打开`;
    }

    bookmarkSortLabel(v) {
        return ({ custom: "默认排序", recent: "最近访问", visits: "访问最多", name: "名称 A–Z", added: "最近添加" })[v] || "默认排序";
    }

    bookmarkChipsHTML() {
        const bm = this.plugin.bookmarks || {};
        const items = bm.items || [];
        const groups = bm.groups || [];
        const cur = (this.ui.bm && this.ui.bm.group) || "all";
        const pinnedN = items.filter((b) => b.pinned).length;
        const ungroupedN = items.filter((b) => !b.group).length;
        const chips = [
            { key: "all", label: "全部", n: items.length },
            { key: "pinned", label: "置顶", n: pinnedN }
        ];
        groups.forEach((g) => chips.push({ key: g.id, label: g.name, n: items.filter((b) => b.group === g.id).length }));
        if (ungroupedN || cur === "ungrouped") chips.push({ key: "ungrouped", label: "未分类", n: ungroupedN });
        return chips.map((c) => `<button type="button" class="swh-bmchip${cur === c.key ? " is-on" : ""}" data-act="bm-filter" data-group="${esc(c.key)}" aria-pressed="${cur === c.key ? "true" : "false"}"><span>${esc(c.label)}</span><em>${c.n}</em></button>`).join("");
    }

    bookmarkSectionHTML(name, list) {
        return `<section class="swh-bmsec">
    <div class="swh-bmsec__head"><span class="swh-bmsec__name">${esc(name)}</span><span class="swh-bmsec__count">${list.length}</span></div>
    <div class="swh-bms swh-bms--page">${list.map((b) => this.bookmarkTileHTML(b, { page: true })).join("")}</div>
</section>`;
    }

    bookmarksPageBodyHTML() {
        const bm = this.plugin.bookmarks || {};
        const all = bm.items || [];
        const groups = bm.groups || [];
        const ui = this.ui.bm || (this.ui.bm = { q: "", group: "all", sort: "custom" });
        const q = String(ui.q || "").trim().toLowerCase();
        let list = all.filter((b) => {
            if (!q) return true;
            const hay = `${b.title || ""} ${bookmarkHost(b.url)} ${b.url || ""}`.toLowerCase();
            return hay.includes(q);
        });
        const group = ui.group || "all";
        if (group === "pinned") list = list.filter((b) => b.pinned);
        else if (group === "ungrouped") list = list.filter((b) => !b.group);
        else if (group !== "all") list = list.filter((b) => b.group === group);
        const sort = ui.sort || "custom";
        const baseCmp = (a, b) => {
            if (sort === "recent") return (b.lastVisit || 0) - (a.lastVisit || 0) || (b.visits || 0) - (a.visits || 0);
            if (sort === "visits") return (b.visits || 0) - (a.visits || 0) || (b.lastVisit || 0) - (a.lastVisit || 0);
            if (sort === "name") return String(a.title || "").localeCompare(String(b.title || ""), "zh-CN");
            if (sort === "added") return (b.ts || 0) - (a.ts || 0);
            return 0;
        };
        const cmp = (a, b) => {
            const pa = !!a.pinned, pb = !!b.pinned;
            if (pa !== pb) return pa ? -1 : 1;
            return baseCmp(a, b);
        };
        if (!list.length) {
            if (group !== "all" && group !== "pinned") {
                const gName = group === "ungrouped" ? "未分类" : ((groups.find((g) => g.id === group) || {}).name || "该分组");
                return `<div class="swh-bmempty swh-bmempty--sm">
    <span class="swh-bmempty__ico">${ICON.folderOpen}</span>
    <b>${q ? "没有匹配的书签" : `「${esc(gName)}」还没有书签`}</b>
    <span>${q ? "换个关键词，或清除当前筛选" : "点击下面的按钮，把常用网站添加到这个分组"}</span>
    <div class="swh-bmempty__acts">
        ${q ? `<button type="button" class="swh-btn swh-btn--ghost" data-act="bm-clear-filter">清除筛选</button>` : ""}
        <button type="button" class="swh-btn swh-btn--primary" data-act="bm-add">${ICON.plus}<span>添加书签</span></button>
    </div>
</div>`;
            }
            return `<div class="swh-bmempty swh-bmempty--sm">
    <span class="swh-bmempty__ico">${ICON.search}</span>
    <b>没有匹配的书签</b>
    <span>换个关键词，或清除当前筛选</span>
    <button type="button" class="swh-btn swh-btn--ghost" data-act="bm-clear-filter">清除筛选</button>
</div>`;
        }
        if (group === "all" && groups.length) {
            const sections = [];
            groups.forEach((g) => {
                const arr = list.filter((b) => b.group === g.id).sort(cmp);
                if (arr.length) sections.push(this.bookmarkSectionHTML(g.name, arr));
            });
            const un = list.filter((b) => !b.group).sort(cmp);
            if (un.length) sections.push(this.bookmarkSectionHTML("未分类", un));
            return sections.join("");
        }
        return `<div class="swh-bms swh-bms--page">${list.slice().sort(cmp).map((b) => this.bookmarkTileHTML(b, { page: true })).join("")}</div>`;
    }

    refreshBookmarksPage() {
        if (this.page !== "bookmarks" || !this.el) return;
        const page = this.el.querySelector(".swh-bmpage");
        if (!page) return;
        const body = page.querySelector(".swh-bmpage__body");
        if (body) body.innerHTML = this.bookmarksPageBodyHTML();
        const chips = page.querySelector(".swh-bmchips");
        if (chips) chips.innerHTML = this.bookmarkChipsHTML();
        const sub = this.el.querySelector(".swh-panel__sub");
        if (sub) sub.textContent = this.bookmarksSubText();
    }

    bookmarkTileHTML(b, opts) {
        const host = bookmarkHost(b.url);
        const title = b.title || host || "网页";
        const icon = bookmarkIconUrl(b);
        const letter = (title.trim()[0] || host[0] || "网").toUpperCase();
        const pinned = !!b.pinned;
        const visits = Number(b.visits) || 0;
        const meta = opts && opts.page ? `${host}${visits ? ` · 访问 ${visits} 次` : ""}` : host;
        return `<div class="swh-bm${pinned ? " is-pinned" : ""}" data-bm-id="${esc(b.id)}">
    <a class="swh-bm__link" href="${esc(b.url)}" data-act="bm-open" data-id="${esc(b.id)}" title="在思源内打开 ${esc(title)}">
        <span class="swh-bm__av"><span class="swh-bm__letter">${esc(letter)}</span>${icon ? `<img class="swh-bm__fav" src="${esc(icon)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</span>
        <span class="swh-bm__tx"><span class="swh-bm__t">${esc(title)}</span><span class="swh-bm__h">${esc(meta)}</span></span>
    </a>
    ${opts && opts.page ? `<button type="button" class="swh-bm__pinbtn${pinned ? " is-on" : ""}" data-act="bm-pin" data-id="${esc(b.id)}" title="${pinned ? "取消置顶" : "置顶书签"}" aria-label="${pinned ? "取消置顶" : "置顶书签"}" aria-pressed="${pinned ? "true" : "false"}">${ICON.pin}</button>` : (pinned ? `<span class="swh-bm__pinmark" title="已置顶" aria-hidden="true">${ICON.pin}</span>` : "")}
    <button type="button" class="swh-bm__ext" data-act="bm-ext" data-id="${esc(b.id)}" title="在浏览器打开" aria-label="在浏览器打开">${ICON.external}</button>
    <button type="button" class="swh-bm__edit" data-act="bm-edit" data-id="${esc(b.id)}" title="编辑书签" aria-label="编辑书签">${ICON.edit}</button>
</div>`;
    }

    pageActionsHTML() {
        if (this.page === "bookmarks") return this.bookmarkActionsHTML();
        if (this.page === "subscriptions") return `
<div class="swh-panel__right swh-pageactions">
    ${(this.ui.subs && (this.ui.subs.y !== new Date().getFullYear() || this.ui.subs.m !== new Date().getMonth())) ? `<button type="button" class="swh-btn swh-btn--ghost" data-act="sub-today">${ICON.refresh}<span>回到本月</span></button>` : ""}
    <button type="button" class="swh-btn swh-btn--ghost" data-act="sub-info">${ICON.chart}<span>统计与示例</span></button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="sub-add">${ICON.plus}<span>添加订阅</span></button>
</div>`;
        if (this.page === "quick") return `
<div class="swh-panel__right swh-pageactions">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="group-add">${ICON.folderOpen}<span>新建分组</span></button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="quick-add">${ICON.plus}<span>添加文档</span></button>
</div>`;
        if (this.page === "notes") return `
<div class="swh-panel__right swh-pageactions">
    <button type="button" class="swh-btn swh-btn--primary" data-act="note-add">记录</button>
</div>`;
        if (this.page === "todos") {
            const doneN = ((this.plugin.todos && this.plugin.todos.items) || []).filter((t) => t.done).length;
            if (!doneN) return "";
            return `
<div class="swh-panel__right swh-pageactions">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="todo-clear-done">${ICON.trash}<span>清除已完成</span></button>
</div>`;
        }
        return "";
    }

    bookmarkActionsHTML() {
        return `
<div class="swh-panel__right swh-bmactions swh-pageactions">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="bmg-open">${ICON.folderOpen}<span>分组管理</span></button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="bm-add">${ICON.plus}<span>添加书签</span></button>
</div>`;
    }

    bookmarksPageHTML() {
        const bm = this.plugin.bookmarks || {};
        const items = bm.items || [];
        const ui = this.ui.bm || (this.ui.bm = { q: "", group: "all", sort: "custom" });
        if (!items.length) {
            return `<div class="swh-bmpage">
    <div class="swh-bmempty">
        <span class="swh-bmempty__ico">${ICON.globe}</span>
        <b>还没有网页书签</b>
        <span>添加常用网站，点一下在思源页签内打开；也可以先回到总览把书签卡片当快捷入口</span>
        <button type="button" class="swh-btn swh-btn--primary" data-act="bm-add">${ICON.plus}<span>添加书签</span></button>
    </div>
</div>`;
        }
        return `<div class="swh-bmpage">
    <div class="swh-bmtools">
        <label class="swh-bmsearch">${ICON.search}<input type="text" data-bm-q value="${esc(ui.q || "")}" placeholder="搜索书签名称、域名或网址…" autocomplete="off" spellcheck="false" aria-label="搜索书签"></label>
        <div class="swh-bmsortwrap"><span class="swh-bmsortwrap__lab">排序</span>${this.ddHTML("bmSort", this.bookmarkSortLabel(ui.sort), ui.sort)}</div>
        <div class="swh-bmchips" role="group" aria-label="书签筛选">${this.bookmarkChipsHTML()}</div>
    </div>
    <div class="swh-bmpage__body">${this.bookmarksPageBodyHTML()}</div>
</div>`;
    }

    cardBookmarksHTML() {
        const items = (this.plugin.bookmarks && this.plugin.bookmarks.items) || [];
        const inner = items.length ? `<div class="swh-bms">${items.map((b) => this.bookmarkTileHTML(b)).join("")}</div>` : `<div class="swh-emptybox">
            <div class="swh-emptybox__tx"><b>还没有网页书签</b><span>添加常用网站，点一下就能直接打开</span></div>
            <button type="button" class="swh-btn swh-btn--mini" data-act="bm-add">${ICON.plus}<span>添加书签</span></button>
        </div>`;
        return `
<section class="swh-card" data-card="bookmarks">
    <div class="swh-card__head">
        ${this.gripHTML("bookmarks")}
        <span class="swh-card__ico">${ICON.globe}</span>
        <div class="swh-card__titles"><span class="swh-card__title">网页书签</span><span class="swh-card__sub">${items.length ? `${items.length} 个书签 · 点击在思源内打开` : "常用网站快捷入口"}</span></div>
        <div class="swh-card__ops"><button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="bm-add" title="添加网页书签" aria-label="添加网页书签">${ICON.plus}</button></div>
    </div>
    ${inner}
</section>`;
    }

    /* ---------------- 订阅管理卡片（螺旋日历风格） ---------------- */

    subsData() {
        if (!this.plugin.subs || typeof this.plugin.subs !== "object") {
            this.plugin.subs = defaultSubsData();
        }
        return this.plugin.subs;
    }

    subsMonthEntries(year, monthIdx) {
        const data = this.subsData();
        const out = [];
        (data.items || []).forEach((sub) => {
            subOccurrencesInMonth(sub, year, monthIdx).forEach((o) => {
                o.paid = !!(data.paid && data.paid[`${sub.id}:${o.dateKey}`]);
                out.push(o);
            });
        });
        out.sort((a, b) => a.day - b.day || a.sub.name.localeCompare(b.sub.name));
        return out;
    }

    cardSubscriptionsHTML() {
        const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
        const today = new Date();
        const todayKey = fmtDateKey(today);
        const isCurrentMonth = st.y === today.getFullYear() && st.m === today.getMonth();
        const entries = this.subsMonthEntries(st.y, st.m);
        const unpaid = entries.filter((o) => !o.paid);
        const totals = subTotalsText(unpaid);
        const subtitle = isCurrentMonth ? "本月剩余待付" : `${st.y}年${st.m + 1}月 剩余待付`;

        const headSub = entries.length ? `${entries.length} 项 · 待付 ${unpaid.length} 项` : "管理周期性订阅与扣费提醒";

        return `
<section class="swh-card swh-subcard" data-card="subscriptions">
    <div class="swh-card__head">
        ${this.gripHTML("subscriptions")}
        <span class="swh-card__ico">${ICON.calendar}</span>
        <div class="swh-card__titles"><span class="swh-card__title">订阅管理</span><span class="swh-card__sub">${esc(headSub)}</span></div>
        <div class="swh-card__ops">
            ${isCurrentMonth ? "" : `<button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="sub-today" title="回到本月" aria-label="回到本月">${ICON.refresh}</button>`}
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="sub-info" title="订阅统计与管理" aria-label="订阅统计与管理">${ICON.chart}</button>
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="sub-add" title="添加订阅" aria-label="添加订阅">${ICON.plus}</button>
        </div>
    </div>

    <div class="swh-sub__hero">
        <div class="swh-sub__amount">${esc(totals.main)}</div>
        ${totals.extra ? `<div class="swh-sub__extra">+ ${esc(totals.extra)}</div>` : ""}
        <div class="swh-sub__sub">${esc(subtitle)}</div>
    </div>

    ${this.subCalHTML(st.y, st.m, entries, todayKey)}
    ${this.subUpcomingHTML(entries, unpaid, st.sort, todayKey)}
</section>`;
    }

    subCalHTML(year, monthIdx, entries, todayKey) {
        const byDay = new Map();
        entries.forEach((o) => {
            if (!byDay.has(o.day)) byDay.set(o.day, []);
            byDay.get(o.day).push(o);
        });
        const first = new Date(year, monthIdx, 1);
        const startPad = (first.getDay() + 6) % 7;
        const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
        const prevDays = new Date(year, monthIdx, 0).getDate();
        const totalCells = Math.ceil((startPad + daysInMonth) / 7) * 7;

        const cells = [];
        for (let i = 0; i < totalCells; i++) {
            const dNum = i - startPad + 1;
            if (dNum < 1) {
                cells.push(`<div class="swh-sub__cell is-out"><span>${prevDays + dNum}</span></div>`);
            } else if (dNum > daysInMonth) {
                cells.push(`<div class="swh-sub__cell is-out"><span>${dNum - daysInMonth}</span></div>`);
            } else {
                const key = `${year}-${pad2(monthIdx + 1)}-${pad2(dNum)}`;
                const isToday = key === todayKey;
                const list = byDay.get(dNum) || [];
                if (list.length) {
                    const primary = list[0];
                    const paidAll = list.every((x) => x.paid);
                    const tip = list.map((x) => `${x.sub.name} ${fmtSubMoney(x.sub.amount, x.sub.currency)}${x.paid ? "（已付）" : "（待付）"}`).join(" / ");
                    cells.push(`<button type="button" class="swh-sub__cell is-sub${isToday ? " is-today" : ""}${paidAll ? " is-paid" : ""}" data-act="sub-toggle-paid" data-id="${esc(primary.sub.id)}" data-date="${esc(key)}" title="${esc(tip)} · 点击切换已付状态">
                        <span class="swh-sub__tile">
                            ${subIconHTML(primary.sub, "swh-sub__calico")}
                            ${list.length > 1 ? `<span class="swh-sub__more">+${list.length - 1}</span>` : ""}
                            <span class="swh-sub__badge${paidAll ? " is-paid" : ""}">${paidAll ? `<span class="swh-sub__chk">✓</span>` : ""}${dNum}</span>
                        </span>
                    </button>`);
                } else {
                    cells.push(`<div class="swh-sub__cell${isToday ? " is-today" : ""}"><span>${dNum}</span></div>`);
                }
            }
        }

        const rings = Array.from({ length: 11 }, () => `<span class="swh-sub__ring"><i></i></span>`).join("");
        return `
<div class="swh-sub__calwrap">
    <div class="swh-sub__rings" aria-hidden="true">${rings}</div>
    <div class="swh-sub__cal">
        <div class="swh-sub__calhead">
            <div class="swh-sub__caltitle"><b>${SUB_MONTH_EN[monthIdx]}</b><span>${year}</span></div>
            <div class="swh-sub__calnav">
                <button type="button" data-act="sub-prev" title="上个月" aria-label="上个月">${ICON.chevL}</button>
                <button type="button" data-act="sub-next" title="下个月" aria-label="下个月">${ICON.chevR}</button>
            </div>
        </div>
        <div class="swh-sub__wk">${SUB_WEEK_SHORT.map((w) => `<span>${w}</span>`).join("")}</div>
        <div class="swh-sub__grid">${cells.join("")}</div>
    </div>
</div>`;
    }

    subUpcomingHTML(entries, unpaid, sortKey, todayKey) {
        const sortLabel = sortKey === "amount" ? "按金额" : (sortKey === "name" ? "按名称" : (sortKey === "all" ? "全部本月" : "按日期"));
        const list = (sortKey === "all" ? entries : unpaid).slice();
        if (sortKey === "amount") list.sort((a, b) => (Number(b.sub.amount) || 0) - (Number(a.sub.amount) || 0));
        else if (sortKey === "name") list.sort((a, b) => a.sub.name.localeCompare(b.sub.name));
        else list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

        const rows = list.length
            ? list.map((o) => `
<div class="swh-sub__row${o.paid ? " is-paid" : ""}" data-act="sub-edit" data-id="${esc(o.sub.id)}" title="点击编辑 ${esc(o.sub.name)}">
    ${subIconHTML(o.sub, "swh-sub__rowico")}
    <div class="swh-sub__rowmid">
        <div class="swh-sub__rowname">${esc(o.sub.name)}${o.paid ? `<span class="swh-sub__paidtag">已付</span>` : ""}</div>
        <div class="swh-sub__rowdate">${esc(fmtSubRelDate(o.dateKey, todayKey))}${o.sub.cycle === "yearly" ? " · 年付" : (o.sub.cycle === "weekly" ? " · 周付" : "")}</div>
    </div>
    <div class="swh-sub__rowamt">${esc(fmtSubMoney(o.sub.amount, o.sub.currency))}</div>
</div>`).join("")
            : `<div class="swh-sub__empty">
                <span>${entries.length ? "本月所有订阅都已支付" : "暂无订阅项目"}</span>
                <button type="button" class="swh-btn swh-btn--mini" data-act="sub-add">${ICON.plus}<span>添加订阅</span></button>
            </div>`;

        return `
<div class="swh-sub__upcoming">
    <div class="swh-sub__uhead">
        <span class="swh-sub__utitle">${sortKey === "all" ? "本月订阅" : "即将扣费"}</span>
        <button type="button" class="swh-sub__sort" data-act="sub-sort" title="点击切换排序与筛选">${esc(sortLabel)} <span class="swh-sub__chev">⌄</span></button>
    </div>
    <div class="swh-sub__list">${rows}</div>
</div>`;
    }

    rerenderSubsCard() {
        if (!this.el) return;
        if (this.page === "subscriptions") {
            const body = this.el.querySelector(".swh-subpage");
            const sub = this.el.querySelector(".swh-panel__sub");
            if (body) {
                const tmp = document.createElement("div");
                tmp.innerHTML = this.subsPageHTML().trim();
                const next = tmp.firstElementChild;
                if (next) body.replaceWith(next);
            }
            if (sub) sub.innerHTML = this.subsSubText();
            return;
        }
        const cur = this.el.querySelector('.swh-subcard[data-card="subscriptions"]');
        if (!cur) return;
        const tmp = document.createElement("div");
        tmp.innerHTML = this.cardSubscriptionsHTML().trim();
        const next = tmp.firstElementChild;
        if (next) {
            cur.replaceWith(next);
            this.syncCardsMasonry();
        }
    }

    subsSubText() {
        const st = this.ui.subs || { y: new Date().getFullYear(), m: new Date().getMonth() };
        const entries = this.subsMonthEntries(st.y, st.m);
        const unpaid = entries.filter((o) => !o.paid);
        const unpaidT = subTotalsText(unpaid);
        return `${st.y}年${st.m + 1}月 · 共 <b>${entries.length}</b> 项订阅 · 待付 <b>${unpaid.length}</b> 项（<b>${esc(unpaidT.main)}</b>）`;
    }

    subsAnnualTotalText() {
        const data = this.subsData();
        const map = {};
        (data.items || []).forEach((s) => {
            if (!s || s.enabled === false) return;
            const cur = s.currency || "CNY";
            const amt = Number(s.amount) || 0;
            const mult = s.cycle === "yearly" ? 1 : (s.cycle === "weekly" ? 52 : 12);
            map[cur] = (map[cur] || 0) + amt * mult;
        });
        const keys = Object.keys(map);
        if (!keys.length) return { main: "¥0.00", extra: "" };
        keys.sort((a, b) => map[b] - map[a]);
        return {
            main: fmtSubMoney(map[keys[0]], keys[0]),
            extra: keys.slice(1).map((k) => fmtSubMoney(map[k], k)).join(" · ")
        };
    }

    subsPageHTML() {
        const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
        const filterKey = st.filter || "all";
        const sortKey = st.sort || "date";
        const today = new Date();
        const todayKey = fmtDateKey(today);
        const entries = this.subsMonthEntries(st.y, st.m);
        const paid = entries.filter((o) => o.paid);
        const unpaid = entries.filter((o) => !o.paid);
        const allT = subTotalsText(entries);
        const paidT = subTotalsText(paid);
        const unpaidT = subTotalsText(unpaid);
        const annualT = this.subsAnnualTotalText();
        const totalCnt = Math.max(0, entries.length);
        const paidPct = totalCnt ? Math.round((paid.length / totalCnt) * 100) : 0;
        const unpaidPct = totalCnt ? (100 - paidPct) : 0;

        let list = entries.slice();
        if (filterKey === "unpaid") list = list.filter((o) => !o.paid);
        else if (filterKey === "paid") list = list.filter((o) => o.paid);
        else if (filterKey === "monthly") list = list.filter((o) => (o.sub.cycle || "monthly") === "monthly");
        else if (filterKey === "yearly") list = list.filter((o) => o.sub.cycle === "yearly");
        else if (filterKey === "weekly") list = list.filter((o) => o.sub.cycle === "weekly");

        if (sortKey === "amount") list.sort((a, b) => (Number(b.sub.amount) || 0) - (Number(a.sub.amount) || 0));
        else if (sortKey === "name") list.sort((a, b) => a.sub.name.localeCompare(b.sub.name));
        else list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

        const filterPills = [
            { key: "all", label: "全部", n: entries.length },
            { key: "unpaid", label: "待付", n: unpaid.length },
            { key: "paid", label: "已付", n: paid.length },
            { key: "monthly", label: "月付" },
            { key: "yearly", label: "年付" },
            { key: "weekly", label: "周付" }
        ].map((f) => `<button type="button" class="swh-subpage__pill${filterKey === f.key ? " is-on" : ""}" data-act="sub-filter" data-val="${f.key}">${f.label}${typeof f.n === "number" ? ` <em>${f.n}</em>` : ""}</button>`).join("");

        const sortLabel = sortKey === "amount" ? "按金额" : (sortKey === "name" ? "按名称" : "按日期");

        const rows = list.length ? list.map((o) => {
            const cycleLabel = o.sub.cycle === "yearly" ? "年付" : (o.sub.cycle === "weekly" ? "周付" : "月付");
            return `
<div class="swh-subpage__row${o.paid ? " is-paid" : ""}">
    <div class="swh-subpage__rmain" data-act="sub-edit" data-id="${esc(o.sub.id)}" title="点击编辑 ${esc(o.sub.name)}">
        ${subIconHTML(o.sub, "swh-sub__rowico")}
        <div class="swh-sub__rowmid">
            <div class="swh-sub__rowname">${esc(o.sub.name)}<span class="swh-subpage__cycle">${cycleLabel}</span>${o.paid ? `<span class="swh-sub__paidtag">已付</span>` : ""}</div>
            <div class="swh-sub__rowdate">${esc(fmtSubRelDate(o.dateKey, todayKey))} · 扣费日 ${esc(o.dateKey)}</div>
        </div>
    </div>
    <div class="swh-subpage__ramt">${esc(fmtSubMoney(o.sub.amount, o.sub.currency))}</div>
    <div class="swh-subpage__rops">
        <button type="button" class="swh-subpage__paybtn${o.paid ? " is-on" : ""}" data-act="sub-toggle-paid" data-id="${esc(o.sub.id)}" data-date="${esc(o.dateKey)}" title="${o.paid ? "标为待付" : "标为已付"}">${o.paid ? "✓ 已付" : "标为已付"}</button>
        <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="sub-edit" data-id="${esc(o.sub.id)}" title="编辑" aria-label="编辑">${ICON.edit}</button>
    </div>
</div>`;
        }).join("") : `<div class="swh-sub__empty">
            <span>${entries.length ? "当前筛选下没有订阅项目" : "还没有订阅记录，点击右上角添加"}</span>
            <button type="button" class="swh-btn swh-btn--mini" data-act="sub-add">${ICON.plus}<span>添加订阅</span></button>
        </div>`;

        return `
<div class="swh-subpage">
    <div class="swh-subpage__kpis">
        <div class="swh-subpage__kpi is-accent">
            <div class="swh-subkpi__label"><i class="swh-subkpi__dot is-accent"></i>本月剩余待付</div>
            <div class="swh-subkpi__val">${esc(unpaidT.main)}</div>
            <div class="swh-subkpi__meta">${unpaid.length} 项待付${unpaidT.extra ? ` · +${esc(unpaidT.extra)}` : ""}</div>
        </div>
        <div class="swh-subpage__kpi is-paid">
            <div class="swh-subkpi__label"><i class="swh-subkpi__dot is-paid"></i>本月已支付</div>
            <div class="swh-subkpi__val">${esc(paidT.main)}</div>
            <div class="swh-subkpi__meta">${paid.length} 项已付 · ${paidPct}%${paidT.extra ? ` · +${esc(paidT.extra)}` : ""}</div>
        </div>
        <div class="swh-subpage__kpi is-total">
            <div class="swh-subkpi__label"><i class="swh-subkpi__dot is-total"></i>本月总计</div>
            <div class="swh-subkpi__val">${esc(allT.main)}</div>
            <div class="swh-subkpi__meta">共 ${entries.length} 项${allT.extra ? ` · +${esc(allT.extra)}` : ""}</div>
        </div>
        <div class="swh-subpage__kpi is-year">
            <div class="swh-subkpi__label"><i class="swh-subkpi__dot is-year"></i>预估年化支出</div>
            <div class="swh-subkpi__val">${esc(annualT.main)}</div>
            <div class="swh-subkpi__meta">${annualT.extra ? `+${esc(annualT.extra)} · ` : ""}按周期折算</div>
        </div>
    </div>
    <div class="swh-subpage__main">
        <div class="swh-subpage__calcol">
            ${this.subCalHTML(st.y, st.m, entries, todayKey)}
            <p class="swh-subpage__hint">点击日历上的应用图标可直接切换「已付 / 待付」状态</p>
        </div>
        <div class="swh-subpage__listcol">
            <div class="swh-subpage__toolbar">
                <div class="swh-subpage__pills">${filterPills}</div>
                <button type="button" class="swh-sub__sort" data-act="sub-sort" title="点击切换排序方式">${esc(sortLabel)} <span class="swh-sub__chev">⌄</span></button>
            </div>
            <div class="swh-subpage__list">${rows}</div>
        </div>
    </div>
</div>`;
    }

    toggleSubPaid(id, dateKey) {
        if (!id || !dateKey) return;
        const data = this.subsData();
        const sub = (data.items || []).find((x) => x.id === id);
        if (!sub) return;
        if (!data.paid || typeof data.paid !== "object") data.paid = {};
        const key = `${id}:${dateKey}`;
        if (data.paid[key]) {
            delete data.paid[key];
            showMessage(`已标记「${sub.name}」为待付`, 1600, "info");
        } else {
            data.paid[key] = true;
            showMessage(`已标记「${sub.name}」为已付`, 1600, "info");
        }
        this.plugin.saveSubs();
        this.rerenderSubsCard();
    }

    openSubModal(id) {
        const data = this.subsData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const st = this.ui.subs || { y: new Date().getFullYear(), m: new Date().getMonth() };
        const defaultDate = `${st.y}-${pad2(st.m + 1)}-${pad2(Math.min(new Date().getDate(), new Date(st.y, st.m + 1, 0).getDate()))}`;
        const draft = existing
            ? Object.assign({}, existing)
            : { id: uid("sub"), name: "", amount: "", currency: "CNY", cycle: "monthly", startDate: defaultDate, iconKey: "bilibili", iconUrl: "", emoji: "", color: "#fb7299", note: "", enabled: true };
        const occKey = existing ? `${existing.id}:${subOccurrencesInMonth(existing, st.y, st.m)[0] ? subOccurrencesInMonth(existing, st.y, st.m)[0].dateKey : draft.startDate}` : "";
        const isPaid = existing ? !!(data.paid && data.paid[occKey]) : false;

        this._subDraft = {
            id: draft.id,
            editing,
            iconKey: draft.iconKey || "custom",
            currency: draft.currency || "CNY",
            cycle: draft.cycle || "monthly",
            paid: isPaid,
            occKey
        };

        const presetHTML = SUB_PRESETS.map((p) => `<button type="button" class="swh-subform__preset${draft.iconKey === p.key ? " is-on" : ""}" data-act="sub-preset" data-preset="${esc(p.key)}" title="${esc(p.name)}">${p.svg}</button>`).join("");
        const currHTML = SUB_CURRENCIES.map((c) => `<button type="button" class="swh-subform__segbtn${draft.currency === c.key ? " is-on" : ""}" data-act="sub-curr" data-val="${esc(c.key)}">${esc(c.symbol)} ${esc(c.key)}</button>`).join("");
        const cycleHTML = SUB_CYCLES.map((c) => `<button type="button" class="swh-subform__segbtn${draft.cycle === c.key ? " is-on" : ""}" data-act="sub-cycle" data-val="${esc(c.key)}">${esc(c.label)}</button>`).join("");

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑订阅" : "添加订阅"}</div>
        <div class="swh-modal__sub">${editing ? "修改扣费日期、金额或本月已付状态" : "选个常用图标或自定义名称与扣费日"}</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-subform">
    <div class="swh-subform__f">
        <span>快捷图标</span>
        <div class="swh-subform__presets">${presetHTML}</div>
    </div>
    <div class="swh-subform__row">
        <label class="swh-subform__f"><span>服务名称</span><input class="swh-input" type="text" data-sub-name value="${esc(draft.name)}" placeholder="如 Spotify / iCloud+" maxlength="40"></label>
        <label class="swh-subform__f"><span>金额</span><input class="swh-input" type="number" step="0.01" min="0" data-sub-amount value="${draft.amount !== "" ? esc(String(draft.amount)) : ""}" placeholder="12.99"></label>
    </div>
    <div class="swh-subform__row">
        <div class="swh-subform__f"><span>币种</span><div class="swh-subform__seg">${currHTML}</div></div>
        <div class="swh-subform__f"><span>周期</span><div class="swh-subform__seg">${cycleHTML}</div></div>
    </div>
    <div class="swh-subform__row">
        <label class="swh-subform__f"><span>扣费日期</span><input class="swh-input" type="date" data-sub-date value="${esc(draft.startDate)}"></label>
        <div class="swh-subform__f"><span>当前月状态</span><button type="button" class="swh-subform__paidbtn${isPaid ? " is-on" : ""}" data-act="sub-modal-paid" aria-pressed="${isPaid ? "true" : "false"}"><span>${isPaid ? "✓ 已支付" : "待支付"}</span></button></div>
    </div>
    <label class="swh-subform__f"><span>自定义图标 URL <em>可选</em></span><input class="swh-input" type="text" data-sub-iconurl value="${esc(draft.iconUrl || "")}" placeholder="留空使用上方预设图标" maxlength="600" spellcheck="false"></label>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-bmform__del" data-act="sub-del" data-id="${esc(draft.id)}">${ICON.trash}<span>删除订阅</span></button>` : "<span></span>"}
    <div class="swh-bmform__ops">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="modal-primary">${editing ? "保存" : "添加"}</button>
    </div>
</div>`, "swh-modal__box--sm swh-modal__box--sub", "subscription");
        setTimeout(() => {
            const inp = this.modalEl && this.modalEl.querySelector("[data-sub-name]");
            if (inp) inp.focus();
        }, 30);
    }

    saveSubModal() {
        if (!this.modalEl || this._modalKey !== "subscription") return;
        const d = this._subDraft || {};
        const nameInp = this.modalEl.querySelector("[data-sub-name]");
        const amtInp = this.modalEl.querySelector("[data-sub-amount]");
        const dateInp = this.modalEl.querySelector("[data-sub-date]");
        const urlInp = this.modalEl.querySelector("[data-sub-iconurl]");

        const name = String(nameInp ? nameInp.value : "").trim().slice(0, 40);
        if (!name) { showMessage("请输入服务名称", 1800, "error"); if (nameInp) nameInp.focus(); return; }
        const amount = Math.max(0, parseFloat(amtInp ? amtInp.value : "0") || 0);
        const startDate = dateInp && /^\d{4}-\d{2}-\d{2}$/.test(dateInp.value) ? dateInp.value : fmtDateKey(new Date());
        const iconUrlRaw = String(urlInp ? urlInp.value : "").trim();
        const iconUrl = /^https?:\/\//i.test(iconUrlRaw) ? iconUrlRaw.slice(0, 600) : "";

        const data = this.subsData();
        const preset = SUB_PRESETS.find((p) => p.key === d.iconKey);
        const rec = {
            id: d.id || uid("sub"),
            name,
            amount: Math.round(amount * 100) / 100,
            currency: d.currency || "CNY",
            cycle: d.cycle || "monthly",
            startDate,
            iconKey: iconUrl ? "custom" : (preset ? preset.key : "custom"),
            iconUrl,
            emoji: "",
            color: preset ? preset.color : "#4b55c8",
            note: "",
            enabled: true
        };

        if (d.editing) {
            const idx = data.items.findIndex((x) => x.id === rec.id);
            if (idx >= 0) data.items[idx] = Object.assign({}, data.items[idx], rec);
        } else {
            data.items.push(rec);
        }
        const st = this.ui.subs || { y: new Date().getFullYear(), m: new Date().getMonth() };
        const occ = subOccurrencesInMonth(rec, st.y, st.m)[0];
        if (occ) {
            if (!data.paid || typeof data.paid !== "object") data.paid = {};
            const pk = `${rec.id}:${occ.dateKey}`;
            if (d.paid) data.paid[pk] = true;
            else delete data.paid[pk];
        }
        this.plugin.saveSubs();
        this.closeModal();
        this.rerenderSubsCard();
        showMessage(d.editing ? `已更新「${rec.name}」` : `已添加「${rec.name}」`, 1800, "info");
    }

    deleteSub(id) {
        if (!id) return;
        const data = this.subsData();
        const idx = (data.items || []).findIndex((x) => x.id === id);
        if (idx < 0) return;
        const name = data.items[idx].name;
        data.items.splice(idx, 1);
        if (data.paid && typeof data.paid === "object") {
            Object.keys(data.paid).forEach((k) => { if (k.startsWith(`${id}:`)) delete data.paid[k]; });
        }
        this.plugin.saveSubs();
        this.closeModal();
        this.rerenderSubsCard();
        showMessage(`已删除「${name}」`, 1800, "info");
    }

    openSubInfoModal() {
        const st = this.ui.subs || { y: new Date().getFullYear(), m: new Date().getMonth() };
        const entries = this.subsMonthEntries(st.y, st.m);
        const paid = entries.filter((o) => o.paid);
        const unpaid = entries.filter((o) => !o.paid);
        const allT = subTotalsText(entries);
        const unpaidT = subTotalsText(unpaid);
        const paidT = subTotalsText(paid);

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">订阅统计（${st.y}年${st.m + 1}月）</div>
        <div class="swh-modal__sub">点击日历上的应用图标可直接切换已付/待付状态</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-subinfo">
    <div class="swh-subinfo__grid">
        <div class="swh-subinfo__stat"><span>本月总计</span><b>${esc(allT.main)}</b><em>${entries.length} 项</em></div>
        <div class="swh-subinfo__stat"><span>已支付</span><b>${esc(paidT.main)}</b><em>${paid.length} 项</em></div>
        <div class="swh-subinfo__stat"><span>剩余待付</span><b>${esc(unpaidT.main)}</b><em>${unpaid.length} 项</em></div>
    </div>
    <p class="swh-subinfo__tip">数据保存在本地 <code>subscriptions.json</code>。初次打开包含 6 条可编辑示例数据（Notion、Google One、Spotify、Figma、Dropbox、Netflix），你可以直接修改或清空。</p>
    <div class="swh-subinfo__acts">
        <button type="button" class="swh-btn swh-btn--mini" data-act="sub-add">${ICON.plus}<span>添加订阅</span></button>
        <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="sub-reset-demo">恢复示例</button>
        <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="sub-clear-all">清空全部</button>
    </div>
</div>`, "swh-modal__box--sm", "subinfo");
    }

    /* ---------------- 快捷模板启动器 ---------------- */

    templatesData() {
        if (!this.plugin.templates || !Array.isArray(this.plugin.templates.items)) {
            this.plugin.templates = defaultTemplatesData();
        }
        return this.plugin.templates;
    }

    cardTemplatesHTML() {
        const items = this.templatesData().items || [];
        const nbs = this.plugin.notebooks || [];
        const nbName = (box) => {
            if (!box) return "默认笔记本";
            const f = nbs.find((n) => n.id === box);
            return f ? f.name : "默认笔记本";
        };
        const body = items.length
            ? `<div class="swh-tplgrid">${items.map((it) => `
<div class="swh-tplpill" data-act="tpl-run" data-id="${esc(it.id)}" role="button" tabindex="0" title="点击按模板新建文档 · ${esc(nbName(it.box))}${it.path ? ` (${esc(it.path)})` : ""}">
    <span class="swh-tplpill__ico">${renderMiniIcon(it.icon, "bolt")}</span>
    <span class="swh-tplpill__tx">
        <b>${esc(it.name)}</b>
        <em>${esc(it.tplPath ? "思源模板" : nbName(it.box))}</em>
    </span>
    <button type="button" class="swh-tplpill__edit" data-act="tpl-edit" data-id="${esc(it.id)}" title="编辑模板" aria-label="编辑模板">${ICON.edit}</button>
</div>`).join("")}</div>`
            : `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>还没有快捷模板</b><span>把会议纪要、周报或读书笔记做成一键入口</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="tpl-add">${ICON.plus}<span>新建模板</span></button>
            </div>`;
        return `
<section class="swh-card" data-card="templates">
    <div class="swh-card__head">
        ${this.gripHTML("templates")}
        <span class="swh-card__ico">${ICON.zap}</span>
        <div class="swh-card__titles"><span class="swh-card__title">快捷模板</span><span class="swh-card__sub">${items.length ? `${items.length} 个一键启动器` : "一键新建常用文档"}</span></div>
        <div class="swh-card__ops"><button type="button" class="swh-btn swh-btn--mini" data-act="tpl-add">${ICON.plus}<span>添加</span></button></div>
    </div>
    ${body}
</section>`;
    }

    async runTemplate(id) {
        const it = (this.templatesData().items || []).find((x) => x.id === id);
        if (!it) return;
        const nbs = this.plugin.notebooks || [];
        let box = it.box && nbs.some((n) => n.id === it.box) ? it.box : "";
        if (!box) {
            const pref = this.plugin.config && this.plugin.config.diaryNotebook;
            if (pref && nbs.some((n) => n.id === pref)) box = pref;
            else if (nbs.length) box = nbs[0].id;
        }
        if (!box) {
            showMessage("未找到可用笔记本，请先在思源中打开至少一个笔记本", 2800, "error");
            return;
        }
        const now = new Date();
        let docPath = renderTemplatePlaceholders(it.path || `/{YYYY-MM-DD} ${it.name}`, now).trim();
        if (!docPath.startsWith("/")) docPath = "/" + docPath;
        const md = it.tplPath ? "" : renderTemplatePlaceholders(it.content || "", now);
        try {
            const newId = await post("/api/filetree/createDocWithMd", { notebook: box, path: docPath, markdown: md });
            if (!newId || typeof newId !== "string") {
                showMessage("创建文档失败", 2600, "error");
                return;
            }
            if (it.tplPath) {
                try {
                    const rendered = await post("/api/template/render", { id: newId, path: it.tplPath });
                    const content = rendered && rendered.content ? String(rendered.content) : "";
                    if (content) {
                        await post("/api/block/prependBlock", { dataType: "dom", data: content, parentID: newId });
                    }
                } catch (err) { /* ignore render error, still open doc */ }
            }
            showMessage(`已创建「${docPath.split("/").pop() || it.name}」`, 2000, "info");
            if (!this.detached) this.plugin.openDoc(newId);
        } catch (err) {
            showMessage("创建文档失败：" + ((err && err.message) || err), 3200, "error");
        }
    }

    async openTemplateModal(id) {
        const data = this.templatesData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const draft = existing
            ? Object.assign({}, existing)
            : { id: uid("tpl"), name: "", icon: "bolt", box: "", path: "/{YYYY-MM-DD} 新建文档", tplPath: "", content: "" };
        this._tplDraft = { id: draft.id, editing };

        let syTemplates = [];
        try {
            const res = await post("/api/search/searchTemplate", { k: "" });
            if (res && Array.isArray(res.blocks)) {
                syTemplates = res.blocks.map((b) => String(b.path || "")).filter(Boolean);
            }
        } catch (e) { /* ignore */ }
        if (!syTemplates.length) {
            try {
                const files = await post("/api/file/readDir", { path: "/data/templates" });
                if (Array.isArray(files)) {
                    syTemplates = files.filter((f) => f && !f.isDir && /\.md$/i.test(f.name)).map((f) => "/data/templates/" + f.name);
                }
            } catch (e) { /* ignore */ }
        }

        if (this.detached) return;
        const nbs = this.plugin.notebooks || [];
        const nbOpts = [`<option value="">自动选择笔记本</option>`].concat(
            nbs.map((n) => `<option value="${esc(n.id)}"${draft.box === n.id ? " selected" : ""}>${esc(n.name)}</option>`)
        ).join("");
        const tplOpts = [`<option value="">使用下方自定义 Markdown</option>`].concat(
            syTemplates.map((p) => {
                const label = p.split(/[\\/]/).pop() || p;
                return `<option value="${esc(p)}"${draft.tplPath === p ? " selected" : ""}>${esc(label)}</option>`;
            })
        ).join("");

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑快捷模板" : "新建快捷模板"}</div>
        <div class="swh-modal__sub">路径与正文支持 {YYYY-MM-DD}、{MM月DD日}、{HH:mm} 占位符</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-cform">
    <label class="swh-cform__field"><span>按钮名称</span><input type="text" data-tpl-f="name" value="${esc(draft.name)}" maxlength="32" placeholder="如：会议纪要、周报"></label>
    <div class="swh-cform__field"><span>选择图标</span>${miniIconPickerHTML(draft.icon, "tpl-icon", 'data-tpl-f="icon"')}</div>
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>目标笔记本</span><select data-tpl-f="box">${nbOpts}</select></label>
        <label class="swh-cform__field"><span>文档路径</span><input type="text" data-tpl-f="path" value="${esc(draft.path)}" placeholder="/会议纪要/{YYYY-MM-DD} 会议"></label>
    </div>
    <label class="swh-cform__field"><span>思源模板（可选）</span><select data-tpl-f="tplPath">${tplOpts}</select></label>
    <label class="swh-cform__field"><span>自定义 Markdown 正文（未选思源模板时生效）</span><textarea rows="5" data-tpl-f="content" placeholder="# {YYYY-MM-DD} 标题&#10;&#10;- ">${esc(draft.content)}</textarea></label>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="tpl-del" data-id="${esc(draft.id)}">删除</button>` : `<span class="swh-modal__hint">点击卡片胶囊即可一键新建</span>`}
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="tpl-save">保存</button>
    </div>
</div>`, "swh-modal__box--md", "tpl");
    }

    saveTemplateFromModal() {
        const box = this.modalEl;
        if (!box || !this._tplDraft) return;
        const val = (k) => {
            const el = box.querySelector(`[data-tpl-f="${k}"]`);
            return el ? String(el.value || "") : "";
        };
        const name = val("name").trim();
        if (!name) { showMessage("请填写模板名称", 2000, "error"); return; }
        const item = {
            id: this._tplDraft.id,
            name: name.slice(0, 32),
            icon: val("icon").trim().slice(0, 16) || "bolt",
            box: val("box").trim(),
            path: val("path").trim() || `/{YYYY-MM-DD} ${name}`,
            tplPath: val("tplPath").trim(),
            content: val("content")
        };
        const data = this.templatesData();
        const idx = data.items.findIndex((x) => x.id === item.id);
        if (idx >= 0) data.items[idx] = item;
        else data.items.push(item);
        this.plugin.saveTemplates();
        this.closeModal();
        this.render();
        showMessage(this._tplDraft.editing ? "模板已更新" : "模板已添加", 1800, "info");
    }

    deleteTemplate(id) {
        const data = this.templatesData();
        data.items = (data.items || []).filter((x) => x.id !== id);
        this.plugin.saveTemplates();
        this.closeModal();
        this.render();
        showMessage("已删除模板", 1800, "info");
    }

    /* ---------------- 我的装备 / 资产折旧（Pro） ---------------- */

    assetsData() {
        if (!this.plugin.assets || !Array.isArray(this.plugin.assets.items)) {
            this.plugin.assets = defaultAssetsData();
        }
        return this.plugin.assets;
    }

    assetsSummary() {
        const items = this.assetsData().items || [];
        const active = items.filter((x) => x.status === "active");
        let totalVal = 0, totalDaily = 0, warnCount = 0;
        active.forEach((it) => {
            const m = calcAssetMeta(it);
            totalVal += Number(it.price) || 0;
            totalDaily += m.daily;
            if (m.warrantyLeft !== null && m.warrantyLeft >= 0 && m.warrantyLeft <= 30) warnCount += 1;
        });
        return { totalCount: items.length, activeCount: active.length, totalVal, totalDaily, warnCount };
    }

    assetsSubText() {
        const s = this.assetsSummary();
        return `在役 ${s.activeCount} 件 · 总值 ${fmtMoneyCNY(s.totalVal)} · 日均 ¥${s.totalDaily.toFixed(1)}/天`;
    }

    cardAssetsHTML() {
        const items = this.assetsData().items || [];
        const s = this.assetsSummary();
        const activeList = items.filter((x) => x.status === "active").map((it) => ({ it, m: calcAssetMeta(it) }))
            .sort((a, b) => b.m.daily - a.m.daily);
        const shown = activeList.slice(0, 6);
        const summaryHTML = items.length ? `
<div class="swh-assetsum">
    <div class="swh-assetsum__stats">
        <div class="swh-assetsum__item"><span>在役总值</span><b>${esc(fmtMoneyCNY(s.totalVal))}</b></div>
        <div class="swh-assetsum__item"><span>合计日均</span><b>¥${s.totalDaily.toFixed(1)}<i>/天</i></b></div>
    </div>
    ${s.warnCount ? `<div class="swh-assetsum__warn">● ${s.warnCount} 件临近过保</div>` : ""}
</div>` : "";
        const R = 22;
        const C = +(2 * Math.PI * R).toFixed(2);
        const body = shown.length
            ? `${summaryHTML}<div class="swh-assetgrid">${shown.map(({ it, m }) => {
                const wWarn = m.warrantyLeft !== null && m.warrantyLeft >= 0 && m.warrantyLeft <= 30;
                const pct = Math.min(100, Math.round((m.days / 365) * 100));
                const offset = +(C * (1 - pct / 100)).toFixed(2);
                const ringCls = wWarn ? "is-warn" : (pct >= 100 ? "is-ok" : "");
                const dailyStr = m.daily < 10 ? m.daily.toFixed(2) : m.daily.toFixed(1);
                const tip = `${it.name} · 购于 ${it.buyDate} · 原价 ¥${it.price}${wWarn ? ` · 保修剩 ${m.warrantyLeft} 天` : ""}`;
                return `<div class="swh-assetwidget" data-act="asset-edit" data-id="${esc(it.id)}" role="button" tabindex="0" title="${esc(tip)}">
    <div class="swh-assetwidget__ring">
        <svg class="swh-assetwidget__svg" viewBox="0 0 52 52" aria-hidden="true">
            <circle class="swh-assetwidget__track" cx="26" cy="26" r="${R}"></circle>
            <circle class="swh-assetwidget__val ${ringCls}" cx="26" cy="26" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <span class="swh-assetwidget__ico">${m.cat.icon}</span>
    </div>
    <div class="swh-assetwidget__name">${esc(it.name)}</div>
    <div class="swh-assetwidget__foot"><span>${m.days}天</span><span>·</span><b>¥${dailyStr}/天</b></div>
</div>`;
            }).join("")}</div><div class="swh-assetlegend"><span>圆环基准：服役满 1 年</span><div class="swh-assetlegend__dots"><span><i class="is-ok"></i>已满一年</span><span><i class="is-warn"></i>30天内过保</span></div></div>`
            : `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>还没有记录装备</b><span>记录电脑、手机、家电等购入价与日期，自动算日均成本</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="asset-add">${ICON.plus}<span>添加装备</span></button>
            </div>`;
        return `
<section class="swh-card" data-card="assets">
    <div class="swh-card__head">
        ${this.gripHTML("assets")}
        <span class="swh-card__ico">${ICON.box}</span>
        <div class="swh-card__titles"><span class="swh-card__title">我的装备</span><span class="swh-card__sub">${s.activeCount ? `在役 ${s.activeCount} 件 · ¥${s.totalDaily.toFixed(1)}/天` : "记录硬件与日均折旧"}</span></div>
        <div class="swh-card__ops">
            <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="asset-open-page">全部</button>
            <button type="button" class="swh-btn swh-btn--mini" data-act="asset-add">${ICON.plus}<span>添加</span></button>
        </div>
    </div>
    ${body}
</section>`;
    }

    assetsPageHTML() {
        const st = this.ui.assets || (this.ui.assets = { filter: "all", sort: "daily" });
        const items = this.assetsData().items || [];
        const s = this.assetsSummary();
        const filtered = items.filter((it) => st.filter === "all" || it.status === st.filter)
            .map((it) => ({ it, m: calcAssetMeta(it) }));
        if (st.sort === "price") filtered.sort((a, b) => b.it.price - a.it.price);
        else if (st.sort === "date") filtered.sort((a, b) => b.it.buyDate.localeCompare(a.it.buyDate));
        else filtered.sort((a, b) => b.m.daily - a.m.daily);

        const filters = [
            { k: "all", l: `全部 ${items.length}` },
            { k: "active", l: `服役中 ${items.filter((x) => x.status === "active").length}` },
            { k: "sold", l: `已出闲置 ${items.filter((x) => x.status === "sold").length}` },
            { k: "retired", l: `已退役 ${items.filter((x) => x.status === "retired").length}` }
        ];
        const sortLabel = st.sort === "price" ? "按购入价" : (st.sort === "date" ? "按购入日" : "按日均成本");
        const statusText = { active: "服役中", sold: "已出闲置", retired: "已退役" };

        const rows = filtered.length ? filtered.map(({ it, m }) => {
            const wBadge = m.warrantyLeft === null ? ""
                : (m.warrantyLeft < 0 ? `<span class="swh-assetrow__tag is-mute">已过保</span>`
                    : (m.warrantyLeft <= 30 ? `<span class="swh-assetrow__tag is-warn">保修剩 ${m.warrantyLeft} 天</span>`
                        : `<span class="swh-assetrow__tag">保修至 ${esc(m.warrantyEnd)}</span>`));
            return `<div class="swh-assetrow${it.status !== "active" ? " is-inactive" : ""}" data-act="asset-edit" data-id="${esc(it.id)}" role="button" tabindex="0">
    <span class="swh-assetrow__ico">${m.cat.icon}</span>
    <div class="swh-assetrow__main">
        <div class="swh-assetrow__title"><b>${esc(it.name)}</b><span class="swh-assetrow__cat">${esc(m.cat.label)}</span>${it.status !== "active" ? `<span class="swh-assetrow__tag is-mute">${statusText[it.status]}</span>` : ""}${wBadge}</div>
        <div class="swh-assetrow__sub">购于 ${esc(it.buyDate)} · 服役 ${m.days} 天 · 购入 ¥${it.price}${it.status === "sold" ? ` · 回血 ¥${it.resalePrice}（净花 ¥${m.netCost}）` : ""}${it.note ? ` · ${esc(it.note)}` : ""}</div>
    </div>
    <div class="swh-assetrow__right">
        <b class="swh-assetrow__daily">¥${m.daily < 10 ? m.daily.toFixed(2) : m.daily.toFixed(1)}<i>/天</i></b>
        <span class="swh-assetrow__price">净成本 ${esc(fmtMoneyCNY(m.netCost))}</span>
    </div>
</div>`;
        }).join("") : `<div class="swh-emptybox"><div class="swh-emptybox__tx"><b>当前筛选下没有装备</b><span>点击右上角添加你的第一件装备</span></div></div>`;

        return `<div class="swh-assetpage">
    <div class="swh-assetkpis">
        <div class="swh-assetkpi"><span>在役总值</span><b>${esc(fmtMoneyCNY(s.totalVal))}</b></div>
        <div class="swh-assetkpi"><span>日均总折旧</span><b>¥${s.totalDaily.toFixed(1)}<i>/天</i></b></div>
        <div class="swh-assetkpi"><span>在役件数</span><b>${s.activeCount}<i> / ${s.totalCount}</i></b></div>
        <div class="swh-assetkpi"><span>保修临期</span><b>${s.warnCount}<i> 件</i></b></div>
    </div>
    <div class="swh-assetbar">
        <div class="swh-assetbar__tabs">${filters.map((f) => `<button type="button" class="${st.filter === f.k ? "is-on" : ""}" data-act="asset-filter" data-val="${f.k}">${f.l}</button>`).join("")}</div>
        <div class="swh-assetbar__ops">
            <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="asset-sort">${sortLabel}</button>
            <button type="button" class="swh-btn swh-btn--mini swh-btn--primary" data-act="asset-add">${ICON.plus}<span>添加装备</span></button>
        </div>
    </div>
    <div class="swh-assetlist">${rows}</div>
</div>`;
    }

    openAssetModal(id) {
        const data = this.assetsData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const today = fmtDateKey(new Date());
        const draft = existing
            ? Object.assign({}, existing)
            : { id: uid("ast"), name: "", category: "laptop", price: "", buyDate: today, warrantyMonths: 12, status: "active", resalePrice: "", endDate: "", note: "" };
        this._assetDraft = { id: draft.id, editing, category: draft.category, status: draft.status };

        const catBtns = ASSET_CATEGORIES.map((c) => `<button type="button" class="swh-cform__chip${draft.category === c.key ? " is-on" : ""}" data-act="asset-cat" data-val="${c.key}">${c.icon} ${c.label}</button>`).join("");
        const stBtns = [{ k: "active", l: "服役中" }, { k: "sold", l: "已出闲置" }, { k: "retired", l: "已退役" }]
            .map((s) => `<button type="button" class="swh-cform__chip${draft.status === s.k ? " is-on" : ""}" data-act="asset-status" data-val="${s.k}">${s.l}</button>`).join("");

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑装备" : "添加装备"}</div>
        <div class="swh-modal__sub">自动计算服役天数、日均折旧成本与保修到期</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-cform">
    <div class="swh-cform__field"><span>分类</span><div class="swh-cform__chips">${catBtns}</div></div>
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>装备名称</span><input type="text" data-ast-f="name" value="${esc(draft.name)}" maxlength="48" placeholder="如：MacBook Pro M4"></label>
        <label class="swh-cform__field"><span>购入价格（元）</span><input type="number" step="0.01" min="0" data-ast-f="price" value="${esc(draft.price)}" placeholder="如：12999"></label>
    </div>
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>购入日期</span><input type="date" data-ast-f="buyDate" value="${esc(draft.buyDate)}"></label>
        <label class="swh-cform__field"><span>保修期（月，0 表示无）</span><input type="number" min="0" max="240" data-ast-f="warrantyMonths" value="${esc(draft.warrantyMonths)}"></label>
    </div>
    <div class="swh-cform__field"><span>当前状态</span><div class="swh-cform__chips">${stBtns}</div></div>
    <div class="swh-cform__row2 swh-cform__resale${draft.status === "active" ? " is-hide" : ""}" data-ast-resale>
        <label class="swh-cform__field"><span>二手回血价（元）</span><input type="number" step="0.01" min="0" data-ast-f="resalePrice" value="${esc(draft.resalePrice || "")}" placeholder="已出闲置时填写"></label>
        <label class="swh-cform__field"><span>退役 / 售出日期</span><input type="date" data-ast-f="endDate" value="${esc(draft.endDate || today)}"></label>
    </div>
    <label class="swh-cform__field"><span>备注（可选）</span><input type="text" data-ast-f="note" value="${esc(draft.note)}" maxlength="120" placeholder="渠道、配置、序列号等"></label>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="asset-del" data-id="${esc(draft.id)}">删除</button>` : `<span class="swh-modal__hint">数据保存在本地 assets.json</span>`}
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="asset-save">保存</button>
    </div>
</div>`, "swh-modal__box--md", "asset");
    }

    saveAssetFromModal() {
        const box = this.modalEl;
        if (!box || !this._assetDraft) return;
        const val = (k) => {
            const el = box.querySelector(`[data-ast-f="${k}"]`);
            return el ? String(el.value || "").trim() : "";
        };
        const name = val("name");
        if (!name) { showMessage("请填写装备名称", 2000, "error"); return; }
        const status = this._assetDraft.status || "active";
        const item = {
            id: this._assetDraft.id,
            name: name.slice(0, 48),
            category: this._assetDraft.category || "other",
            price: Math.max(0, Number(val("price")) || 0),
            buyDate: /^\d{4}-\d{2}-\d{2}$/.test(val("buyDate")) ? val("buyDate") : fmtDateKey(new Date()),
            warrantyMonths: Math.max(0, Math.min(240, Number(val("warrantyMonths")) || 0)),
            status,
            resalePrice: status === "sold" ? Math.max(0, Number(val("resalePrice")) || 0) : 0,
            endDate: status !== "active" && /^\d{4}-\d{2}-\d{2}$/.test(val("endDate")) ? val("endDate") : "",
            note: val("note").slice(0, 120)
        };
        const data = this.assetsData();
        const idx = data.items.findIndex((x) => x.id === item.id);
        if (idx >= 0) data.items[idx] = item;
        else data.items.unshift(item);
        this.plugin.saveAssets();
        this.closeModal();
        this.render();
        showMessage(this._assetDraft.editing ? "装备已更新" : "装备已添加", 1800, "info");
    }

    deleteAsset(id) {
        const data = this.assetsData();
        data.items = (data.items || []).filter((x) => x.id !== id);
        this.plugin.saveAssets();
        this.closeModal();
        this.render();
        showMessage("已删除装备", 1800, "info");
    }

    /* ---------------- 影音墙（电影 / 剧集 · 豆瓣联动） ---------------- */

    moviesData() {
        if (!this.plugin.movies) this.plugin.movies = defaultMoviesData();
        return this.plugin.movies;
    }

    moviesUI() {
        if (!this.ui.movies) this.ui.movies = { status: "all", type: "all", sort: "updated", q: "" };
        return this.ui.movies;
    }

    moviesSummary() {
        const items = this.moviesData().items || [];
        let watching = 0, want = 0, watched = 0, movies = 0, tvs = 0;
        for (const it of items) {
            if (it.status === "watching") watching++;
            else if (it.status === "watched") watched++;
            else want++;
            if (it.type === "tv") tvs++;
            else movies++;
        }
        return { total: items.length, watching, want, watched, movies, tvs };
    }

    moviesSubText() {
        const s = this.moviesSummary();
        if (!s.total) return "电影与剧集海报墙 · 支持豆瓣搜索与链接导入";
        const parts = [];
        if (s.watching) parts.push(`在看 ${s.watching}`);
        if (s.want) parts.push(`想看 ${s.want}`);
        if (s.watched) parts.push(`已看 ${s.watched}`);
        return `共 ${s.total} 部（${parts.join(" · ")}）`;
    }

    movieFilteredItems(useSearch) {
        const ui = this.moviesUI();
        const items = (this.moviesData().items || []).slice();
        const q = useSearch ? String(ui.q || "").trim().toLowerCase() : "";
        const list = items.filter((it) => {
            if (ui.status !== "all" && it.status !== ui.status) return false;
            if (ui.type !== "all" && it.type !== ui.type) return false;
            if (q) {
                const hay = `${it.title} ${it.originalTitle} ${it.year} ${it.genres} ${it.note}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        const sort = ui.sort || "updated";
        if (sort === "douban") {
            list.sort((a, b) => (b.doubanScore || 0) - (a.doubanScore || 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
        } else if (sort === "my") {
            list.sort((a, b) => (b.myRating || 0) - (a.myRating || 0) || (b.doubanScore || 0) - (a.doubanScore || 0));
        } else if (sort === "year") {
            list.sort((a, b) => String(b.year || "").localeCompare(String(a.year || "")) || (b.updatedAt || 0) - (a.updatedAt || 0));
        } else {
            const stRank = { watching: 0, want: 1, watched: 2 };
            list.sort((a, b) => {
                if (ui.status === "all") {
                    const ra = stRank[a.status] ?? 9;
                    const rb = stRank[b.status] ?? 9;
                    if (ra !== rb) return ra - rb;
                }
                return (b.updatedAt || 0) - (a.updatedAt || 0);
            });
        }
        return list;
    }

    moviePosterTileHTML(it) {
        const hue = moviePosterHue(it.title);
        const stLabel = it.status === "watching" ? "在看" : (it.status === "watched" ? "已看" : "想看");
        const isTv = it.type === "tv";
        const epPct = isTv && it.epTotal > 0 ? Math.min(100, Math.round((it.epCur / it.epTotal) * 100)) : 0;
        const stars = it.myRating > 0 ? "★".repeat(it.myRating) : "";
        const tipParts = [it.title];
        if (it.year) tipParts.push(it.year);
        if (it.doubanScore) tipParts.push(`豆瓣 ${it.doubanScore.toFixed(1)}`);
        if (isTv && (it.epCur || it.epTotal)) tipParts.push(`第 ${it.epCur}${it.epTotal ? `/${it.epTotal}` : ""} 集`);
        if (it.note) tipParts.push(it.note);
        return `
<div class="swh-movcard swh-movcard--${esc(it.status)}" data-act="mov-detail" data-id="${esc(it.id)}" role="button" tabindex="0" title="${esc(tipParts.join(" · "))}">
    <div class="swh-movcard__poster" style="--mov-hue:${hue}">
        <div class="swh-mov__ph" aria-hidden="true">
            <span class="swh-mov__phico">${ICON.film}</span>
            <span class="swh-mov__phtitle">${esc(it.title)}</span>
            ${it.year ? `<span class="swh-mov__phyear">${esc(it.year)}</span>` : ""}
        </div>
        ${it.poster ? `<img class="swh-mov__img" src="${esc(it.poster)}" alt="${esc(it.title)}" referrerpolicy="no-referrer" loading="lazy">` : ""}
        <div class="swh-movcard__top">
            ${it.doubanScore ? `<span class="swh-movcard__score" title="豆瓣评分"><i>豆</i>${it.doubanScore.toFixed(1)}</span>` : `<span></span>`}
            <span class="swh-movcard__badge is-${esc(it.status)}">${isTv && it.status !== "watching" ? "剧集" : stLabel}</span>
        </div>
        <div class="swh-movcard__scrim">
            <div class="swh-movcard__title">${esc(it.title)}</div>
            <div class="swh-movcard__meta">
                ${it.year ? `<span>${esc(it.year)}</span>` : ""}
                ${isTv ? `<span>剧集</span>` : ""}
                ${stars ? `<span class="swh-movcard__stars">${stars}</span>` : ""}
            </div>
            ${isTv && it.status === "watching" ? `
            <div class="swh-movcard__ep">
                <span class="swh-movcard__eptx">${it.epTotal ? `${it.epCur}/${it.epTotal}集` : `第${it.epCur}集`}</span>
                <button type="button" class="swh-movcard__epbtn" data-act="mov-ep-inc" data-id="${esc(it.id)}" title="进度 +1 集">+1</button>
            </div>
            ${it.epTotal > 0 ? `<div class="swh-movcard__bar"><i style="width:${epPct}%"></i></div>` : ""}` : ""}
        </div>
    </div>
</div>`;
    }

    cardMoviesHTML() {
        const ui = this.moviesUI();
        const s = this.moviesSummary();
        const allFiltered = this.movieFilteredItems(false);
        const isWide = (this.plugin.config.wideCards || []).includes("movies");
        const limit = isWide ? 14 : 8;
        const shown = allFiltered.slice(0, limit);
        const tabs = [
            { k: "all", l: "全部", n: s.total },
            { k: "watching", l: "在看", n: s.watching },
            { k: "want", l: "想看", n: s.want },
            { k: "watched", l: "已看", n: s.watched }
        ];
        const filterBar = s.total ? `
<div class="swh-movbar">
    <div class="swh-movbar__pills">
        ${tabs.map((t) => `<button type="button" class="swh-movpill${ui.status === t.k ? " is-on" : ""}" data-act="mov-status-filter" data-val="${t.k}">${t.l}${t.n ? `<i>${t.n}</i>` : ""}</button>`).join("")}
    </div>
    <div class="swh-movbar__types">
        ${[{ k: "all", l: "全部" }, { k: "movie", l: "电影" }, { k: "tv", l: "剧集" }].map((tp) => `<button type="button" class="swh-movtype${ui.type === tp.k ? " is-on" : ""}" data-act="mov-type-filter" data-val="${tp.k}">${tp.l}</button>`).join("")}
    </div>
</div>` : "";
        let body = "";
        if (!s.total) {
            body = `
<div class="swh-emptybox">
    <div class="swh-emptybox__tx"><b>还没有收藏电影或剧集</b><span>支持搜片名或粘贴豆瓣链接一键导入海报与评分</span></div>
    <button type="button" class="swh-btn swh-btn--mini" data-act="mov-add">${ICON.plus}<span>豆瓣导入</span></button>
</div>`;
        } else if (!shown.length) {
            body = `${filterBar}<div class="swh-movempty">当前筛选下还没有影片</div>`;
        } else {
            body = `${filterBar}<div class="swh-movwall">${shown.map((it) => this.moviePosterTileHTML(it)).join("")}</div>${allFiltered.length > limit ? `<button type="button" class="swh-movmore" data-act="mov-open-page">查看全部 ${allFiltered.length} 部作品 →</button>` : ""}`;
        }
        return `
<section class="swh-card" data-card="movies">
    <div class="swh-card__head">
        ${this.gripHTML("movies")}
        <span class="swh-card__ico">${ICON.film}</span>
        <div class="swh-card__titles"><span class="swh-card__title">影视库</span><span class="swh-card__sub">${esc(this.moviesSubText())}</span></div>
        <div class="swh-card__ops">
            <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="mov-open-page">全部</button>
            <button type="button" class="swh-btn swh-btn--mini" data-act="mov-add">${ICON.plus}<span>添加</span></button>
        </div>
    </div>
    ${body}
</section>`;
    }

    moviesPageListHTML() {
        const list = this.movieFilteredItems(true);
        if (!list.length) {
            return `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>没有找到匹配的电影或剧集</b><span>试试切换筛选条件，或直接从豆瓣搜索导入</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="mov-add">${ICON.plus}<span>豆瓣导入</span></button>
            </div>`;
        }
        return `<div class="swh-movwall swh-movwall--page">${list.map((it) => this.moviePosterTileHTML(it)).join("")}</div>`;
    }

    moviesPageHTML() {
        const ui = this.moviesUI();
        const s = this.moviesSummary();
        const sortLabel = ui.sort === "douban" ? "按豆瓣评分" : (ui.sort === "my" ? "按我的评分" : (ui.sort === "year" ? "按年份" : "按最近更新"));
        const stTabs = [
            { k: "all", l: `全部 ${s.total}` },
            { k: "watching", l: `在看 ${s.watching}` },
            { k: "want", l: `想看 ${s.want}` },
            { k: "watched", l: `已看 ${s.watched}` }
        ];
        return `
<div class="swh-page swh-moviespage">
    <div class="swh-movpage__bar">
        <div class="swh-movbar__pills">
            ${stTabs.map((t) => `<button type="button" class="swh-movpill${ui.status === t.k ? " is-on" : ""}" data-act="mov-status-filter" data-val="${t.k}">${t.l}</button>`).join("")}
        </div>
        <div class="swh-movbar__types">
            ${[{ k: "all", l: "全部" }, { k: "movie", l: "电影" }, { k: "tv", l: "剧集" }].map((tp) => `<button type="button" class="swh-movtype${ui.type === tp.k ? " is-on" : ""}" data-act="mov-type-filter" data-val="${tp.k}">${tp.l}</button>`).join("")}
        </div>
        <div class="swh-movpage__right">
            <input type="search" class="swh-movpage__q" data-mov-q value="${esc(ui.q || "")}" placeholder="筛选片名、类型或短评...">
            <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="mov-sort">${sortLabel}</button>
            <button type="button" class="swh-btn swh-btn--mini" data-act="mov-add">${ICON.plus}<span>豆瓣导入</span></button>
        </div>
    </div>
    <div data-mov-list>${this.moviesPageListHTML()}</div>
</div>`;
    }

    refreshMoviesPage() {
        if (!this.el || this.page !== "movies") return;
        const wrap = this.el.querySelector("[data-mov-list]");
        if (wrap) wrap.innerHTML = this.moviesPageListHTML();
    }

    openMovieDetailModal(id) {
        const it = (this.moviesData().items || []).find((x) => x.id === id);
        if (!it) return;
        const hue = moviePosterHue(it.title);
        const isTv = it.type === "tv";
        const epPct = isTv && it.epTotal > 0 ? Math.min(100, Math.round((it.epCur / it.epTotal) * 100)) : 0;
        const statusBtns = MOVIE_STATUS_LIST.map((s) => `<button type="button" class="swh-cform__chip${it.status === s.key ? " is-on" : ""}" data-act="mov-quick-status" data-id="${esc(it.id)}" data-val="${s.key}">${s.label}</button>`).join("");
        const starsBtns = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="swh-movstar${it.myRating >= n ? " is-on" : ""}" data-act="mov-quick-rate" data-id="${esc(it.id)}" data-val="${n}" title="${n} 星">${it.myRating >= n ? ICON.starFill : ICON.star}</button>`).join("");

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${esc(it.title)}</div>
        <div class="swh-modal__sub">${esc([it.originalTitle, it.year, isTv ? "剧集" : "电影", it.genres].filter(Boolean).join(" · ") || "影视详情")}</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-movdetail">
    <div class="swh-movdetail__poster" style="--mov-hue:${hue}">
        <div class="swh-mov__ph" aria-hidden="true">
            <span class="swh-mov__phico">${ICON.film}</span>
            <span class="swh-mov__phtitle">${esc(it.title)}</span>
        </div>
        ${it.poster ? `<img class="swh-mov__img" src="${esc(it.poster)}" alt="${esc(it.title)}" referrerpolicy="no-referrer">` : ""}
    </div>
    <div class="swh-movdetail__info">
        <div class="swh-movdetail__scores">
            ${it.doubanScore ? `<span class="swh-movdetail__dbscore">豆瓣 <b>${it.doubanScore.toFixed(1)}</b></span>` : `<span class="swh-movdetail__dbscore is-none">暂无豆瓣评分</span>`}
            ${it.doubanUrl ? `<button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="mov-open-db" data-url="${esc(it.doubanUrl)}">${ICON.external}<span>豆瓣主页</span></button>` : ""}
            ${it.doubanId ? `<button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="mov-sync-db" data-id="${esc(it.id)}" title="从豆瓣重新同步评分、海报、集数与高赞短评">${ICON.refresh}<span>同步</span></button>` : ""}
        </div>
        <div class="swh-movdetail__row">
            <span class="swh-movdetail__lbl">观影状态</span>
            <div class="swh-cform__chips">${statusBtns}</div>
        </div>
        <div class="swh-movdetail__row">
            <span class="swh-movdetail__lbl">我的评分</span>
            <div class="swh-movstars">${starsBtns}${it.myRating ? `<span class="swh-movstars__tx">${it.myRating} / 5</span>` : `<span class="swh-movstars__tx">未打分</span>`}</div>
        </div>
        ${isTv ? `
        <div class="swh-movdetail__row">
            <span class="swh-movdetail__lbl">追剧进度</span>
            <div class="swh-movdetail__ep">
                <button type="button" class="swh-btn swh-btn--mini swh-btn--ghost" data-act="mov-ep-dec" data-id="${esc(it.id)}">−1 集</button>
                <span class="swh-movdetail__eptx">第 <b>${it.epCur}</b>${it.epTotal ? ` / ${it.epTotal}` : ""} 集</span>
                <button type="button" class="swh-btn swh-btn--mini" data-act="mov-ep-inc" data-id="${esc(it.id)}">+1 集</button>
            </div>
            ${it.epTotal > 0 ? `<div class="swh-movdetail__bar"><i style="width:${epPct}%"></i></div>` : ""}
        </div>` : ""}
        <div class="swh-movdetail__row">
            <div class="swh-movdetail__lblrow">
                <span class="swh-movdetail__lbl">短评 / 笔记</span>
                ${it.doubanId && !it.doubanComment ? `<button type="button" class="swh-movdetail__dbpull" data-act="mov-sync-db" data-id="${esc(it.id)}">摘取豆瓣高赞短评</button>` : ""}
            </div>
            ${it.note ? `<div class="swh-movdetail__note">${esc(it.note)}</div>` : ""}
            ${it.doubanComment ? `
            <div class="swh-movdetail__dbcmt">
                <div class="swh-movdetail__dbcmt-head">
                    <span class="swh-movdetail__dbcmt-tag">豆瓣高赞短评</span>
                    ${it.doubanCommentAuthor ? `<span class="swh-movdetail__dbcmt-author">${esc(it.doubanCommentAuthor)}</span>` : ""}
                    ${it.doubanCommentVotes > 0 ? `<span class="swh-movdetail__dbcmt-votes">👍 ${it.doubanCommentVotes}</span>` : ""}
                </div>
                <div class="swh-movdetail__dbcmt-body">${esc(it.doubanComment)}</div>
            </div>` : ""}
            ${!it.note && !it.doubanComment ? `<div class="swh-movdetail__note"><span class="is-empty">还没有写短评，点下方「编辑」补充${it.doubanId ? "，或点击上方摘取豆瓣热评" : ""}</span></div>` : ""}
        </div>
    </div>
</div>
<div class="swh-modal__foot">
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="mov-doc" data-id="${esc(it.id)}">${ICON.note}<span>${it.docId ? "打开影评文档" : "新建影评文档"}</span></button>
        <button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="mov-del" data-id="${esc(it.id)}">删除</button>
    </div>
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="mov-edit" data-id="${esc(it.id)}">编辑</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="modal-close">完成</button>
    </div>
</div>`, "swh-modal__box--md", "movie-detail");
    }

    openMovieModal(id) {
        const data = this.moviesData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const draft = existing
            ? Object.assign({}, existing)
            : {
                id: uid("mov"), title: "", originalTitle: "", type: "movie", status: "want",
                year: "", genres: "", poster: "", doubanId: "", doubanUrl: "",
                doubanScore: "", myRating: 0, epCur: 0, epTotal: 0, note: "", docId: ""
            };
        this._movDraft = {
            id: draft.id,
            editing,
            type: draft.type,
            status: draft.status,
            myRating: draft.myRating || 0,
            doubanComment: draft.doubanComment || "",
            doubanCommentAuthor: draft.doubanCommentAuthor || "",
            doubanCommentVotes: draft.doubanCommentVotes || 0,
            docId: draft.docId || "",
            results: []
        };
        const typeBtns = MOVIE_TYPE_LIST.map((t) => `<button type="button" class="swh-cform__chip${draft.type === t.key ? " is-on" : ""}" data-act="mov-form-type" data-val="${t.key}">${t.label}</button>`).join("");
        const stBtns = MOVIE_STATUS_LIST.map((s) => `<button type="button" class="swh-cform__chip${draft.status === s.key ? " is-on" : ""}" data-act="mov-form-status" data-val="${s.key}">${s.label}</button>`).join("");
        const starBtns = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="swh-movstar${(draft.myRating || 0) >= n ? " is-on" : ""}" data-act="mov-form-rate" data-val="${n}" title="${n} 星">${(draft.myRating || 0) >= n ? ICON.starFill : ICON.star}</button>`).join("");

        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑影片" : "添加电影 / 剧集"}</div>
        <div class="swh-modal__sub">搜片名或粘贴豆瓣链接，自动抓取海报、评分、类型与集数</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-movdb">
    <div class="swh-movdb__bar">
        <input type="text" class="swh-movdb__in" data-mov-dbq placeholder="搜豆瓣片名（如：星际穿越），或粘贴豆瓣链接 / ID..." autocomplete="off">
        <button type="button" class="swh-btn swh-btn--mini swh-btn--primary" data-act="mov-db-search">${ICON.search}<span>豆瓣抓取</span></button>
    </div>
    <div class="swh-movdb__msg" data-mov-dbmsg></div>
    <div class="swh-movdb__list" data-mov-dblist></div>
</div>
<div class="swh-cform">
    <div class="swh-cform__row2">
        <div class="swh-cform__field"><span>类型</span><div class="swh-cform__chips">${typeBtns}</div></div>
        <div class="swh-cform__field"><span>状态</span><div class="swh-cform__chips">${stBtns}</div></div>
    </div>
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>中文片名</span><input type="text" data-mov-f="title" value="${esc(draft.title)}" maxlength="80" placeholder="如：千与千寻"></label>
        <label class="swh-cform__field"><span>原名 / 副标题（可选）</span><input type="text" data-mov-f="originalTitle" value="${esc(draft.originalTitle)}" maxlength="100" placeholder="如：Spirited Away"></label>
    </div>
    <div class="swh-cform__row3">
        <label class="swh-cform__field"><span>年份</span><input type="text" data-mov-f="year" value="${esc(draft.year)}" maxlength="4" placeholder="2024"></label>
        <label class="swh-cform__field"><span>豆瓣评分</span><input type="number" step="0.1" min="0" max="10" data-mov-f="doubanScore" value="${draft.doubanScore ? esc(draft.doubanScore) : ""}" placeholder="如：9.4"></label>
        <div class="swh-cform__field"><span>我的评分</span><div class="swh-movstars swh-movstars--form" data-mov-stars>${starBtns}</div></div>
    </div>
    <div class="swh-cform__row2${draft.type === "tv" ? "" : " is-hide"}" data-mov-eprow>
        <label class="swh-cform__field"><span>已看集数</span><input type="number" min="0" max="9999" data-mov-f="epCur" value="${esc(draft.epCur || 0)}"></label>
        <label class="swh-cform__field"><span>总集数（0 表示未知）</span><input type="number" min="0" max="9999" data-mov-f="epTotal" value="${esc(draft.epTotal || 0)}"></label>
    </div>
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>类型标签</span><input type="text" data-mov-f="genres" value="${esc(draft.genres)}" maxlength="60" placeholder="剧情 / 科幻 / 悬疑"></label>
        <label class="swh-cform__field"><span>豆瓣链接（可选）</span><input type="text" data-mov-f="doubanUrl" value="${esc(draft.doubanUrl)}" placeholder="https://movie.douban.com/subject/..."></label>
    </div>
    <label class="swh-cform__field"><span>海报图片地址</span><input type="text" data-mov-f="poster" value="${esc(draft.poster)}" placeholder="豆瓣抓取自动填入，也可贴任意图片链接"></label>
    <label class="swh-cform__field"><span>短评 / 观后感（可选）</span><input type="text" data-mov-f="note" value="${esc(draft.note)}" maxlength="300" placeholder="记录一句印象深刻的台词或观影感受"></label>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="mov-del" data-id="${esc(draft.id)}">删除</button>` : `<span class="swh-modal__hint">数据保存在本地 movies.json</span>`}
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="mov-save">保存</button>
    </div>
</div>`, "swh-modal__box--md", "movie-form");
    }

    fillMovieModalFields(info) {
        const box = this.modalEl;
        if (!box || !info) return;
        const set = (k, v) => {
            if (v === undefined || v === null || v === "") return;
            const el = box.querySelector(`[data-mov-f="${k}"]`);
            if (el) el.value = String(v);
        };
        set("title", info.title);
        set("originalTitle", info.originalTitle);
        set("year", info.year);
        set("genres", info.genres);
        set("poster", info.poster);
        set("doubanUrl", info.doubanUrl);
        if (info.doubanScore) set("doubanScore", info.doubanScore);
        if (info.epTotal) set("epTotal", info.epTotal);
        if (info.doubanComment && this._movDraft) {
            this._movDraft.doubanComment = String(info.doubanComment).trim().slice(0, 400);
            this._movDraft.doubanCommentAuthor = String(info.doubanCommentAuthor || "").trim().slice(0, 60);
            this._movDraft.doubanCommentVotes = Math.max(0, Math.round(Number(info.doubanCommentVotes) || 0));
        }
        if (info.type && this._movDraft) {
            this._movDraft.type = info.type === "tv" ? "tv" : "movie";
            box.querySelectorAll('[data-act="mov-form-type"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === this._movDraft.type));
            const epRow = box.querySelector("[data-mov-eprow]");
            if (epRow) epRow.classList.toggle("is-hide", this._movDraft.type !== "tv");
        }
    }

    loadDoubanSearchThumbs(box, items) {
        items.forEach((it, i) => {
            if (!it || !it.poster) return;
            doubanPosterToDataUrl(it.poster).then((dataUrl) => {
                if (!dataUrl || !this.modalEl || this.modalEl !== box) return;
                const wrap = box.querySelector(`[data-db-thumb="${i}"]`);
                if (!wrap) return;
                let img = wrap.querySelector("img");
                if (!img) {
                    img = document.createElement("img");
                    img.className = "swh-mov__img";
                    img.alt = "";
                    wrap.appendChild(img);
                }
                img.classList.remove("is-bad");
                img.src = dataUrl;
            }).catch(() => {});
        });
    }

    async searchDoubanInModal() {
        const box = this.modalEl;
        if (!box || !this._movDraft) return;
        const inp = box.querySelector("[data-mov-dbq]");
        const msg = box.querySelector("[data-mov-dbmsg]");
        const listEl = box.querySelector("[data-mov-dblist]");
        const q = inp ? String(inp.value || "").trim() : "";
        if (!q) {
            if (msg) msg.textContent = "请输入片名，或粘贴豆瓣电影链接 / ID";
            return;
        }
        if (msg) msg.textContent = "正在从豆瓣获取信息...";
        if (listEl) listEl.innerHTML = "";
        try {
            const items = await doubanSearch(q);
            if (!this.modalEl || this.modalEl !== box) return;
            this._movDraft.results = items;
            if (!items.length) {
                if (msg) msg.textContent = "豆瓣没有找到相关条目，可换关键词或手动填写";
                return;
            }
            if (items.length === 1 && parseDoubanId(q)) {
                const one = items[0];
                this.fillMovieModalFields(one);
                if (msg) msg.textContent = `已导入「${one.title}」${one.doubanScore ? `（豆瓣 ${one.doubanScore.toFixed(1)}）` : ""}，正在保存海报到本地...`;
                if (one.poster) {
                    const cached = await cacheMoviePoster(one.poster, one.doubanId || this._movDraft.id);
                    if (this.modalEl === box && cached) {
                        const pEl = box.querySelector('[data-mov-f="poster"]');
                        if (pEl) pEl.value = cached;
                        if (msg) msg.textContent = `已从豆瓣导入「${one.title}」${one.doubanScore ? ` · 豆瓣 ${one.doubanScore.toFixed(1)}` : ""} · 海报已缓存本地`;
                    }
                }
                return;
            }
            if (msg) msg.textContent = `找到 ${items.length} 条豆瓣结果，点击即可自动填入海报与评分：`;
            if (listEl) {
                listEl.innerHTML = items.map((it, i) => `
<button type="button" class="swh-movdb__item" data-act="mov-db-pick" data-idx="${i}">
    <span class="swh-movdb__thumb" data-db-thumb="${i}" style="--mov-hue:${moviePosterHue(it.title)}">
        ${ICON.film}
    </span>
    <span class="swh-movdb__meta">
        <b>${esc(it.title)}</b>
        <i>${esc([it.year, it.type === "tv" ? "剧集" : "电影", it.originalTitle].filter(Boolean).join(" · "))}</i>
    </span>
    <span class="swh-movdb__use">填入</span>
</button>`).join("");
                this.loadDoubanSearchThumbs(box, items);
            }
        } catch (err) {
            if (msg) msg.textContent = (err && err.message) ? err.message : "豆瓣抓取失败，请稍后重试或手动填写";
        }
    }

    async pickDoubanResult(idx) {
        const box = this.modalEl;
        if (!box || !this._movDraft) return;
        const item = (this._movDraft.results || [])[idx];
        if (!item) return;
        this.fillMovieModalFields(item);
        const msg = box.querySelector("[data-mov-dbmsg]");
        const listEl = box.querySelector("[data-mov-dblist]");
        if (listEl) listEl.innerHTML = "";
        if (msg) msg.textContent = `已填入「${item.title}」，正在同步豆瓣评分并缓存海报到本地...`;
        let posterUrl = item.poster || "";
        let finalTitle = item.title;
        let finalScore = item.doubanScore || 0;
        let finalEp = item.epTotal || 0;
        if (item.doubanId) {
            try {
                const detail = await doubanFetchSubject(item.doubanId);
                if (!this.modalEl || this.modalEl !== box) return;
                this.fillMovieModalFields(detail);
                if (detail.poster) posterUrl = detail.poster;
                if (detail.title) finalTitle = detail.title;
                if (detail.doubanScore) finalScore = detail.doubanScore;
                if (detail.epTotal) finalEp = detail.epTotal;
            } catch (e) { /* keep suggest fields */ }
        }
        if (posterUrl) {
            const cached = await cacheMoviePoster(posterUrl, item.doubanId || this._movDraft.id);
            if (this.modalEl === box && cached) {
                const pEl = box.querySelector('[data-mov-f="poster"]');
                if (pEl) pEl.value = cached;
            }
        }
        if (msg && this.modalEl === box) {
            msg.textContent = `已同步「${finalTitle}」${finalScore ? ` · 豆瓣 ${finalScore.toFixed(1)}` : ""}${finalEp ? ` · 共 ${finalEp} 集` : ""} · 海报已缓存本地`;
        }
    }

    async refreshMovieFromDouban(id) {
        const data = this.moviesData();
        const it = (data.items || []).find((x) => x.id === id);
        if (!it || !it.doubanId) return;
        showMessage("正在同步豆瓣评分、海报与高赞短评...", 1800, "info");
        try {
            const detail = await doubanFetchSubject(it.doubanId);
            if (detail.poster) it.poster = await cacheMoviePoster(detail.poster, it.doubanId || it.id);
            if (detail.doubanScore) it.doubanScore = detail.doubanScore;
            if (detail.genres) it.genres = detail.genres;
            if (detail.year) it.year = detail.year;
            if (detail.epTotal) {
                it.epTotal = detail.epTotal;
                if (detail.epTotal > 1) it.type = "tv";
            }
            if (detail.originalTitle && !it.originalTitle) it.originalTitle = detail.originalTitle;
            if (detail.doubanComment) {
                it.doubanComment = detail.doubanComment;
                it.doubanCommentAuthor = detail.doubanCommentAuthor || "";
                it.doubanCommentVotes = detail.doubanCommentVotes || 0;
            }
            it.updatedAt = Date.now();
            this.plugin.saveMovies();
            this.refreshAllMoviesViews(null);
            if (this.modalEl && this._modalKey === "movie-detail") this.openMovieDetailModal(id);
            showMessage(`已同步「${it.title}」${it.doubanScore ? `（豆瓣 ${it.doubanScore.toFixed(1)}）` : ""}${it.doubanComment ? " · 已摘取高赞短评" : ""}`, 2200, "info");
        } catch (err) {
            showMessage((err && err.message) || "同步豆瓣失败", 2600, "error");
        }
    }

    async saveMovieFromModal() {
        const box = this.modalEl;
        if (!box || !this._movDraft || this._movSaving) return;
        const val = (k) => {
            const el = box.querySelector(`[data-mov-f="${k}"]`);
            return el ? String(el.value || "").trim() : "";
        };
        const title = val("title");
        if (!title) { showMessage("请填写影片名称", 2000, "error"); return; }
        this._movSaving = true;
        try {
            const data = this.moviesData();
            const prev = (data.items || []).find((x) => x.id === this._movDraft.id);
            const type = this._movDraft.type === "tv" ? "tv" : "movie";
            const status = ["watching", "want", "watched"].includes(this._movDraft.status) ? this._movDraft.status : "want";
            const doubanUrlRaw = val("doubanUrl");
            const doubanId = parseDoubanId(doubanUrlRaw);
            const epTotal = type === "tv" ? Math.max(0, Math.min(9999, Math.round(Number(val("epTotal")) || 0))) : 0;
            const epCur = type === "tv" ? Math.max(0, Math.min(epTotal || 9999, Math.round(Number(val("epCur")) || 0))) : 0;
            const scoreNum = Number(val("doubanScore"));
            const doubanScore = Number.isFinite(scoreNum) && scoreNum > 0 ? Math.min(10, Math.round(scoreNum * 10) / 10) : 0;
            let poster = val("poster").replace(/^http:\/\//i, "https://");
            if (/^https?:\/\//i.test(poster) && /doubanio\.com/i.test(poster)) {
                poster = await cacheMoviePoster(poster, doubanId || this._movDraft.id);
            }
            const now = Date.now();
            const item = {
                id: this._movDraft.id,
                title: title.slice(0, 80),
                originalTitle: val("originalTitle").slice(0, 100),
                type,
                status,
                year: val("year").replace(/[^\d]/g, "").slice(0, 4),
                genres: val("genres").slice(0, 60),
                poster: isValidPosterUrl(poster) ? poster : "",
                doubanId,
                doubanUrl: normalizeMovieUrl(doubanUrlRaw, doubanId),
                doubanScore,
                myRating: this._movDraft.myRating || 0,
                epCur,
                epTotal,
                note: val("note").slice(0, 300),
                doubanComment: (this._movDraft.doubanComment || (prev ? prev.doubanComment : "") || "").slice(0, 400),
                doubanCommentAuthor: (this._movDraft.doubanCommentAuthor || (prev ? prev.doubanCommentAuthor : "") || "").slice(0, 60),
                doubanCommentVotes: Math.max(0, Math.round(Number(this._movDraft.doubanCommentVotes || (prev ? prev.doubanCommentVotes : 0)) || 0)),
                docId: this._movDraft.docId || (prev ? prev.docId : ""),
                addedAt: prev ? prev.addedAt : now,
                updatedAt: now
            };
            const idx = data.items.findIndex((x) => x.id === item.id);
            if (idx >= 0) data.items[idx] = item;
            else data.items.unshift(item);
            this.plugin.saveMovies();
            const wasEditing = this._movDraft.editing;
            this.closeModal();
            this.refreshAllMoviesViews(null);
            showMessage(wasEditing ? "影片已更新" : `已添加「${item.title}」`, 1800, "info");
        } finally {
            this._movSaving = false;
        }
    }

    deleteMovie(id) {
        const data = this.moviesData();
        const removed = (data.items || []).find((x) => x.id === id);
        data.items = (data.items || []).filter((x) => x.id !== id);
        this.plugin.saveMovies();
        /* 若该影片使用本地缓存海报且无其他条目引用，顺手清理孤立图片文件 */
        if (removed && removed.poster && removed.poster.startsWith(MOVIE_POSTER_PREFIX + "/")) {
            const stillUsed = data.items.some((x) => x.poster === removed.poster);
            if (!stillUsed) {
                const fname = removed.poster.slice(MOVIE_POSTER_PREFIX.length + 1);
                if (fname && !fname.includes("/") && !fname.includes("..")) {
                    post("/api/file/removeFile", { path: `${MOVIE_POSTER_DIR}/${fname}` }).catch(() => {});
                }
            }
        }
        this.closeModal();
        this.refreshAllMoviesViews(null);
        showMessage("已从影视库移除", 1800, "info");
    }

    refreshAllMoviesViews(inPlaceEpItem) {
        const hubs = (this.plugin && this.plugin.hubs) ? this.plugin.hubs : [this];
        hubs.forEach((h) => {
            if (h && !h.detached && typeof h.refreshMoviesView === "function") {
                h.refreshMoviesView(inPlaceEpItem);
            }
        });
    }

    refreshMoviesView(inPlaceEpItem) {
        if (!this.el) return;
        if (inPlaceEpItem) {
            const tile = this.el.querySelector(`.swh-movcard[data-id="${inPlaceEpItem.id}"]`);
            if (tile) {
                const tx = tile.querySelector(".swh-movcard__eptx");
                if (tx) tx.textContent = inPlaceEpItem.epTotal ? `${inPlaceEpItem.epCur}/${inPlaceEpItem.epTotal}集` : `第${inPlaceEpItem.epCur}集`;
                const bar = tile.querySelector(".swh-movcard__bar i");
                if (bar && inPlaceEpItem.epTotal > 0) {
                    bar.style.width = `${Math.min(100, Math.round((inPlaceEpItem.epCur / inPlaceEpItem.epTotal) * 100))}%`;
                }
                const tipParts = [inPlaceEpItem.title];
                if (inPlaceEpItem.year) tipParts.push(inPlaceEpItem.year);
                if (inPlaceEpItem.doubanScore) tipParts.push(`豆瓣 ${inPlaceEpItem.doubanScore.toFixed(1)}`);
                if (inPlaceEpItem.type === "tv" && (inPlaceEpItem.epCur || inPlaceEpItem.epTotal)) {
                    tipParts.push(`第 ${inPlaceEpItem.epCur}${inPlaceEpItem.epTotal ? `/${inPlaceEpItem.epTotal}` : ""} 集`);
                }
                if (inPlaceEpItem.note) tipParts.push(inPlaceEpItem.note);
                tile.title = tipParts.join(" · ");
                return;
            }
        }
        const body = this.el.querySelector(".swh-body");
        const prevScroll = body ? body.scrollTop : 0;
        if (this.page === "home") {
            const card = this.el.querySelector('section.swh-card[data-card="movies"]');
            if (card) {
                const tmp = document.createElement("div");
                tmp.innerHTML = this.cardMoviesHTML();
                const fresh = tmp.firstElementChild;
                if (fresh) {
                    card.innerHTML = fresh.innerHTML;
                    if (typeof this.layoutCardsMasonry === "function") this.layoutCardsMasonry();
                    if (body) body.scrollTop = prevScroll;
                    return;
                }
            }
        } else if (this.page === "movies") {
            const page = this.el.querySelector(".swh-moviespage");
            if (page) {
                const tmp = document.createElement("div");
                tmp.innerHTML = this.moviesPageHTML();
                const fresh = tmp.firstElementChild;
                if (fresh) {
                    page.innerHTML = fresh.innerHTML;
                    const sub = this.el.querySelector(".swh-panel__sub");
                    if (sub) sub.textContent = this.moviesSubText();
                    if (body) body.scrollTop = prevScroll;
                    return;
                }
            }
        }
        this.render();
        const bodyAfter = this.el.querySelector(".swh-body");
        if (bodyAfter) bodyAfter.scrollTop = prevScroll;
    }

    syncMovieDetailModal(it) {
        if (!this.modalEl || this._modalKey !== "movie-detail" || !it) return;
        const box = this.modalEl;
        box.querySelectorAll('[data-act="mov-quick-status"]').forEach((b) => {
            b.classList.toggle("is-on", b.dataset.val === it.status);
        });
        box.querySelectorAll('[data-act="mov-quick-rate"]').forEach((b) => {
            const n = Number(b.dataset.val) || 0;
            const on = (it.myRating || 0) >= n;
            b.classList.toggle("is-on", on);
            b.innerHTML = on ? ICON.starFill : ICON.star;
        });
        const stx = box.querySelector(".swh-movstars__tx");
        if (stx) stx.textContent = it.myRating ? `${it.myRating} / 5` : "未打分";
        const eptx = box.querySelector(".swh-movdetail__eptx");
        if (eptx) eptx.innerHTML = `第 <b>${it.epCur}</b>${it.epTotal ? ` / ${it.epTotal}` : ""} 集`;
        const bar = box.querySelector(".swh-movdetail__bar i");
        if (bar && it.epTotal > 0) {
            bar.style.width = `${Math.min(100, Math.round((it.epCur / it.epTotal) * 100))}%`;
        }
    }

    quickMovieStatus(id, status) {
        const it = (this.moviesData().items || []).find((x) => x.id === id);
        if (!it || !["watching", "want", "watched"].includes(status)) return;
        it.status = status;
        if (status === "watched" && it.type === "tv" && it.epTotal > 0 && it.epCur < it.epTotal) it.epCur = it.epTotal;
        it.updatedAt = Date.now();
        this.plugin.saveMovies();
        this.refreshAllMoviesViews(null);
        this.syncMovieDetailModal(it);
    }

    quickMovieRate(id, rating) {
        const it = (this.moviesData().items || []).find((x) => x.id === id);
        if (!it) return;
        const r = Math.max(0, Math.min(5, Number(rating) || 0));
        it.myRating = it.myRating === r ? 0 : r;
        it.updatedAt = Date.now();
        this.plugin.saveMovies();
        this.refreshAllMoviesViews(null);
        this.syncMovieDetailModal(it);
    }

    quickMovieEp(id, delta) {
        const it = (this.moviesData().items || []).find((x) => x.id === id);
        if (!it || it.type !== "tv") return;
        const prevStatus = it.status;
        const next = Math.max(0, (it.epCur || 0) + delta);
        it.epCur = it.epTotal > 0 ? Math.min(it.epTotal, next) : next;
        let finished = false;
        if (it.epTotal > 0 && it.epCur >= it.epTotal && it.status !== "watched") {
            it.status = "watched";
            finished = true;
        } else if (delta > 0 && it.status === "want") {
            it.status = "watching";
        }
        it.updatedAt = Date.now();
        this.plugin.saveMovies();
        /* 状态未变时只原地更新集数与进度条，避免整页重绘导致滚动条上跳 */
        this.refreshAllMoviesViews(it.status === prevStatus ? it : null);
        this.syncMovieDetailModal(it);
        if (finished) showMessage(`「${it.title}」已追完，自动标记为已看`, 2000, "info");
    }

    async openOrCreateMovieDoc(id) {
        const it = (this.moviesData().items || []).find((x) => x.id === id);
        if (!it) return;
        if (it.docId) {
            /* 校验关联文档是否仍存在；若已被用户删除则清空 docId 并重新创建 */
            let exists = true;
            try {
                const info = await post("/api/block/getBlockInfo", { id: it.docId });
                if (!info || !info.rootID) exists = false;
            } catch (e) {
                exists = false;
            }
            if (exists) {
                this.closeModal();
                this.plugin.openDoc(it.docId);
                return;
            }
            it.docId = "";
        }
        const nbs = this.plugin.notebooks && this.plugin.notebooks.length ? this.plugin.notebooks : await this.plugin.loadNotebooks();
        const box = (this.plugin.config.diaryNotebook && nbs.some((n) => n.id === this.plugin.config.diaryNotebook))
            ? this.plugin.config.diaryNotebook
            : (nbs[0] && nbs[0].id);
        if (!box) {
            showMessage("未找到可用笔记本，请先打开一个笔记本", 2600, "error");
            return;
        }
        const safeName = it.title.replace(/[\\/:*?"<>|]/g, " ").trim() || "影评笔记";
        const mdLines = [
            `# ${it.title}${it.year ? ` (${it.year})` : ""}`,
            "",
            it.poster ? `![${it.title}](${it.poster})` : "",
            `- **类型**：${it.type === "tv" ? "剧集" : "电影"}${it.genres ? ` · ${it.genres}` : ""}`,
            it.doubanScore ? `- **豆瓣评分**：${it.doubanScore.toFixed(1)}` : "",
            it.myRating ? `- **我的评分**：${"★".repeat(it.myRating)}` : "",
            it.doubanUrl ? `- **豆瓣条目**：[${it.title}](${it.doubanUrl})` : "",
            "",
            "## 观影短评",
            it.note || "（在此记录观后感、喜欢的镜头或台词…）"
        ].filter((x, i, arr) => x !== "" || (i > 0 && arr[i - 1] !== ""));
        try {
            const newId = await post("/api/filetree/createDocWithMd", {
                notebook: box,
                path: `/影音笔记/${safeName}`,
                markdown: mdLines.join("\n")
            });
            if (!newId || typeof newId !== "string") throw new Error("未返回文档 ID");
            it.docId = newId;
            it.updatedAt = Date.now();
            this.plugin.saveMovies();
            this.closeModal();
            this.refreshAllMoviesViews(null);
            this.plugin.openDoc(newId);
            showMessage(`已创建影评文档「${safeName}」`, 2000, "info");
        } catch (err) {
            showMessage("创建影评文档失败：" + ((err && err.message) || err), 3000, "error");
        }
    }

    /* ---------------- 习惯打卡 ---------------- */

    habitsData() {
        if (!this.plugin.habits || !Array.isArray(this.plugin.habits.items)) {
            this.plugin.habits = defaultHabitsData();
        }
        return this.plugin.habits;
    }

    cardHabitsHTML() {
        const items = this.habitsData().items || [];
        const week = currentWeekDays();
        const todayKey = fmtDateKey(new Date());
        const doneToday = items.filter((it) => it.logs && it.logs[todayKey]).length;
        const body = items.length ? `
<div class="swh-habitlist">
    <div class="swh-habithead">
        <span>习惯</span>
        <div class="swh-habithead__days">${week.map((d) => `<i class="${d.isToday ? "is-today" : ""}">${d.label}</i>`).join("")}</div>
    </div>
    ${items.map((it) => {
        const streak = calcHabitStreak(it.logs);
        const todayDone = !!(it.logs && it.logs[todayKey]);
        return `<div class="swh-habitrow${todayDone ? " is-today-done" : ""}">
        <div class="swh-habitrow__info" data-act="habit-edit" data-id="${esc(it.id)}" role="button" tabindex="0" title="点击编辑或删除习惯">
            <span class="swh-habitrow__ico">${renderMiniIcon(it.icon, "sparkle")}</span>
            <div class="swh-habitrow__tx">
                <b>${esc(it.name)}</b>
                <span>${streak ? `连续 ${streak} 天` : "今天开始"}</span>
            </div>
        </div>
        <div class="swh-habitrow__dots">${week.map((d) => {
            const on = !!(it.logs && it.logs[d.key]);
            return `<button type="button" class="swh-hdot${on ? " is-on" : ""}${d.isToday ? " is-today" : ""}${d.isFuture ? " is-future" : ""}" data-act="habit-toggle" data-id="${esc(it.id)}" data-date="${d.key}" title="${d.key}（周${d.label}）${on ? " · 已打卡" : " · 点击打卡"}" aria-label="${esc(it.name)} ${d.key}"${d.isFuture ? " disabled" : ""}>${on ? ICON.check : ""}</button>`;
        }).join("")}</div>
    </div>`;
    }).join("")}
</div>`
            : `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>还没有习惯</b><span>建几个每日小习惯，点亮圆点记录坚持</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="habit-add">${ICON.plus}<span>添加习惯</span></button>
            </div>`;
        return `
<section class="swh-card" data-card="habits">
    <div class="swh-card__head">
        ${this.gripHTML("habits")}
        <span class="swh-card__ico">${ICON.flame}</span>
        <div class="swh-card__titles"><span class="swh-card__title">习惯打卡</span><span class="swh-card__sub">${items.length ? `今日已完成 ${doneToday}/${items.length}` : "每日微习惯与本周打卡"}</span></div>
        <div class="swh-card__ops"><button type="button" class="swh-btn swh-btn--mini" data-act="habit-add">${ICON.plus}<span>添加</span></button></div>
    </div>
    ${body}
</section>`;
    }

    toggleHabitDay(id, dateKey) {
        const it = (this.habitsData().items || []).find((x) => x.id === id);
        if (!it || !dateKey) return;
        it.logs = it.logs || {};
        if (it.logs[dateKey]) delete it.logs[dateKey];
        else it.logs[dateKey] = true;
        this.plugin.saveHabits();
        this.render();
    }

    openHabitModal(id) {
        const data = this.habitsData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const draft = existing ? Object.assign({}, existing) : { id: uid("hab"), name: "", icon: "sparkle", logs: {} };
        this._habitDraft = { id: draft.id, editing };
        const presets = HABIT_PRESETS.map((p) => `<button type="button" class="swh-cform__chip" data-act="habit-preset" data-name="${esc(p.name)}" data-icon="${esc(p.icon)}"><span class="swh-chip-ico">${renderMiniIcon(p.icon, "sparkle")}</span><span>${esc(p.name)}</span></button>`).join("");
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑习惯" : "添加习惯"}</div>
        <div class="swh-modal__sub">选个常见预设或自定义每日微习惯</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-cform">
    ${editing ? "" : `<div class="swh-cform__field"><span>常用预设</span><div class="swh-cform__chips">${presets}</div></div>`}
    <label class="swh-cform__field"><span>习惯名称</span><input type="text" data-hab-f="name" value="${esc(draft.name)}" maxlength="32" placeholder="如：阅读 30 分钟"></label>
    <div class="swh-cform__field"><span>选择图标</span>${miniIconPickerHTML(draft.icon, "habit-icon", 'data-hab-f="icon"')}</div>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="habit-del" data-id="${esc(draft.id)}">删除</button>` : `<span class="swh-modal__hint">点击本周圆点即可打卡或补签</span>`}
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="habit-save">保存</button>
    </div>
</div>`, "swh-modal__box--sm", "habit");
    }

    saveHabitFromModal() {
        const box = this.modalEl;
        if (!box || !this._habitDraft) return;
        const val = (k) => {
            const el = box.querySelector(`[data-hab-f="${k}"]`);
            return el ? String(el.value || "").trim() : "";
        };
        const name = val("name");
        if (!name) { showMessage("请填写习惯名称", 2000, "error"); return; }
        const data = this.habitsData();
        const existing = data.items.find((x) => x.id === this._habitDraft.id);
        const item = {
            id: this._habitDraft.id,
            name: name.slice(0, 32),
            icon: val("icon").slice(0, 16) || "sparkle",
            logs: existing && existing.logs ? existing.logs : {}
        };
        const idx = data.items.findIndex((x) => x.id === item.id);
        if (idx >= 0) data.items[idx] = item;
        else data.items.push(item);
        this.plugin.saveHabits();
        this.closeModal();
        this.render();
        showMessage(this._habitDraft.editing ? "习惯已更新" : "习惯已添加", 1800, "info");
    }

    deleteHabit(id) {
        const data = this.habitsData();
        data.items = (data.items || []).filter((x) => x.id !== id);
        this.plugin.saveHabits();
        this.closeModal();
        this.render();
        showMessage("已删除习惯", 1800, "info");
    }

    /* ---------------- 倒数日 / 重要节点（右侧栏） ---------------- */

    countdownsData() {
        if (!this.plugin.countdowns || !Array.isArray(this.plugin.countdowns.items)) {
            this.plugin.countdowns = defaultCountdownsData();
        }
        return this.plugin.countdowns;
    }

    countdownsHTML() {
        const items = (this.countdownsData().items || []).map((it) => ({ it, m: calcCountdownMeta(it) }));
        items.sort((a, b) => {
            if (a.it.pinned !== b.it.pinned) return a.it.pinned ? -1 : 1;
            const aUp = a.m.diff >= 0, bUp = b.m.diff >= 0;
            if (aUp !== bUp) return aUp ? -1 : 1;
            return aUp ? (a.m.diff - b.m.diff) : (b.m.diff - a.m.diff);
        });
        const head = `
    <div class="swh-rhead">
        ${this.gripHTML("countdowns")}
        <span class="swh-rhead__ico">${ICON.hourglass}</span>
        <b class="swh-rhead__title">倒数日</b>
        <span class="swh-rhead__sub">${items.length ? `${items.length} 个节点` : "重要日子"}</span>
        <div class="swh-rhead__pills"><button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="cd-add" title="添加倒数日" aria-label="添加倒数日">${ICON.plus}</button></div>
    </div>`;
        if (!items.length) {
            return `<section class="swh-rcard" data-card="countdowns">${head}<div class="swh-cdempty" data-act="cd-add" role="button" tabindex="0">点击 ＋ 添加考试、发薪日、纪念日</div></section>`;
        }
        const top = items[0];
        const rest = items.slice(1, 5);
        const topLabel = top.m.diff === 0 ? "就是今天" : (top.m.diff > 0 ? "还有" : "已过");
        const topNum = top.m.diff === 0 ? "TODAY" : String(Math.abs(top.m.diff));
        const topUnit = top.m.diff === 0 ? "" : "天";
        const restHTML = rest.length ? `<div class="swh-cdlist">${rest.map(({ it, m }) => {
            const val = m.diff === 0 ? "今天" : (m.diff > 0 ? `${m.diff} 天` : `已过 ${Math.abs(m.diff)} 天`);
            return `<div class="swh-cdrow" data-act="cd-edit" data-id="${esc(it.id)}" role="button" tabindex="0" title="${esc(it.title)} · ${esc(m.targetKey)}${it.note ? ` · ${esc(it.note)}` : ""}">
        <span class="swh-cdrow__title">${esc(it.title)}${m.repeatLabel ? `<i>${m.repeatLabel}</i>` : ""}</span>
        <span class="swh-cdrow__date">${esc(m.targetKey.slice(5))}</span>
        <b class="swh-cdrow__num${m.diff === 0 ? " is-today" : (m.diff < 0 ? " is-past" : "")}">${val}</b>
    </div>`;
        }).join("")}</div>` : "";
        return `
<section class="swh-rcard" data-card="countdowns">
    ${head}
    <div class="swh-cdspot" data-act="cd-edit" data-id="${esc(top.it.id)}" role="button" tabindex="0" title="点击编辑或置顶切换">
        <div class="swh-cdspot__top">
            <div class="swh-cdspot__tx">
                <b>${esc(top.it.title)}</b>
                <span>${esc(top.m.targetKey)}${top.m.repeatLabel ? ` · ${top.m.repeatLabel}` : ""}${top.it.note ? ` · ${esc(top.it.note)}` : ""}</span>
            </div>
            <div class="swh-cdspot__days${top.m.diff < 0 ? " is-past" : ""}">
                <em>${topLabel}</em>
                <strong>${topNum}${topUnit ? `<i>${topUnit}</i>` : ""}</strong>
            </div>
        </div>
        ${top.m.diff >= 0 ? `<div class="swh-cdspot__bar"><i style="width:${top.m.pct}%"></i></div>` : ""}
    </div>
    ${restHTML}
</section>`;
    }

    openCountdownModal(id) {
        const data = this.countdownsData();
        const editing = !!id;
        const existing = editing ? (data.items || []).find((x) => x.id === id) : null;
        if (editing && !existing) return;
        const today = fmtDateKey(new Date());
        const draft = existing
            ? Object.assign({}, existing)
            : { id: uid("cd"), title: "", date: today, repeat: "none", pinned: !(data.items && data.items.length), note: "" };
        this._cdDraft = { id: draft.id, editing, repeat: draft.repeat, pinned: !!draft.pinned };
        const repBtns = [{ k: "none", l: "不重复" }, { k: "yearly", l: "每年循环" }, { k: "monthly", l: "每月循环" }]
            .map((r) => `<button type="button" class="swh-cform__chip${draft.repeat === r.k ? " is-on" : ""}" data-act="cd-repeat" data-val="${r.k}">${r.l}</button>`).join("");
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">${editing ? "编辑倒数日" : "添加倒数日"}</div>
        <div class="swh-modal__sub">未来日期自动倒数，过去日期自动正数纪念</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-cform">
    <div class="swh-cform__row2">
        <label class="swh-cform__field"><span>事件名称</span><input type="text" data-cd-f="title" value="${esc(draft.title)}" maxlength="36" placeholder="如：发薪日、考试、旅行"></label>
        <label class="swh-cform__field"><span>目标日期</span><input type="date" data-cd-f="date" value="${esc(draft.date)}"></label>
    </div>
    <div class="swh-cform__field"><span>循环周期</span><div class="swh-cform__chips">${repBtns}</div></div>
    <label class="swh-cform__check"><input type="checkbox" data-cd-f="pinned"${draft.pinned ? " checked" : ""}><span>置顶为焦点倒数日</span></label>
    <label class="swh-cform__field"><span>备注（可选）</span><input type="text" data-cd-f="note" value="${esc(draft.note)}" maxlength="80" placeholder="简短说明"></label>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-btn swh-btn--ghost swh-cform__del" data-act="cd-del" data-id="${esc(draft.id)}">删除</button>` : `<span class="swh-modal__hint">支持按年/按月自动滚到下一周期</span>`}
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="cd-save">保存</button>
    </div>
</div>`, "swh-modal__box--sm", "cd");
    }

    saveCountdownFromModal() {
        const box = this.modalEl;
        if (!box || !this._cdDraft) return;
        const val = (k) => {
            const el = box.querySelector(`[data-cd-f="${k}"]`);
            return el ? String(el.value || "").trim() : "";
        };
        const title = val("title");
        if (!title) { showMessage("请填写事件名称", 2000, "error"); return; }
        const pinEl = box.querySelector('[data-cd-f="pinned"]');
        const pinned = !!(pinEl && pinEl.checked);
        const item = {
            id: this._cdDraft.id,
            title: title.slice(0, 36),
            date: /^\d{4}-\d{2}-\d{2}$/.test(val("date")) ? val("date") : fmtDateKey(new Date()),
            repeat: this._cdDraft.repeat || "none",
            pinned,
            note: val("note").slice(0, 80)
        };
        const data = this.countdownsData();
        if (pinned) data.items.forEach((x) => { if (x.id !== item.id) x.pinned = false; });
        const idx = data.items.findIndex((x) => x.id === item.id);
        if (idx >= 0) data.items[idx] = item;
        else data.items.push(item);
        this.plugin.saveCountdowns();
        this.closeModal();
        this.render();
        showMessage(this._cdDraft.editing ? "倒数日已更新" : "倒数日已添加", 1800, "info");
    }

    deleteCountdown(id) {
        const data = this.countdownsData();
        data.items = (data.items || []).filter((x) => x.id !== id);
        this.plugin.saveCountdowns();
        this.closeModal();
        this.render();
        showMessage("已删除倒数日", 1800, "info");
    }

    /* ---------------- 书房联动卡片 ---------------- */

    readerPalette(title) {
        let h = 0;
        const str = String(title || "");
        for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
        return READER_COVER_PALETTES[h % READER_COVER_PALETTES.length];
    }

    readerBookHTML(b, i, n) {
        const pal = this.readerPalette(b.title);
        const title = esc(b.title);
        const author = esc(b.author || "未知作者");
        const pct = Math.max(0, Math.min(100, Number(b.pct) || 0));
        const status = b.status === "finished" ? "已读完" : (b.status === "reading" ? (pct > 0 ? `在读 ${Math.round(pct)}%` : "在读") : "未开始");
        const phase = (i + 0.5) / Math.max(1, n);
        const lift = Math.round(15 * Math.pow(Math.sin(Math.PI * phase), 1.25));
        const tilt = Math.round(24 * Math.cos(Math.PI * phase)) / 10;
        const cover = b.cover ? `<img class="swh-rbook__img" src="${esc(b.cover)}" alt="" loading="lazy" decoding="async">` : "";
        return `<button type="button" class="swh-rbook${b.status === "reading" ? " is-reading" : ""}" data-act="reader-open" data-id="${esc(b.id)}" title="${title}${b.author ? ` · ${author}` : ""} · ${status}，点击打开阅读" aria-label="${title} · ${status}" style="--lift:${lift}px;--tilt:${tilt}deg;--cov-a:${pal[0]};--cov-b:${pal[1]}">
        <span class="swh-rbook__art">
            <span class="swh-rbookcover" aria-hidden="true">${cover}<span class="swh-rbookcover__kicker">SWC · ${esc(b.format || "BOOK")}</span><span class="swh-rbookcover__title">${title}</span><span class="swh-rbookcover__author">${author}</span></span>
            <span class="swh-rbook__pbar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        </span>
        <span class="swh-rbook__name">${title}</span>
        <span class="swh-rbook__meta">${status}</span>
    </button>`;
    }

    cardReaderHTML() {
        const r = this.data.reader || readerEmpty();
        const books = r.books || [];
        const ideas = r.ideas || [];
        const tab = (this.ui.reader && this.ui.reader.tab) === "ideas" ? "ideas" : "books";
        const bits = [];
        if (books.length) {
            bits.push(`${r.total} 本`);
            bits.push(`在读 ${r.reading}`);
            if (r.finished) bits.push(`读完 ${r.finished}`);
            if (r.todayMin) bits.push(`今日 ${r.todayMin} 分钟`);
            if (tab === "books") bits.push("悬停暂停");
        }
        const ideaBits = [];
        if (r.ideaTotal) ideaBits.push(`${r.ideaTotal} 条想法`);
        if (r.markTotal && r.markTotal > r.ideaTotal) ideaBits.push(`共 ${r.markTotal} 条划线`);
        const sub = !this.loaded
            ? "正在载入…"
            : (tab === "ideas"
                ? (ideaBits.length ? ideaBits.join(" · ") : "阅读时的划线与想法记录")
                : (bits.length ? bits.join(" · ") : "书籍封面排成拱形书廊，自动循环滑动"));
        let inner;
        if (!this.loaded) {
            inner = `<div class="swh-skel">正在载入书房…</div>`;
        } else if (tab === "ideas") {
            if (!ideas.length) {
                inner = `<div class="swh-emptybox">
                    <div class="swh-emptybox__tx"><b>还没有阅读想法</b><span>在书房阅读时选中文字并点击「想法」记录，会自动同步到这里</span></div>
                </div>`;
            } else {
                inner = `<div class="swh-rideas">${ideas.map((it) => {
                    const hl = READER_HL_COLORS[it.color] || READER_HL_COLORS.yellow;
                    return `<button type="button" class="swh-ridea" data-act="reader-idea-open" data-mark="${esc(it.id)}" data-id="${esc(it.bookId)}" style="--hl:${hl}" title="点击跳转到读书笔记中的这条想法">
                        <span class="swh-ridea__note">${esc(it.note)}</span>
                        ${it.text ? `<span class="swh-ridea__quote">${esc(it.text)}</span>` : ""}
                        <span class="swh-ridea__foot"><span class="swh-ridea__book">《${esc(it.bookTitle)}》</span>${it.time ? `<span class="swh-ridea__time">${esc(fmtNoteTime(it.time))}</span>` : ""}</span>
                    </button>`;
                }).join("")}</div>`;
            }
        } else if (!books.length) {
            inner = `<div class="swh-emptybox">
                <div class="swh-emptybox__tx"><b>书房里还没有书</b><span>在书房导入 EPUB、TXT 或 Markdown 后，书封会自动排进这条拱形书廊</span></div>
                <button type="button" class="swh-btn swh-btn--mini" data-act="reader-go">${ICON.book}<span>打开书房</span></button>
            </div>`;
        } else if (books.length === 1) {
            inner = `<div class="swh-readerwrap swh-readerwrap--single" title="点击书封打开阅读">${this.readerBookHTML(books[0], 0, 1)}</div>`;
        } else {
            const one = books.map((b, i) => this.readerBookHTML(b, i, books.length)).join("");
            const step = 100; // 书封宽 86 + 间距 14
            const groupW = books.length * step;
            const reps = Math.min(8, Math.max(3, Math.ceil(1180 / groupW) + 1));
            const groups = Array.from({ length: reps }, () => `<div class="swh-rgroup">${one}</div>`).join("");
            const dur = Math.max(52, Math.round(groupW / 11)); // 11px/s，比初版慢一半
            inner = `<div class="swh-readerwrap" title="悬停暂停 · 点击书封打开阅读"><div class="swh-readertrack" style="--rd-shift:${groupW}px;--rd-dur:${dur}s">${groups}</div></div>`;
        }
        return `
<section class="swh-card" data-card="reader">
    <div class="swh-card__head">
        ${this.gripHTML("reader")}
        <span class="swh-card__ico">${ICON.book}</span>
        <div class="swh-card__titles"><span class="swh-card__title">书房</span><span class="swh-card__sub">${sub}</span></div>
        <div class="swh-card__ops">
            <div class="swh-qseg" role="tablist" aria-label="切换书房视图">
                <button type="button" class="${tab === "books" ? "is-on" : ""}" role="tab" aria-selected="${tab === "books" ? "true" : "false"}" data-act="reader-tab" data-tab="books">书籍</button>
                <button type="button" class="${tab === "ideas" ? "is-on" : ""}" role="tab" aria-selected="${tab === "ideas" ? "true" : "false"}" data-act="reader-tab" data-tab="ideas">想法</button>
            </div>
        </div>
    </div>
    ${inner}
</section>`;
    }

    /* ---------------- 常去笔记本 ---------------- */

    cardSpacesHTML() {
        const list = this.data.spaces || [];
        const chips = list.length
            ? list.map((s) => `<button type="button" class="swh-space" data-act="space-open" data-box="${esc(s.id)}" title="查看「${esc(s.name)}」最近的文档">
                <span class="swh-space__ico">${ICON.folderOpen}</span>
                <span class="swh-space__name">${esc(s.name)}</span>
                <span class="swh-space__count">${s.count}</span>
            </button>`).join("")
            : `<span class="swh-spaces__empty">${this.loaded ? "近 30 天还没有新建或更新的文档" : "正在整理…"}</span>`;
        return `
<section class="swh-card" data-card="spaces">
    <div class="swh-card__head">
        ${this.gripHTML("spaces")}
        <span class="swh-card__ico">${ICON.folder}</span>
        <div class="swh-card__titles"><span class="swh-card__title">常去笔记本</span><span class="swh-card__sub">近 30 天写得最多的笔记本，点开看最近的文档</span></div>
    </div>
    <div class="swh-spaces">${chips}</div>
</section>`;
    }

    /* ---------------- 常用文档页 ---------------- */

    quickPageHTML() {
        const q = this.plugin.quick;
        const groups = [{ id: "default", name: "未分类", fixed: true }].concat(q.groups.map((g) => ({ id: g.id, name: g.name, fixed: false })));
        const html = groups.map((g) => {
            const list = q.items.filter((it) => it.group === g.id);
            return `
<section class="swh-qmgroup" data-group="${esc(g.id)}">
    <div class="swh-qmgroup__head"${g.fixed ? "" : ` draggable="true" data-drag="group" data-id="${esc(g.id)}"`}>
        <span class="swh-grip${g.fixed ? " is-mute" : ""}" title="${g.fixed ? "" : "按住拖动调整分组顺序"}">${g.fixed ? ICON.folder : ICON.grip}</span>
        <span class="swh-qmgroup__name">${esc(g.name)}</span>
        <span class="swh-qmgroup__count">${list.length}</span>
        <div class="swh-qmgroup__ops">
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="quick-add" data-group="${esc(g.id)}" title="向「${esc(g.name)}」添加文档" aria-label="添加文档">${ICON.plus}</button>
            ${g.fixed ? "" : `<button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="group-rename" data-group="${esc(g.id)}" title="重命名分组" aria-label="重命名">${ICON.edit}</button>
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="group-del" data-group="${esc(g.id)}" title="删除分组" aria-label="删除分组">${ICON.trash}</button>`}
        </div>
    </div>
    <div class="swh-qmlist" data-group="${esc(g.id)}">
        ${list.map((it) => `
<div class="swh-qmrow" draggable="true" data-drag="doc" data-id="${esc(it.id)}" data-group="${esc(g.id)}">
    <span class="swh-grip" title="拖动排序或移到别的分组">${ICON.grip}</span>
    <span class="swh-qmrow__ico">${ICON.doc}</span>
    <div class="swh-qmrow__tx" role="link" tabindex="0" data-act="open" data-id="${esc(it.id)}" title="${esc(it.path || it.title)}">
        <span class="swh-qmrow__t">${esc(it.title)}</span>
        <span class="swh-qmrow__p">${esc(it.path || "")}</span>
    </div>
    <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="unpin" data-id="${esc(it.id)}" title="取消固定" aria-label="取消固定">${ICON.close}</button>
</div>`).join("")}
        ${list.length ? "" : `<div class="swh-qmempty">${g.fixed ? "把常用文档固定到这里；也可以把下面的文档直接拖进来" : "把文档拖到这个分组里，或点右上角 ＋ 添加"}</div>`}
    </div>
</section>`;
        }).join("");
        return `<div class="swh-quickmgr">${html}</div>`;
    }

    /* ---------------- 随手记页 ---------------- */

    notesPageHTML() {
        const cfg = this.plugin.config;
        const append = cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id;
        const m = this.notePageModel();
        const len = String(this.draftNotePage || "").length;
        const tabs = [["all", "全部"], ["pinned", "置顶"]];
        const tabHTML = tabs.map(([k, lab]) => `<button type="button" class="swh-notetab${m.filter === k ? " is-on" : ""}" data-act="note-filter" data-f="${k}" aria-pressed="${m.filter === k ? "true" : "false"}">${lab}<em>${m.counts[k]}</em></button>`).join("");
        return `<div class="swh-noteswrap">
    <div class="swh-notecompose swh-notecompose--page">
        <textarea data-draft="note-page" rows="3" maxlength="2000" placeholder="写下此刻的想法、突然想到的点子、待会儿要做的事…">${esc(this.draftNotePage || "")}</textarea>
        <div class="swh-notecompose__foot">
            <span class="swh-notecompose__hint" title="Enter 保存，Shift + Enter 换行">回车保存${append ? ` · 同时追加到「${esc(cfg.noteDoc.title)}」` : ""}</span>
            <span class="swh-notecount" data-notecount>${len}/2000</span>
        </div>
    </div>
    <div class="swh-notetools">
        <div class="swh-notetabs" role="group" aria-label="随记筛选">${tabHTML}</div>
        <label class="swh-notesearch">${ICON.search}<input type="text" data-note-q value="${esc(m.q)}" placeholder="搜索随记…" maxlength="80" autocomplete="off" spellcheck="false" aria-label="搜索随记"></label>
    </div>
    <div class="swh-notelist swh-notelist--page swh-notepagelist">${this.notePageListInnerHTML(m)}</div>
</div>`;
    }

    /* ---------------- 右侧信息栏 ---------------- */

    railHTML() {
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        const hidden = cardState.hidden;
        const makers = {
            weather: () => this.weatherHTML(),
            calendar: () => this.calendarHTML(),
            usage: () => this.usageHTML(),
            heatmap: () => this.heatmapHTML(),
            countdowns: () => this.countdownsHTML(),
            project: () => this.nodesHTML(),
            focus: () => this.focusHTML()
        };
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const order = cardState.railOrder;
        const parts = order.filter((k) => makers[k] && !hidden.includes(k) && !this.plugin.cardLocked(k) && !(k === "project" && projectOff)).map((k) => makers[k]());
        if (!parts.length) return "";
        return `<aside class="swh-rail"><div class="swh-railcard">${parts.join("")}</div></aside>`;
    }

    weatherHTML() {
        const cfg = this.plugin.config || {};
        const rawPrev = this.data.weather || this.plugin.weather;
        const w = normalizeWeather(rawPrev);
        const loading = !!(rawPrev && rawPrev.loading);
        const city = w.place || w.city || cfg.weatherCity || WEATHER_DEFAULT_CITY;
        const sub = `${city}${w.region ? ` · ${w.region}` : ""}`;
        const refreshBtn = `<button type="button" class="swh-ibtn swh-ibtn--ghost swh-wx__refresh${loading ? " is-loading" : ""}" data-act="weather-refresh" title="${loading ? "正在更新天气…" : "刷新天气"}" aria-label="刷新天气"${loading ? " disabled" : ""}>${ICON.refresh}</button>`;
        const head = `
    <div class="swh-rhead">
        ${this.gripHTML("weather")}
        <span class="swh-rhead__ico">${ICON.sun}</span>
        <b class="swh-rhead__title">天气</b>
        <span class="swh-rhead__sub">${esc(sub)}</span>
        <div class="swh-rhead__pills">${refreshBtn}</div>
    </div>`;
        if (!w.current) {
            const body = loading
                ? `<span class="swh-wx__spinner" aria-hidden="true"></span><span>正在获取${esc(city)}天气…</span>`
                : `<span class="swh-wx__emptyico">${weatherIcon(3, true, 32, "swh-wxglyph")}</span><span>${esc(w.error || "暂时没有天气数据")}</span><button type="button" class="swh-btn swh-btn--mini" data-act="weather-refresh">重试</button>`;
            return `
<div class="swh-rcard swh-rcard--weather" data-card="weather">
    ${head}
    <div class="swh-wx swh-wx--empty">${body}</div>
</div>`;
        }
        const cur = w.current;
        const label = weatherLabel(cur.code, cur.isDay);
        const meta = [];
        if (cur.feels !== null) meta.push(`体感 ${cur.feels}°`);
        if (cur.humidity !== null) meta.push(`湿度 ${cur.humidity}%`);
        if (cur.wind !== null) meta.push(`风 ${cur.wind} km/h`);
        const today = w.daily[0];
        const todayRange = today ? `今日 ${today.max}° / ${today.min}°` : "";
        const days = w.daily.map((d, i) => {
            const dt = new Date(String(d.date || "").replace(/-/g, "/"));
            const name = i === 0 ? "今天" : (isNaN(dt.getTime()) ? "" : `周${WEEKDAY_CN[dt.getDay()]}`);
            const tip = `${d.date || ""} ${weatherLabel(d.code, true)} ${d.max}° / ${d.min}°${d.pop !== null ? ` · 降水概率 ${d.pop}%` : ""}`.trim();
            return `<div class="swh-wx__day${i === 0 ? " is-today" : ""}" title="${esc(tip)}">
            <span class="swh-wx__dname">${esc(name)}</span>
            ${weatherIcon(d.code, true, 20, "swh-wxglyph swh-wx__dico")}
            <span class="swh-wx__dtemp"><b>${d.max}°</b><i>${d.min}°</i></span>
        </div>`;
        }).join("");
        const up = new Date(w.updatedAt);
        const upTxt = `${pad2(up.getHours())}:${pad2(up.getMinutes())}`;
        const geoLabel = w.geoSource === "osm" ? "© OpenStreetMap / Open-Meteo" : "Open-Meteo";
        const foot = w.error
            ? `<div class="swh-wx__foot is-err">${esc(w.error)}${loading ? "" : " · 点右上角刷新重试"}</div>`
            : `<div class="swh-wx__foot">${loading ? "正在更新…" : `更新于 ${upTxt} · 数据来自 ${geoLabel}`}</div>`;
        return `
<div class="swh-rcard swh-rcard--weather" data-card="weather">
    ${head}
    <div class="swh-wx">
        <div class="swh-wx__now">
            <div class="swh-wx__main">
                <span class="swh-wx__temp">${cur.temp}<i>°</i></span>
                <div class="swh-wx__cond">
                    <b>${esc(label)}</b>
                    ${todayRange ? `<span>${todayRange}</span>` : ""}
                </div>
            </div>
            ${weatherIcon(cur.code, cur.isDay, 54, "swh-wxglyph swh-wx__bigico")}
        </div>
        ${meta.length ? `<div class="swh-wx__meta">${meta.map((m) => `<span>${m}</span>`).join("")}</div>` : ""}
        ${days ? `<div class="swh-wx__days">${days}</div>` : ""}
        ${foot}
    </div>
</div>`;
    }

    calendarHTML() {
        const { y, m } = this.ui.cal;
        const now = new Date();
        const todayKey = sqlDay(now);
        const first = new Date(y, m, 1);
        const weekStart = this.plugin.config.weekStart === 0 ? 0 : 1;
        const labels = [];
        for (let i = 0; i < 7; i++) labels.push(WEEKDAY_CN[(weekStart + i) % 7]);
        let offset = first.getDay() - weekStart;
        if (offset < 0) offset += 7;
        const start = new Date(y, m, 1 - offset);
        const cells = [];
        const dots = this.data.dots || {};
        for (let i = 0; i < 42; i++) {
            const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
            const key = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
            const other = d.getMonth() !== m;
            const isToday = key === todayKey;
            const dot = dots[key] ? `<i class="swh-cel__dot"></i>` : "";
            cells.push(`<button type="button" class="swh-cel${other ? " is-other" : ""}${isToday ? " is-today" : ""}" data-act="cal-day" data-day="${fmtDateKey(d)}" title="${d.getMonth() + 1}月${d.getDate()}日${dots[key] ? ` · ${dots[key]} 篇文档` : ""}"><span>${d.getDate()}</span>${dot}</button>`);
        }
        return `
<div class="swh-rcard swh-rcard--cal" data-card="calendar">
    <div class="swh-rhead">
        ${this.gripHTML("calendar")}
        <b class="swh-rhead__title">${y}年${m + 1}月</b>
        <span class="swh-calclock" title="当前时间">${hmNow()}</span>
        <div class="swh-rcal__nav">
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="cal-prev" title="上个月" aria-label="上个月">${ICON.chevL}</button>
            <button type="button" class="swh-rcal__today" data-act="cal-today" title="回到今天">今天</button>
            <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="cal-next" title="下个月" aria-label="下个月">${ICON.chevR}</button>
        </div>
    </div>
    <div class="swh-rcal__week">${labels.map((w) => `<span>${w}</span>`).join("")}</div>
    <div class="swh-rcal__grid">${cells.join("")}</div>
</div>`;
    }

    usageHTML() {
        const stats = this.data.stats;
        const todaySec = (this.plugin.usage.days || {})[fmtDateKey(new Date())] || 0;
        return `
<div class="swh-rcard swh-rcard--usage" data-card="usage">
    <div class="swh-rhead">
        ${this.gripHTML("usage")}
        <span class="swh-rhead__ico">${ICON.chart}</span>
        <b class="swh-rhead__title">今日统计</b>
        <span class="swh-rhead__sub">${esc(this.dateCN())}</span>
    </div>
    <div class="swh-ustat">
        <div class="swh-ustat__cell"><span class="swh-ustat__v">${this.loaded ? fmtNum(stats.notes) : "—"}</span><span class="swh-ustat__k">笔记总数</span></div>
        <div class="swh-ustat__cell"><span class="swh-ustat__v">${this.loaded ? fmtNum(stats.words) : "—"}</span><span class="swh-ustat__k">今日写作（字）</span></div>
        <div class="swh-ustat__cell"><span class="swh-ustat__v swh-ustat__v--sm swh-usage-today">${esc(fmtUsage(todaySec))}</span><span class="swh-ustat__k">今日使用</span></div>
    </div>
</div>`;
    }

    heatmapHTML() {
        const days = 7;
        const weeks = 12;
        const today = new Date();
        const tKey = fmtDateKey(today);
        const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const wd = (monday.getDay() + 6) % 7; // 周一=0
        monday.setDate(monday.getDate() - wd - (weeks - 1) * 7);
        const heat = this.data.heat || {};
        const cells = [];
        let total = 0;
        let active = 0;
        for (let i = 0; i < weeks * days; i++) {
            const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
            const key = sqlDay(d);
            const future = d > today;
            const s = Number(heat[key]) || 0;
            if (!future) { total += s; if (s > 0) active += 1; }
            const lv = future || s <= 0 ? 0 : (s < 100 ? 1 : (s < 300 ? 2 : (s < 600 ? 3 : 4)));
            const tip = `${d.getMonth() + 1}月${d.getDate()}日 · ${future ? "还没到" : `${s} 字`}`;
            cells.push(`<button type="button" class="swh-heat__c${future ? " is-future" : ""}${fmtDateKey(d) === tKey ? " is-today" : ""}" data-act="heat-day" data-day="${fmtDateKey(d)}" data-lv="${lv}" title="${tip}" aria-label="${tip}"></button>`);
        }
        return `
<div class="swh-rcard swh-rcard--heat" data-card="heatmap">
    <div class="swh-rhead">
        ${this.gripHTML("heatmap")}
        <span class="swh-rhead__ico">${ICON.edit}</span>
        <b class="swh-rhead__title">写作热力图</b>
        <span class="swh-rhead__sub">近 12 周</span>
    </div>
    <div class="swh-heat">
        <div class="swh-heat__grid">${cells.join("")}</div>
        <div class="swh-heat__foot">
            <span>${active} 天有写作 · 共 ${fmtNum(total)} 字</span>
            <span class="swh-heat__legend">少<i data-lv="0"></i><i data-lv="1"></i><i data-lv="2"></i><i data-lv="3"></i><i data-lv="4"></i>多</span>
        </div>
    </div>
</div>`;
    }

    focusTodaySec() {
        const days = (this.plugin.focus && this.plugin.focus.days) || {};
        return Number(days[fmtDateKey(new Date())]) || 0;
    }

    focusDisplay() {
        const f = this.focus;
        if (f.mode === "pomo") {
            const left = Math.max(0, FOCUS_POMO * 60 - f.elapsed);
            return `${pad2(Math.floor(left / 60))}:${pad2(left % 60)}`;
        }
        const e = Math.max(0, Math.floor(f.elapsed));
        const h = Math.floor(e / 3600);
        const m = Math.floor((e % 3600) / 60);
        const s = e % 60;
        return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
    }

    focusHTML() {
        const f = this.focus;
        const todaySec = this.focusTodaySec();
        const target = FOCUS_POMO * 60;
        const pct = f.mode === "pomo" ? Math.min(100, Math.round((f.elapsed / target) * 100)) : 0;
        return `
<div class="swh-rcard swh-rcard--focus" data-card="focus">
    <div class="swh-rhead">
        ${this.gripHTML("focus")}
        <span class="swh-rhead__ico">${ICON.clock}</span>
        <b class="swh-rhead__title">专注计时</b>
        <span class="swh-rhead__sub">今日专注 <b class="swh-focus__today">${esc(fmtUsage(todaySec))}</b></span>
    </div>
    <div class="swh-focus${f.running ? " is-run" : ""}">
        <div class="swh-focus__clock swh-focus__time">${esc(this.focusDisplay())}</div>
        <div class="swh-seg swh-focus__modes">
            <button type="button" class="${f.mode === "count" ? "is-on" : ""}" data-act="focus-mode" data-mode="count">正计时</button>
            <button type="button" class="${f.mode === "pomo" ? "is-on" : ""}" data-act="focus-mode" data-mode="pomo">番茄 25 分</button>
        </div>
        ${f.mode === "pomo" ? `<div class="swh-focus__bar"><i style="width:${pct}%"></i></div>` : ""}
        <div class="swh-focus__ops">
            <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="focus-toggle">${f.running ? "暂停" : (f.elapsed > 0 ? "继续" : "开始专注")}</button>
            <button type="button" class="swh-btn swh-btn--ghost swh-btn--sm" data-act="focus-reset" title="重置计时">重置</button>
        </div>
    </div>
</div>`;
    }

    nodesHTML() {
        const nd = this.data.nodes;
        const items = nd.items || [];
        const rows = items.slice(0, 5).map((n) => {
            const d = new Date(n.date.replace(/-/g, "/"));
            const mmdd = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
            const rel = n.days < 0 ? `逾期 ${-n.days} 天` : (n.days === 0 ? "今天到期" : `${n.days} 天后`);
            const cls = n.days < 0 ? " is-over" : (n.days <= 2 ? " is-warn" : "");
            return `
<div class="swh-nitem" role="link" tabindex="0" data-act="open" data-id="${esc(n.id)}" title="${esc(n.hpath || n.projectName)} · 点一下打开工作包">
    <button type="button" class="swh-ncheck" data-act="node-done" data-id="${esc(n.id)}" data-node="${esc(n.name)}" title="直接在项目管家里把「${esc(n.name)}」勾选完成" aria-label="标记节点完成">${ICON.check}</button>
    <span class="swh-nitem__badge${cls}">${mmdd}</span>
    <span class="swh-nitem__tx">
        <span class="swh-nitem__t"><span>${esc(n.name)}</span><em class="swh-nitem__rel${cls}">${rel}</em></span>
        <span class="swh-nitem__p">${esc(n.projectName || n.docName)}</span>
    </span>
</div>`;
        }).join("");
        const pills = `${nd.overdue ? `<span class="swh-rpill is-over">逾期 <b>${nd.overdue}</b></span>` : ""}${nd.soon ? `<span class="swh-rpill is-warn">7 日内 <b>${nd.soon}</b></span>` : ""}`;
        const next = items.length ? items.find((x) => x.days >= 0) : null;
        const foot = items.length
            ? `<div class="swh-nfoot">${next ? `距下一节点还有 <b>${next.days === 0 ? "今天" : next.days + " 天"}</b>（${esc(next.name)}）` : "7 天内到期的节点都已逾期，尽早处理"} </div>`
            : "";
        return `
<div class="swh-rcard swh-rcard--nodes" data-card="project">
    <div class="swh-rhead">
        ${this.gripHTML("project")}
        <span class="swh-rhead__ico">${ICON.calendar}</span>
        <b class="swh-rhead__title">项目节点</b>
        <span class="swh-rhead__sub">项目管家</span>
        <div class="swh-rhead__pills">${pills}</div>
    </div>
    ${rows ? `<div class="swh-nlist">${rows}${items.length > 5 ? `<div class="swh-nlist__more">另有 ${items.length - 5} 个节点临期或逾期，去项目管家的「本周要做」查看</div>` : ""}${foot}</div>` : `<div class="swh-nempty">${this.loaded ? (nd.docs ? "近 7 天没有到期或逾期的节点" : "还没有找到项目管家的工作包节点") : "正在载入…"}</div>`}
</div>`;
    }

    /* ---------------- 光影图库联动 ---------------- */

    setGalleryStyle(style) {
        if (!GALLERY_STYLE_KEYS.includes(style)) return;
        const cfg = this.plugin.config;
        cfg.galleryStyle = style;
        this.plugin.saveConfigNow();
        this.render();
        const meta = GALLERY_STYLES.find((x) => x.key === style);
        if (meta) showMessage(`图库展示风格：${meta.label}`, 1400);
    }

    cycleGalleryStyle() {
        const cur = this.plugin.config.galleryStyle;
        const i = GALLERY_STYLE_KEYS.indexOf(cur);
        this.setGalleryStyle(GALLERY_STYLE_KEYS[(i + 1) % GALLERY_STYLE_KEYS.length]);
    }

    /* 当前按相册筛选后实际展示的照片 */
    visibleGalleryPhotos() {
        const g = this.data.gallery || galleryEmpty();
        const cfg = this.plugin.config;
        const all = g.photos || [];
        const picked = cfg.galleryAlbum && (g.albumNames || []).includes(cfg.galleryAlbum) ? cfg.galleryAlbum : "";
        return picked ? all.filter((p) => p.album === picked) : all;
    }

    /* 轮播风格：切到指定序号的照片（只更新这一块 DOM，不整页重绘） */
    gallerySpotStep(dir, absoluteIdx) {
        const photos = this.visibleGalleryPhotos();
        const n = photos.length;
        if (!n) return;
        const cur = Number.isFinite(this._gallerySpotIdx) ? this._gallerySpotIdx : 0;
        const next = Number.isFinite(absoluteIdx)
            ? ((Math.trunc(absoluteIdx) % n) + n) % n
            : (cur + (Number(dir) >= 0 ? 1 : -1) + n) % n;
        this._gallerySpotIdx = next;
        const p = photos[next];
        const sp = this.el.querySelector(".swh-gspot");
        if (!sp) return;
        const btn = sp.querySelector(".swh-gph--spot");
        if (!btn) return;
        btn.dataset.key = p.key;
        btn.title = `${p.album} · ${p.name}`;
        btn.setAttribute("aria-label", `查看照片 ${p.name}`);
        const layers = Array.from(btn.querySelectorAll("img.swh-gspot__img"));
        if (layers.length >= 2) {
            this._gallerySpotToken = (this._gallerySpotToken || 0) + 1;
            const token = this._gallerySpotToken;
            if (this._gallerySpotFadeTimer) {
                clearTimeout(this._gallerySpotFadeTimer);
                this._gallerySpotFadeTimer = null;
            }
            const incoming = layers.find((im) => im.classList.contains("is-incoming"));
            if (incoming) {
                layers.forEach((im) => {
                    if (im !== incoming) {
                        im.style.transition = "none";
                        im.classList.remove("is-on", "is-incoming");
                        im.setAttribute("aria-hidden", "true");
                        requestAnimationFrame(() => { im.style.transition = ""; });
                    }
                });
                incoming.classList.remove("is-incoming");
                incoming.removeAttribute("aria-hidden");
            }
            const active = layers.find((im) => im.classList.contains("is-on")) || layers[0];
            const idle = layers.find((im) => im !== active);
            if (idle) {
                const show = () => {
                    if (token !== this._gallerySpotToken || !idle.isConnected) return;
                    idle.classList.add("is-incoming", "is-on");
                    idle.removeAttribute("aria-hidden");
                    this._gallerySpotFadeTimer = setTimeout(() => {
                        this._gallerySpotFadeTimer = null;
                        if (!idle.isConnected) return;
                        // 新图已完全盖住旧图：旧图层瞬间隐藏，避免旧图在 z 轴上层反向淡出造成闪回
                        active.style.transition = "none";
                        active.classList.remove("is-on");
                        active.setAttribute("aria-hidden", "true");
                        idle.classList.remove("is-incoming");
                        requestAnimationFrame(() => { active.style.transition = ""; });
                    }, 580);
                };
                idle.addEventListener("load", show, { once: true });
                idle.addEventListener("error", show, { once: true });
                idle.alt = p.name;
                idle.src = p.url;
                if (idle.complete && idle.naturalWidth > 0) show();
            }
        } else {
            const img = btn.querySelector("img");
            if (img) { img.src = p.url; img.alt = p.name; }
        }
        const alb = btn.querySelector(".swh-gph__album");
        if (alb) alb.textContent = p.album;
        const favEl = btn.querySelector(".swh-gph__fav");
        if (p.fav && !favEl) {
            const badge = document.createElement("span");
            badge.className = "swh-gph__fav swh-gspot__fav";
            badge.title = "已收藏";
            badge.innerHTML = ICON.heartFill;
            btn.insertBefore(badge, alb || null);
        } else if (!p.fav && favEl) {
            favEl.remove();
        }
        const count = sp.querySelector(".swh-gspot__count");
        if (count) count.textContent = `${next + 1} / ${n}`;
        sp.querySelectorAll(".swh-gspot__dot").forEach((d, i) => d.classList.toggle("is-on", i === next));
        const nx = photos[(next + 1) % n];
        if (nx && nx.url) { try { const pre = new Image(); pre.src = nx.url; } catch (e) { /* 预加载失败不影响展示 */ } }
    }

    startGallerySpot() {
        clearInterval(this._galleryTimer);
        this._galleryTimer = null;
        const cfg = this.plugin.config;
        if (this.page !== "home" || cfg.galleryStyle !== "spotlight") return;
        if (this.getCardState().has("gallery") || this.plugin.cardLocked("gallery")) return;
        if (this.data.gallery && this.data.gallery.pluginOn === false) return;
        const photos = this.visibleGalleryPhotos();
        if (!(this._gallerySpotIdx >= 0 && this._gallerySpotIdx < photos.length)) this._gallerySpotIdx = 0;
        if (photos.length < 2) return;
        try {
            if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        } catch (e) { /* 环境不支持 matchMedia 时照常轮播 */ }
        this._galleryTimer = setInterval(() => {
            if (this.detached) return;
            if (typeof document.hidden !== "undefined" && document.hidden) return;
            const sp = this.el.querySelector(".swh-gspot");
            if (!sp) return;
            if (sp.matches && sp.matches(":hover")) return;
            if (this.modalEl) return;
            this.gallerySpotStep(1);
        }, 4500);
    }

    async refreshGallery() {
        try {
            this.data.gallery = await this.fetchGallery();
        } catch (e) { this.data.gallery = this.data.gallery || galleryEmpty(); }
        if (this.detached) return;
        this.render();
        showMessage("光影图库已刷新", 1400);
    }

    openGalleryPhoto(key) {
        const photos = this.visibleGalleryPhotos();
        if (!photos.length) return;
        let idx = photos.findIndex((p) => p.key === key);
        if (idx < 0) idx = 0;
        this._galleryIdx = idx;
        const p = photos[idx];
        const when = p.updated ? fmtNoteTime(p.updated) : "";
        this.openModal(`
<div class="swh-gview">
    <div class="swh-gview__bar">
        <div class="swh-gview__meta"><b>${esc(p.album)}</b><span>${esc(p.name)}${when ? ` · ${when}` : ""}</span></div>
        <div class="swh-gview__ops">
            ${p.fav ? `<span class="swh-gview__fav" title="已收藏">${ICON.heartFill}</span>` : ""}
            <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
        </div>
    </div>
    <div class="swh-gview__stage">
        <button type="button" class="swh-gview__nav swh-gview__nav--prev" data-act="gallery-step" data-dir="-1" title="上一张" aria-label="上一张">${ICON.chevL}</button>
        <img class="swh-gview__img" src="${esc(p.url)}" alt="${esc(p.name)}">
        <button type="button" class="swh-gview__nav swh-gview__nav--next" data-act="gallery-step" data-dir="1" title="下一张" aria-label="下一张">${ICON.chevR}</button>
    </div>
    <div class="swh-gview__foot">
        <span class="swh-gview__count">${idx + 1} / ${photos.length}</span>
        <span class="swh-gview__hint">← → 切换</span>
        <button type="button" class="swh-btn swh-btn--primary" data-act="gallery-go">${ICON.gallery}<span>在光影图库中打开</span></button>
    </div>
</div>`, "swh-modal__box--gview", "gallery");
    }

    galleryStep(dir) {
        const photos = this.visibleGalleryPhotos();
        if (!photos.length) return;
        const cur = Number.isFinite(this._galleryIdx) ? this._galleryIdx : 0;
        const next = (cur + (Number(dir) >= 0 ? 1 : -1) + photos.length) % photos.length;
        this.openGalleryPhoto(photos[next].key);
    }

    /* ---------------- 设置页 ---------------- */

    settingsHTML() {
        const cfg = this.plugin.config;
        const notebooks = this.plugin.notebooks || [];
        const cardsScope = this.cardsScope();
        const cardState = this.getCardState(cardsScope);
        const hidden = cardState.hidden;
        const todaySec = (this.plugin.usage.days || {})[fmtDateKey(new Date())] || 0;

        const galleryOff = !!(this.data.gallery && this.data.gallery.pluginOn === false);
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const readerOff = !!(this.data.reader && this.data.reader.pluginOn === false);
        const proInfo = this.plugin.proInfo();
        const cardsTab = this._cardsTab === "pro" ? "pro" : "normal";
        const isProTab = cardsTab === "pro";
        const toggle = (key, label, desc, on, warn, locked) => {
            const isRail = RAIL_KEYS.includes(key);
            const keys = isRail ? cardState.railOrder : cardState.cardOrder;
            const keyIsPro = PRO_CARD_KEYS.includes(key);
            const sameGroup = keys.filter((k) => PRO_CARD_KEYS.includes(k) === keyIsPro);
            const gi = sameGroup.indexOf(key);
            const tip = locked ? "Pro 联动卡片，点击输入激活码" : (on ? "点击隐藏" : "点击显示");
            return `
<div class="swh-toggle${locked ? " is-locked" : ""}" data-toggle-card="${key}">
    <div class="swh-toggle__tx"><b>${label}${locked ? ' <span class="swh-probadge">PRO</span>' : ""}</b><span${warn ? ' class="swh-toggle__warn"' : ""}>${desc}</span></div>
    <div class="swh-mvbtns">
        <button type="button" class="swh-mvbtn swh-mvbtn--up" data-act="card-up" data-card="${key}" title="上移" aria-label="上移"${gi <= 0 ? " disabled" : ""}>${ICON.chevD}</button>
        <button type="button" class="swh-mvbtn" data-act="card-down" data-card="${key}" title="下移" aria-label="下移"${gi === -1 || gi >= sameGroup.length - 1 ? " disabled" : ""}>${ICON.chevD}</button>
    </div>
    <button type="button" class="swh-switch${on ? " is-on" : ""}${locked ? " is-locked" : ""}" role="switch" aria-checked="${on ? "true" : "false"}"${locked ? ' aria-disabled="true"' : ""} data-act="toggle-card" data-card="${key}" data-on="${on ? 0 : 1}" title="${tip}"><i></i></button>
</div>`;
        };
        const allCards = cardState.cardOrder.map((k) => CARDS.find((c) => c.key === k))
            .concat(cardState.railOrder.map((k) => CARDS.find((c) => c.key === k)))
            .filter(Boolean);
        const normalCards = allCards.filter((c) => !PRO_CARD_KEYS.includes(c.key));
        const proCards = allCards.filter((c) => PRO_CARD_KEYS.includes(c.key));
        const shownCards = isProTab ? proCards : normalCards;
        const navOrder = normalizeOrder(cfg.navOrder, NAV_MID_KEYS);
        const hiddenNav = cfg.hiddenNav || [];
        const navRowHTML = (k, i) => {
            const locked = (k === "subscriptions" || k === "assets" || k === "movies") && !proInfo;
            const off = locked || hiddenNav.includes(k);
            return `
<div class="swh-toggle swh-navrow${off ? " is-off" : ""}${locked ? " is-locked" : ""}" draggable="true" data-drag="nav" data-id="${k}">
    <span class="swh-grip" title="拖动调整顺序" aria-hidden="true">${ICON.grip}</span>
    <div class="swh-toggle__tx"><b>${NAV_META[k].label}${locked ? `<em class="swh-protag">PRO</em>` : ""}</b><span>${locked ? "需激活 Pro · " : (off ? "已隐藏 · " : "")}${NAV_META[k].desc}</span></div>
    <div class="swh-mvbtns">
        <button type="button" class="swh-mvbtn swh-mvbtn--up" data-act="nav-up" data-nav="${k}" title="上移" aria-label="上移"${i <= 0 ? " disabled" : ""}>${ICON.chevD}</button>
        <button type="button" class="swh-mvbtn" data-act="nav-down" data-nav="${k}" title="下移" aria-label="下移"${i >= navOrder.length - 1 ? " disabled" : ""}>${ICON.chevD}</button>
    </div>
    <button type="button" class="swh-switch${off ? "" : " is-on"}" role="switch" aria-checked="${off ? "false" : "true"}" data-act="toggle-nav" data-nav="${k}" title="${locked ? "需激活 Pro 后开启" : (off ? "点击显示到顶栏" : "点击从顶栏隐藏")}"><i></i></button>
</div>`;
        };


        return `<div class="swh-settings">
<section class="swh-optscard" data-setsec="look">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.palette}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">外观</div><div class="swh-optscard__sub">夜间模式与皮肤；面板、弹窗和下拉都会跟着变。选「跟随思源」时自动取思源自己的明暗主题（目前仅适配写味主题）</div></div>
    </div>
    <div class="swh-look">
        <div class="swh-look__row">
            <span class="swh-look__label">模式</span>
            <div class="swh-seg">${THEME_MODES.map((mm) => `<button type="button" class="${cfg.themeMode === mm.key ? "is-on" : ""}" data-act="set-mode" data-mode="${mm.key}">${mm.label}</button>`).join("")}</div>
        </div>
        <div class="swh-look__row">
            <span class="swh-look__label">皮肤</span>
            <div class="swh-skins">${skinsHTML(cfg)}</div>
        </div>
        <div class="swh-look__row">
            <span class="swh-look__label">氛围</span>
            <div class="swh-seg">${AMBIENCES.map((a) => `<button type="button" class="${cfg.ambience === a.key ? "is-on" : ""}" data-act="set-amb" data-amb="${a.key}">${a.label}</button>`).join("")}</div>
        </div>
        <div class="swh-look__row">
            <span class="swh-look__label">桌宠</span>
            <div class="swh-seg">${PETS.map((p) => `<button type="button" class="${cfg.pet === p.key ? "is-on" : ""}" data-act="set-pet" data-pet="${p.key}">${p.label}</button>`).join("")}</div>
        </div>
    </div>
</section>

<section class="swh-optscard" data-setsec="nav">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.layout}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">顶栏导航</div><div class="swh-optscard__sub">显示、隐藏或调整顶部页面顺序；总览和设置始终保留，立即生效</div></div>
    </div>
    <div class="swh-toggles swh-navlist">
        <div class="swh-toggle swh-navrow is-fixed">
            <span class="swh-grip is-off" aria-hidden="true">${ICON.grip}</span>
            <div class="swh-toggle__tx"><b>总览</b><span>始终显示在顶栏最前</span></div>
            <span class="swh-navtag">固定</span>
        </div>
        ${navOrder.map((k, i) => navRowHTML(k, i)).join("")}
        <div class="swh-toggle swh-navrow is-fixed">
            <span class="swh-grip is-off" aria-hidden="true">${ICON.grip}</span>
            <div class="swh-toggle__tx"><b>设置</b><span>始终显示在顶栏最后</span></div>
            <span class="swh-navtag">固定</span>
        </div>
    </div>
    <div class="swh-toggles__foot"><span>拖动行或点小箭头调整顺序；关闭开关只是隐藏入口，页面数据不会删除</span><button type="button" class="swh-btn swh-btn--mini" data-act="nav-reset">恢复默认</button></div>
</section>

<section class="swh-optscard${cfg.showGreeting ? "" : " is-off"}" data-setsec="greet">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.home}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">问候语</div><div class="swh-optscard__sub">仅总览页顶部显示称呼与每日一句</div></div>
        <button type="button" class="swh-switch${cfg.showGreeting ? " is-on" : ""}" role="switch" aria-checked="${cfg.showGreeting ? "true" : "false"}" data-act="toggle-greeting" data-on="${cfg.showGreeting ? 0 : 1}" title="${cfg.showGreeting ? "点击隐藏问候语" : "点击显示问候语"}"><i></i></button>
    </div>
    <div class="swh-form">
        <div class="swh-field">
            <label>称呼</label>
            <div class="swh-field__ctl">
                <input class="swh-input" type="text" data-set="name" value="${esc(cfg.name)}" placeholder="留空则使用思源用户名或只显示问候语" maxlength="16">
                <span class="swh-field__hint">显示在问候语里，如「${esc(this.greetingText())}」</span>
            </div>
        </div>
        <div class="swh-field">
            <label>第二行文案</label>
            <div class="swh-field__ctl">
                <div class="swh-seg">
                    <button type="button" class="${cfg.quoteMode === "daily" ? "is-on" : ""}" data-act="set-quote-mode" data-val="daily">每日更新</button>
                    <button type="button" class="${cfg.quoteMode === "fixed" ? "is-on" : ""}" data-act="set-quote-mode" data-val="fixed">固定不变</button>
                </div>
            </div>
        </div>
        <div class="swh-field">
            <label>${cfg.quoteMode === "fixed" ? "固定文案" : "自定义句子"}</label>
            <div class="swh-field__ctl">
                <input class="swh-input" type="text" data-set="quoteText" value="${esc(cfg.quoteText)}" placeholder="${cfg.quoteMode === "fixed" ? "留空则显示内置句子" : "写一句自己的话，会加入每日轮换"}" maxlength="80">
                <span class="swh-field__hint">${cfg.quoteMode === "fixed" ? "一直显示这句话" : "留空则只用内置的句子"}</span>
            </div>
        </div>
    </div>
</section>

<section class="swh-optscard" data-setsec="weather">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.sun}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">天气</div><div class="swh-optscard__sub">天气卡片：当前天气与未来 3 天预报，数据来自 Open-Meteo（免费、无需密钥，需联网；区县名回退 OpenStreetMap 匹配）</div></div>
    </div>
    <div class="swh-form">
        <div class="swh-field">
            <label>城市</label>
            <div class="swh-field__ctl">
                <input class="swh-input" type="text" data-set="weatherCity" value="${esc(cfg.weatherCity)}" placeholder="成都（可填城市或区县）" maxlength="24">
                <button type="button" class="swh-btn swh-btn--mini" data-act="weather-refresh" title="按当前城市重新获取天气">${this.data.weather && this.data.weather.loading ? "更新中…" : "刷新天气"}</button>
                <span class="swh-field__hint">输入中文城市名，失焦自动保存并刷新；如「都江堰」「拉萨」</span>
            </div>
        </div>
    </div>
</section>

<section class="swh-optscard swh-cards-section" data-setsec="cards">
    <div class="swh-optscard__head swh-optscard__head--cards">
        <span class="swh-optscard__ico">${ICON.doc}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">卡片</div><div class="swh-optscard__sub">${isProTab ? "收费功能：Pro 联动卡片与授权；激活后可开启并调整顺序" : (this.viewScope === "dock" ? "只调整思源侧栏里显示的卡片，立即生效" : "打开、隐藏或调整卡片顺序；主页与思源侧栏可分别设置，立即生效")}</div></div>
        <div class="swh-seg swh-cardtab" role="group" aria-label="常规与 Pro 功能切换">
            <button type="button" class="${isProTab ? "" : "is-on"}" data-act="set-cards-tab" data-tab="normal" aria-pressed="${isProTab ? "false" : "true"}">常规</button>
            <button type="button" class="${isProTab ? "is-on" : ""}" data-act="set-cards-tab" data-tab="pro" aria-pressed="${isProTab ? "true" : "false"}">Pro</button>
        </div>
    </div>
    <div class="swh-cardplace" role="group" aria-label="卡片显示设置对象">
        <span class="swh-cardplace__label">设置对象</span>
        <div class="swh-seg swh-cardplace__seg">
            <button type="button" class="${cardsScope === "main" ? "is-on" : ""}" data-act="set-cards-scope" data-scope="main" aria-pressed="${cardsScope === "main" ? "true" : "false"}">主页</button>
            <button type="button" class="${cardsScope === "dock" ? "is-on" : ""}" data-act="set-cards-scope" data-scope="dock" aria-pressed="${cardsScope === "dock" ? "true" : "false"}">思源侧栏</button>
        </div>
        <span class="swh-cardplace__hint">${cardsScope === "dock" ? "仅调整思源右侧栏里的个人主页，主页面不受影响" : "仅调整个人主页页签，思源侧栏不受影响"}</span>
    </div>
    ${isProTab ? `<div class="swh-look swh-gstylecfg">
        <div class="swh-look__row">
            <span class="swh-look__label">图库风格</span>
            <div class="swh-seg" role="group" aria-label="光影图库图片展示风格">${GALLERY_STYLES.map((st) => `<button type="button" class="${(GALLERY_STYLE_KEYS.includes(cfg.galleryStyle) ? cfg.galleryStyle : "collage") === st.key ? "is-on" : ""}" data-act="set-gstyle" data-style="${st.key}" title="${esc(st.desc)}">${st.label}</button>`).join("")}</div>
        </div>
    </div>` : ""}
    <div class="swh-toggles${isProTab ? " swh-toggles--pro" : ""}">
        ${shownCards.map((c) => {
            const locked = PRO_CARD_KEYS.includes(c.key) && !proInfo;
            const off = (c.key === "gallery" && galleryOff) || (c.key === "project" && projectOff) || (c.key === "reader" && readerOff);
            const desc = locked
                ? `${c.desc}（${["subscriptions", "assets", "movies"].includes(c.key) ? "Pro 功能" : "Pro 联动"}，需激活 Pro 后可用）`
                : (off ? `${c.desc}（当前未启用或未下载）` : c.desc);
            return toggle(c.key, c.label, desc, !hidden.includes(c.key) && !off && !locked, locked || off, locked);
        }).join("")}
        <div class="swh-toggles__foot"><span>${isProTab ? "Pro 卡片需激活 Pro 授权后才能显示（联动卡片需同时启用对应插件）" : (this.viewScope === "dock" ? "拖动卡片把手或用右侧小箭头调整顺序，右键把手可取消展示；仅影响思源侧栏" : "拖动卡片左上角把手，或用这里的小箭头调整顺序；主页与侧栏分别保存")}</span><button type="button" class="swh-btn swh-btn--mini" data-act="cards-reset" data-scope="${cardsTab}">全部显示</button></div>
    </div>
</section>

${isProTab ? `<section class="swh-optscard swh-procard" data-setsec="pro">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.heartFill}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">Pro 授权</div><div class="swh-optscard__sub">「订阅管理」「我的装备」「影视库」「书房」「光影图库」「项目节点」卡片需要激活码；激活后开关与对应页面才会解锁，离线校验、不联网</div></div>
    </div>
    <div class="swh-procard__row">
        <div class="swh-procard__line">
            <span class="swh-prostatus${proInfo ? " is-on" : ""}">${proInfo ? `${ICON.check}已激活` : "未激活"}</span>
            <span class="swh-procard__meta">${proInfo ? `${esc(proInfo.payload.n)} · ${esc(fmtLicenseExpiry(proInfo.payload))}` : "激活码只保存在本机配置里，可随时更换或移除"}</span>
        </div>
        <button type="button" class="swh-btn swh-btn--mini${proInfo ? "" : " swh-btn--primary"}" data-act="license-open">${proInfo ? "更换激活码" : "输入激活码"}</button>
    </div>
</section>` : ""}

<section class="swh-optscard" data-setsec="reader">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.calendar}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">阅读与记录</div><div class="swh-optscard__sub">文档数量、日历与随手记的归宿</div></div>
    </div>
    <div class="swh-form">
        <div class="swh-field">
            <label>最近文档数量</label>
            <div class="swh-field__ctl"><input class="swh-input swh-input--num" type="number" data-set="recentCount" min="3" max="30" value="${cfg.recentCount}"><span class="swh-field__unit">篇</span><span class="swh-field__hint">可填 3 – 30</span></div>
        </div>
        <div class="swh-field">
            <label>随手记显示数量</label>
            <div class="swh-field__ctl"><input class="swh-input swh-input--num" type="number" data-set="noteCount" min="3" max="30" value="${cfg.noteCount}"><span class="swh-field__unit">条</span><span class="swh-field__hint">主页卡片上显示的条数</span></div>
        </div>
        <div class="swh-field">
            <label>每周起始</label>
            <div class="swh-field__ctl">
                <div class="swh-seg">
                    <button type="button" class="${cfg.weekStart === 1 ? "is-on" : ""}" data-act="set-weekstart" data-val="1">星期一</button>
                    <button type="button" class="${cfg.weekStart === 0 ? "is-on" : ""}" data-act="set-weekstart" data-val="0">星期日</button>
                </div>
            </div>
        </div>
        <div class="swh-field">
            <label>日记笔记本</label>
            <div class="swh-field__ctl">
                ${this.ddHTML("diaryNotebook", this.notebookLabel(cfg.diaryNotebook))}
                <span class="swh-field__hint">在日历里新建日记时写进这个笔记本</span>
            </div>
        </div>
        <div class="swh-field">
            <label>日记路径模板</label>
            <div class="swh-field__ctl">
                <input class="swh-input" type="text" data-set="diaryPath" value="${esc(cfg.diaryPath)}" placeholder="/日记/{yyyy}/{yyyy-MM-dd}">
                <span class="swh-field__hint">支持 {yyyy} {MM} {dd} {yyyy-MM-dd}</span>
            </div>
        </div>
        <div class="swh-field">
            <label>随手记归宿</label>
            <div class="swh-field__ctl">
                <div class="swh-seg">
                    <button type="button" class="${cfg.noteMode !== "append" ? "is-on" : ""}" data-act="set-note-mode" data-val="local">仅保存在本地</button>
                    <button type="button" class="${cfg.noteMode === "append" ? "is-on" : ""}" data-act="set-note-mode" data-val="append">同时追加到笔记</button>
                </div>
                <span class="swh-field__hint">${cfg.noteMode === "append" ? "每条随记会以列表项追加到所选文档末尾" : "只保存在插件自己的存储里"}</span>
            </div>
        </div>
        ${cfg.noteMode === "append" ? `
        <div class="swh-field">
            <label>追加到</label>
            <div class="swh-field__ctl">
                <button type="button" class="swh-docpick" data-act="note-doc-pick">${cfg.noteDoc && cfg.noteDoc.id ? `${ICON.doc}<span>${esc(cfg.noteDoc.title || cfg.noteDoc.id)}</span>` : `${ICON.doc}<span>选择要追加到的笔记…</span>`}</button>
                <span class="swh-field__hint">点击更换目标文档</span>
            </div>
        </div>` : ""}
    </div>
</section>

<section class="swh-optscard" data-setsec="data">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.clock}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">启动与数据</div><div class="swh-optscard__sub">启动行为、使用时长与本地数据</div></div>
    </div>
    <div class="swh-toggles">
        <div class="swh-toggle">
            <div class="swh-toggle__tx"><b>打开思源时进入主页</b><span>开启后，每次启动思源自动打开个人主页；下次启动生效</span></div>
            <button type="button" class="swh-switch${cfg.openOnLaunch ? " is-on" : ""}" role="switch" aria-checked="${cfg.openOnLaunch ? "true" : "false"}" data-act="toggle-launch" data-on="${cfg.openOnLaunch ? 0 : 1}" title="${cfg.openOnLaunch ? "点击关闭" : "点击开启"}"><i></i></button>
        </div>
        <div class="swh-toggle">
            <div class="swh-toggle__tx"><b>关闭所有页签时打开个人主页</b><span>把所有页签都关掉后自动打开个人主页；最后一个关的是个人主页时不触发</span></div>
            <button type="button" class="swh-switch${cfg.openHomeOnCloseAll ? " is-on" : ""}" role="switch" aria-checked="${cfg.openHomeOnCloseAll ? "true" : "false"}" data-act="toggle-closeall" data-on="${cfg.openHomeOnCloseAll ? 0 : 1}" title="${cfg.openHomeOnCloseAll ? "点击关闭" : "点击开启"}"><i></i></button>
        </div>
    </div>
    <div class="swh-form">
        <div class="swh-field">
            <label>使用时长</label>
            <div class="swh-field__ctl">
                <span class="swh-field__val">今日累计 <b class="swh-usage-today">${esc(fmtUsage(todaySec))}</b>${this.plugin.usage.since ? ` · 自 ${esc(this.plugin.usage.since)} 起记录` : ""}</span>
                <button type="button" class="swh-btn swh-btn--mini" data-act="usage-clear">清空记录</button>
                <span class="swh-field__hint">窗口可见且 10 分钟内有操作时，后台每 30 秒记一次</span>
            </div>
        </div>
    </div>
    <div class="swh-about">个人主页 v${VERSION} · 数据保存在本地 <code>data/storage/petal/${esc(this.plugin.name)}</code>，随思源同步；不联网、不上传任何内容</div>
</section>
</div>`;
    }

    /* ---------------- 搜索 ---------------- */

    focusSearch() {
        const input = this.el.querySelector('[data-filter="q"]');
        if (input && this.isVisible()) {
            input.focus();
            input.select();
        }
    }

    onSearchInput(val) {
        this.ui.search.q = String(val || "");
        clearTimeout(this._searchTimer);
        if (!this.ui.search.q.trim()) {
            this.ui.search.items = [];
            this.ui.search.open = false;
            this.ui.search.error = "";
            this.renderSearchPop();
            return;
        }
        this._searchTimer = setTimeout(async () => {
            const q = this.ui.search.q.trim();
            if (!q) return;
            this.ui.search.loading = true;
            this.ui.search.open = true;
            this.ui.search.error = "";
            this.renderSearchPop();
            try {
                const items = await this.plugin.searchDocs(q);
                if (this.detached || this.ui.search.q.trim() !== q) return;
                this.ui.search.items = items;
                this.ui.search.active = items.length ? 0 : -1;
            } catch (e) {
                if (this.ui.search.q.trim() !== q) return;
                this.ui.search.items = [];
                this.ui.search.error = (e && e.message) || "搜索失败";
            }
            this.ui.search.loading = false;
            this.renderSearchPop();
        }, 220);
    }

    closeSearchPop() {
        this.ui.search.open = false;
        this.ui.search.active = -1;
        this.renderSearchPop();
    }

    syncSearchPop() {
        if (this.ui.search.open) this.renderSearchPop();
        else if (this.searchPop) this.searchPop.hidden = true;
    }

    renderSearchPop() {
        if (!this.searchPop) return;
        const s = this.ui.search;
        const input = this.el.querySelector('[data-filter="q"]');
        if (!s.open || !input || !this.isVisible()) {
            this.searchPop.hidden = true;
            return;
        }
        const rect = input.closest(".swh-search").getBoundingClientRect();
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - 460));
        const width = Math.max(380, Math.min(Math.max(rect.width + 40, 420), window.innerWidth - left - 16));
        this.searchPop.style.left = left + "px";
        this.searchPop.style.top = (rect.bottom + 10) + "px";
        this.searchPop.style.width = width + "px";
        let inner = "";
        if (s.loading && !s.items.length) {
            inner = `<div class="swh-spop__empty">正在搜索…</div>`;
        } else if (s.error) {
            inner = `<div class="swh-spop__empty">搜索失败：${esc(s.error)}</div>`;
        } else if (!s.items.length) {
            inner = `<div class="swh-spop__empty">没有找到「${esc(s.q.trim())}」相关的文档</div>`;
        } else {
            inner = s.items.map((it, i) => `
<button type="button" class="swh-spop__row${i === s.active ? " is-on" : ""}" data-act="search-open" data-id="${esc(it.id)}" data-idx="${i}">
    <span class="swh-spop__ico">${ICON.doc}</span>
    <span class="swh-spop__tx">
        <span class="swh-spop__t">${richText(it.title)}</span>
        <span class="swh-spop__s">${it.snippet ? richText(it.snippet) : esc(it.path || "")}</span>
    </span>
    <span class="swh-spop__path">${esc(it.path || "")}</span>
</button>`).join("");
        }
        this.searchPop.innerHTML = inner + `<div class="swh-spop__foot">${s.items.length ? `<span>${s.items.length} 篇文档</span><span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>` : `<span>支持标题与正文全文搜索</span>`}</div>`;
        this.searchPop.hidden = false;
    }

    openSearchItem(it) {
        if (!it) return;
        this._docs.set(it.id, { id: it.id, title: it.plain || stripTags(it.title), path: it.path || "" });
        this.ui.search.open = false;
        this.ui.search.active = -1;
        this.renderSearchPop();
        this.plugin.openDoc(it.id);
    }

    /* ---------------- 常用文档操作 ---------------- */

    docInfo(id) {
        if (this._docs.has(id)) return this._docs.get(id);
        const item = this.plugin.quick.items.find((it) => it.id === id);
        if (item) return { id: item.id, title: item.title, path: item.path };
        return { id, title: "未命名文档", path: "" };
    }

    pinDoc(doc, group) {
        const q = this.plugin.quick;
        if (!doc || !doc.id) return false;
        if (q.items.some((it) => it.id === doc.id)) return false;
        const gid = group && q.groups.some((g) => g.id === group) ? group : "default";
        q.items.push({ id: String(doc.id), title: String(doc.title || "未命名文档"), path: String(doc.path || ""), group: gid });
        this.plugin.saveQuick();
        return true;
    }

    unpinDoc(id) {
        const q = this.plugin.quick;
        const i = q.items.findIndex((it) => it.id === id);
        if (i === -1) return false;
        q.items.splice(i, 1);
        this.plugin.saveQuick();
        return true;
    }

    async addNote() {
        if (this._noteSaving) return;
        const pageMode = this.page === "notes";
        const raw = pageMode ? String(this.draftNotePage || "") : String(this.draftNote || "");
        const text = raw.trim();
        if (!text) { showMessage("先写点什么再记录", 2000, "error"); return; }
        this._noteSaving = true;
        try {
            const p = this.plugin;
            const item = { id: uid("n"), text: text.slice(0, 2000), ts: Date.now() };
            p.notes.items.unshift(item);
            if (p.notes.items.length > 500) p.notes.items.length = 500;
            await p.saveNotes();
            if (pageMode) this.draftNotePage = ""; else this.draftNote = "";
            this.ui.note = this.ui.note || { filter: "all", q: "" };
            if (pageMode) { this.ui.note.q = ""; this.ui.note.filter = "all"; }
            const cfg = p.config;
            if (cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id) {
                try {
                    const md = `- ${fmtNoteTime(item.ts)} ${item.text.replace(/\r?\n+/g, " ")}`;
                    await post("/api/block/appendBlock", { dataType: "markdown", data: md, parentID: cfg.noteDoc.id });
                } catch (e) {
                    showMessage("已记到本地，追加到笔记失败：" + ((e && e.message) || e), 3800, "error");
                }
            }
            if (this.detached) return;
            this.render();
            if (pageMode) {
                const ta = this.el && this.el.querySelector('[data-draft="note-page"]');
                if (ta) ta.focus();
            }
            showMessage("已记录", 1500);
        } finally {
            this._noteSaving = false;
        }
    }

    async deleteNote(id) {
        const p = this.plugin;
        const i = p.notes.items.findIndex((n) => n.id === id);
        if (i === -1) return;
        p.notes.items.splice(i, 1);
        await p.saveNotes();
        if (this.page === "notes") this.refreshNotesPage(); else this.render();
    }

    async toggleNotePin(id) {
        const p = this.plugin;
        const n = p.notes && p.notes.items.find((x) => x.id === id);
        if (!n) return;
        n.pinned = !n.pinned;
        await p.saveNotes();
        if (this.page === "notes") this.refreshNotesPage(); else this.render();
        showMessage(n.pinned ? "已置顶" : "已取消置顶", 1300);
    }

    startNoteEdit(id) {
        const n = this.plugin.notes && this.plugin.notes.items.find((x) => x.id === id);
        if (!n) return;
        this.noteEditId = id;
        this.noteEditText = n.text;
        if (this.page === "notes") this.refreshNotesPage(true); else this.render();
        const inp = this.el && this.el.querySelector("[data-note-edit]");
        if (inp) {
            inp.focus();
            try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* ignore */ }
        }
    }

    saveNoteEdit() {
        const id = this.noteEditId;
        if (!id) return false;
        const p = this.plugin;
        const n = p.notes && p.notes.items.find((x) => x.id === id);
        if (!n) { this.noteEditId = ""; this.noteEditText = ""; this.refreshNotesPage(); return false; }
        const tx = String(this.noteEditText != null ? this.noteEditText : "").trim();
        if (!tx) {
            showMessage("随记内容不能为空", 1800, "error");
            const inp = this.el && this.el.querySelector("[data-note-edit]");
            if (inp) inp.focus();
            return false;
        }
        n.text = tx.slice(0, 2000);
        this.noteEditId = "";
        this.noteEditText = "";
        p.saveNotes();
        this.refreshNotesPage();
        showMessage("已更新随记", 1400);
        return true;
    }

    cancelNoteEdit() {
        this.noteEditId = "";
        this.noteEditText = "";
        this.refreshNotesPage();
    }

    async copyNote(id) {
        const n = this.plugin.notes && this.plugin.notes.items.find((x) => x.id === id);
        if (!n) return;
        let ok = false;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(n.text);
                ok = true;
            }
        } catch (e) { /* fallback below */ }
        if (!ok) {
            const ta = document.createElement("textarea");
            ta.value = n.text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
            ta.remove();
        }
        showMessage(ok ? "已复制随记" : "复制失败，请手动选择内容", 1600, ok ? "" : "error");
    }

    async noteToTodo(id) {
        const p = this.plugin;
        const n = p.notes && p.notes.items.find((x) => x.id === id);
        if (!n) return;
        const text = String(n.text || "").replace(/\s+/g, " ").trim().slice(0, 200);
        if (!text) return;
        if (!p.todos) p.todos = normalizeTodos(null);
        const today = fmtDateKey(new Date());
        if (p.todos.items.some((t) => !t.done && t.date === today && t.text === text)) {
            showMessage("今日待办里已有这条", 1800);
            return;
        }
        p.todos.items.unshift({ id: uid("t"), text, done: false, date: today, ts: Date.now() });
        await p.saveTodos();
        showMessage("已加到今日待办", 1500);
    }

    /* ---------------- 日历操作 ---------------- */

    changeMonth(delta) {
        const cur = new Date(this.ui.cal.y, this.ui.cal.m + delta, 1);
        this.ui.cal.y = cur.getFullYear();
        this.ui.cal.m = cur.getMonth();
        this.render();
        const y = this.ui.cal.y;
        const m = this.ui.cal.m;
        this.fetchMonthDots(y, m).then((dots) => {
            if (this.detached) return;
            if (this.ui.cal.y !== y || this.ui.cal.m !== m) return;
            this.data.dots = dots || {};
            this.render();
        }).catch(() => { /* ignore */ });
    }

    async openDayModal(key) {
        const d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
        const wk = WEEKDAY_CN[d.getDay()];
        const title = `${d.getMonth() + 1}月${d.getDate()}日 · 周${wk}`;
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${title}</div><div class="swh-modal__sub">这一天新建的文档；也可以直接新建这一天的日记</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-daylist" data-daylist><div class="swh-daylist__empty">正在查看…</div></div>
<div class="swh-modal__foot"><span class="swh-modal__hint">日记路径：${esc(this.plugin.config.diaryPath)}</span><button type="button" class="swh-btn swh-btn--primary" data-act="day-new" data-day="${key}">${ICON.plus}<span>新建这一天日记</span></button></div>`, "swh-modal__box--day", "day");
        let rows = [];
        try {
            rows = await post("/api/query/sql", {
                stmt: `select id, content, hpath, created from blocks where type='d' and created >= '${sqlDay(d)}000000' and created <= '${sqlDay(d)}235959' order by created desc limit 40`
            });
        } catch (e) { rows = []; }
        if (!this.modalEl || this._modalKey !== "day") return;
        const listEl = this.modalEl.querySelector("[data-daylist]");
        if (!listEl) return;
        if (!Array.isArray(rows) || !rows.length) {
            listEl.innerHTML = `<div class="swh-daylist__empty">这一天还没有新建文档</div>`;
        } else {
            listEl.innerHTML = rows.map((r) => `
<button type="button" class="swh-daydoc" data-act="day-open" data-id="${esc(r.id)}">
    <span class="swh-daydoc__ico">${ICON.doc}</span>
    <span class="swh-daydoc__tx"><span class="swh-daydoc__t">${esc(r.content || "未命名文档")}</span><span class="swh-daydoc__p">${esc(r.hpath || "")}</span></span>
</button>`).join("");
        }
    }

    async createDiaryForDay(key) {
        try {
            const res = await this.plugin.createDiary(key);
            if (!res || !res.id) throw new Error("没有创建成功");
            this.closeModal();
            showMessage(res.existed ? "已打开这一天的日记" : "已新建这一天的日记", 1800);
            this.plugin.openDoc(res.id);
            this.load();
        } catch (e) {
            showMessage("新建日记失败：" + ((e && e.message) || e), 3800, "error");
        }
    }

    /* ---------------- 弹窗 ---------------- */

    openLicense(pendingCard) {
        const code = String(this.plugin.config.proKey || "");
        const pro = this.plugin.proInfo();
        const active = !!pro;
        const pending = PRO_CARD_KEYS.includes(pendingCard) ? pendingCard : "";
        const meta = pending ? CARDS.find((c) => c.key === pending) : null;
        const lead = pending && meta
            ? `输入激活码解锁「${meta.label}」${["subscriptions", "assets", "movies"].includes(pending) ? "Pro 卡片" : "联动卡片"}；激活后开关会同时打开。`
            : "输入激活码解锁「订阅管理」「我的装备」「影视库」「书房」「光影图库」「项目节点」Pro 卡片。";
        const status = active ? `<div class="swh-license__cur">当前授权：${esc(pro.payload.n)} · ${esc(fmtLicenseExpiry(pro.payload))}</div>` : "";
        const root = this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${active ? "更换激活码" : "激活 Pro"}</div><div class="swh-modal__sub">Pro 高级与联动卡片 · 离线校验，不联网</div></div>
    <div class="swh-license__contact" title="Pro 功能 5 元，需要可联系 VX：tiyu454"><span class="swh-license__contact-t">Pro 功能 5 元，需要可联系</span><span class="swh-license__contact-v">VX：tiyu454</span></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-license">
    <div class="swh-license__lead">${lead}</div>
    ${status}
    <textarea class="swh-license__input" data-license-input spellcheck="false" autocomplete="off" placeholder="粘贴激活码 SWC1.xxxx.xxxx">${esc(code)}</textarea>
    <div class="swh-license__err" data-license-err></div>
    <div class="swh-license__tip">在「设置 → Pro 授权」里也可以随时输入或更换；激活码只保存在本机配置中。</div>
</div>
<div class="swh-modal__foot">
    ${active ? `<button type="button" class="swh-btn swh-btn--ghost" data-act="license-remove">移除授权</button>` : `<span class="swh-modal__hint">激活后立即生效</span>`}
    <div class="swh-license__acts">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="modal-primary">${active ? "保存" : "激活"}</button>
    </div>
</div>`, "swh-modal__box--license", "license");
        this._licensePending = pending;
        if (root) {
            const ta = root.querySelector("[data-license-input]");
            if (ta) {
                ta.addEventListener("input", () => {
                    const er = root.querySelector("[data-license-err]");
                    if (er) er.textContent = "";
                });
                ta.addEventListener("keydown", (e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        this.activateLicenseFromModal();
                    }
                });
                setTimeout(() => {
                    try { ta.focus(); ta.select(); } catch (e) { /* ignore */ }
                }, 30);
            }
        }
    }

    licenseError(msg) {
        const el = this.modalEl && this.modalEl.querySelector("[data-license-err]");
        if (el) el.textContent = msg || "";
        if (msg) showMessage(msg, 2200);
    }

    async activateLicenseFromModal() {
        const ta = this.modalEl && this.modalEl.querySelector("[data-license-input]");
        if (!ta) return;
        const raw = String(ta.value || "").replace(/\s+/g, "");
        const res = verifyLicenseCode(raw);
        if (!res.ok) { this.licenseError(res.error || "激活码无效"); return; }
        const p = this.plugin;
        const pending = this._licensePending || "";
        p.config.proKey = raw;
        p._pro = Object.assign({}, res, { raw });
        if (pending && PRO_CARD_KEYS.includes(pending)) {
            const clean = (arr) => (Array.isArray(arr) ? arr.filter((k) => k !== pending) : []);
            p.config.hiddenCards = clean(p.config.hiddenCards);
            p.config.dockHiddenCards = clean(p.config.dockHiddenCards);
        }
        await p.saveConfigNow();
        this._licensePending = "";
        this.closeModal();
        this.render();
        let pendingMsg = "";
        if (pending) {
            const pm = {
                gallery: { pkg: "swc-gallery", pname: "光影图库", card: "光影图库" },
                project: { pkg: "swc-project-hub", pname: "项目管家", card: "项目节点" },
                reader: { pkg: "swc-reader", pname: "书房", card: "书房" }
            }[pending];
            if (pm) {
                const on = await this.pluginEnabled(pm.pkg);
                if (this.detached) return;
                pendingMsg = on ? `已激活 Pro，已开启「${pm.card}」卡片` : `已激活 Pro；${pm.pname}插件未启用，启用后可打开卡片`;
            } else {
                const meta = CARDS.find((c) => c.key === pending);
                pendingMsg = meta ? `已激活 Pro，已开启「${meta.label}」卡片` : "已激活 Pro，Pro 卡片已解锁";
            }
        }
        showMessage(pendingMsg || "已激活 Pro，Pro 卡片已解锁", pendingMsg && pendingMsg.includes("未启用") ? 2800 : 2400);
        this.load();
    }

    async removeLicense() {
        const p = this.plugin;
        p.config.proKey = "";
        p._pro = null;
        this._licensePending = "";
        await p.saveConfigNow();
        this.closeModal();
        this.render();
        showMessage("已移除 Pro 授权，Pro 卡片已锁定", 2200);
    }

    openModal(inner, boxClass, key) {
        this.closeModal();
        this._modalKey = key || "";
        const root = document.createElement("div");
        root.className = "swh-modal" + (boxClass && boxClass.indexOf("--look") >= 0 ? " swh-modal--look" : "");
        root.innerHTML = `<div class="swh-modal__box ${boxClass || ""}" role="dialog" aria-modal="true">${inner}</div>`;
        document.body.appendChild(root);
        this.modalEl = root;
        root.addEventListener("mousedown", (e) => {
            if (e.target === root) this.closeModal();
        });
        root.addEventListener("click", (e) => {
            if (this.detached) return;
            const dd = e.target.closest && e.target.closest(".swh-dd");
            if (dd && root.contains(dd)) { this.toggleDD(dd); return; }
            const t = e.target.closest && e.target.closest("[data-act]");
            if (!t || !root.contains(t)) return;
            this.handleAction(t, e);
        });
        root.addEventListener("error", this._onImgErr, true);
        root.addEventListener("keydown", (e) => {
            const t = e.target;
            if (t && t.dataset && t.dataset.movDbq !== undefined && !e.isComposing && e.keyCode !== 229 && e.key === "Enter") {
                e.preventDefault();
                this.searchDoubanInModal();
            }
        });
        root.addEventListener("input", (e) => {
            const t = e.target;
            if (t && t.dataset && t.dataset.pick === "q") this.onPickInput(t.value);
        });
        root.addEventListener("keydown", (e) => {
            const t = e.target;
            if (e.key === "Escape") { e.stopPropagation(); this.closeModal(); return; }
            if (this._modalKey === "gallery" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
                e.preventDefault();
                this.galleryStep(e.key === "ArrowRight" ? 1 : -1);
                return;
            }
            if (e.key === "Enter" && t && t.tagName === "INPUT" && t.type !== "checkbox") {
                if (t.dataset && t.dataset.pick === "q") {
                    if (this.ui.pick.pending || this.ui.pick.loading) { e.preventDefault(); return; }
                    const first = this.ui.pick.items[0];
                    if (first) { e.preventDefault(); this.pickRowClick(first.id); }
                } else if (this._modalKey === "bmgroups" && t.dataset && t.dataset.bmgNew !== undefined) {
                    const add = root.querySelector('[data-act="bmg-add"]');
                    if (add && !add.disabled) { e.preventDefault(); add.click(); }
                } else if (this._modalKey === "bmgroups" && t.dataset && t.dataset.bmgName !== undefined) {
                    const save = root.querySelector('[data-act="bmg-rename-save"]');
                    if (save) { e.preventDefault(); save.click(); }
                } else {
                    const primary = root.querySelector('[data-act="modal-primary"]');
                    if (primary) { e.preventDefault(); primary.click(); }
                }
            }
        });
        return root;
    }

    closeModal() {
        if (this.ddEl) this.closeDD();
        if (this.modalEl) {
            this.modalEl.remove();
            this.modalEl = null;
        }
        this._modalKey = "";
        this._confirm = null;
    }

    confirmModal(opts) {
        this._modalKey = "confirm";
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${esc(opts.title || "确认")}</div>${opts.desc ? `<div class="swh-modal__sub">${esc(opts.desc)}</div>` : ""}</div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-modal__foot swh-modal__foot--end">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
    <button type="button" class="swh-btn ${opts.danger ? "swh-btn--danger" : "swh-btn--primary"}" data-act="confirm-ok">${esc(opts.okLabel || "确定")}</button>
</div>`, "swh-modal__box--sm", "confirm");
        this._confirm = opts.onOk || null;
    }

    /* ---------------- 今日待办 ---------------- */

    addTodo(text) {
        const p = this.plugin;
        const raw = typeof text === "string" ? text : String(this.draftTodo || "");
        const tx = raw.trim();
        if (!tx) { showMessage("先写下要做的事", 1800, "error"); return false; }
        if (!p.todos) p.todos = normalizeTodos(null);
        p.todos.items.unshift({ id: uid("t"), text: tx.slice(0, 200), done: false, date: fmtDateKey(new Date()), ts: Date.now() });
        this.draftTodo = "";
        p.saveTodos();
        const keepFocus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.draft === "todo";
        this.render();
        if (keepFocus) {
            const inp = this.el.querySelector('[data-draft="todo"]');
            if (inp) inp.focus();
        }
        return true;
    }

    toggleTodo(id) {
        const p = this.plugin;
        const t = p.todos.items.find((x) => x.id === id);
        if (!t) return;
        t.done = !t.done;
        p.saveTodos();
        this.render();
    }

    delTodo(id) {
        const p = this.plugin;
        const i = p.todos.items.findIndex((x) => x.id === id);
        if (i === -1) return;
        p.todos.items.splice(i, 1);
        p.saveTodos();
        this.render();
    }

    tomorrowTodo(id) {
        const p = this.plugin;
        const t = p.todos.items.find((x) => x.id === id);
        if (!t) return;
        const d = new Date();
        d.setDate(d.getDate() + 1);
        t.date = fmtDateKey(d);
        p.saveTodos();
        this.render();
        showMessage("已移到明天", 1400);
    }

    todayTodo(id) {
        const p = this.plugin;
        const t = p.todos.items.find((x) => x.id === id);
        if (!t) return;
        t.date = fmtDateKey(new Date());
        p.saveTodos();
        this.render();
        showMessage("已移到今天", 1400);
    }

    toggleTodoImportant(id) {
        const p = this.plugin;
        const t = p.todos && p.todos.items.find((x) => x.id === id);
        if (!t) return;
        t.important = !t.important;
        p.saveTodos();
        this.render();
        showMessage(t.important ? "已标为重要" : "已取消重要", 1300);
    }

    startTodoEdit(id) {
        const t = this.plugin.todos && this.plugin.todos.items.find((x) => x.id === id);
        if (!t) return;
        this.todoEditId = id;
        this.todoEditText = t.text;
        this.render();
        const inp = this.el && this.el.querySelector("[data-todo-edit]");
        if (inp) {
            inp.focus();
            try { inp.select(); } catch (e) { /* ignore */ }
        }
    }

    saveTodoEdit() {
        const id = this.todoEditId;
        if (!id) return false;
        const p = this.plugin;
        const t = p.todos && p.todos.items.find((x) => x.id === id);
        if (!t) { this.todoEditId = ""; this.todoEditText = ""; return false; }
        const tx = String(this.todoEditText != null ? this.todoEditText : "").trim();
        if (!tx) {
            showMessage("待办内容不能为空", 1800, "error");
            const inp = this.el && this.el.querySelector("[data-todo-edit]");
            if (inp) inp.focus();
            return false;
        }
        t.text = tx.slice(0, 300);
        this.todoEditId = "";
        this.todoEditText = "";
        p.saveTodos();
        this.render();
        showMessage("已更新待办", 1400);
        return true;
    }

    cancelTodoEdit() {
        this.todoEditId = "";
        this.todoEditText = "";
        this.render();
    }

    openTodoDateModal(id) {
        const t = this.plugin.todos && this.plugin.todos.items.find((x) => x.id === id);
        if (!t) return;
        const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return fmtDateKey(d); };
        const quick = [["今天", day(0)], ["明天", day(1)], ["后天", day(2)], ["一周后", day(7)]];
        const cur = /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || "")) ? t.date : day(0);
        const quickHTML = quick.map(([lab, dk]) => `<button type="button" class="${dk === cur ? "is-on" : ""}" data-act="todo-date-quick" data-id="${esc(id)}" data-d="${dk}">${lab}</button>`).join("");
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">安排日期</div><div class="swh-modal__sub">${esc(t.text)}</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-tododatemodal">
    <div class="swh-tododates swh-tododatequick" role="group" aria-label="快捷日期">${quickHTML}</div>
    <label class="swh-tododatefield"><span>指定日期</span><input type="date" data-todo-date-input value="${esc(cur)}"></label>
</div>
<div class="swh-modal__foot swh-modal__foot--end">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="modal-primary">保存</button>
</div>`, "swh-modal__box--sm", "tododate");
        this._todoDateId = id;
    }

    setTodoDate(id, dateKey) {
        const p = this.plugin;
        const t = p.todos && p.todos.items.find((x) => x.id === id);
        if (!t) return false;
        const dk = String(dateKey || "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) { showMessage("请选择有效日期", 1800, "error"); return false; }
        t.date = dk;
        p.saveTodos();
        this.render();
        showMessage(`已安排到 ${dk.slice(5)}`, 1500);
        return true;
    }

    addTodoPage() {
        const p = this.plugin;
        const tx = String(this.draftTodoPage || "").trim();
        if (!tx) { showMessage("先写下要做的事", 1800, "error"); return false; }
        if (!p.todos) p.todos = normalizeTodos(null);
        const ui = this.ui.todo || (this.ui.todo = { filter: "today", date: "today" });
        let dateKey = fmtDateKey(new Date());
        if (ui.date === "tomorrow") {
            const d = new Date();
            d.setDate(d.getDate() + 1);
            dateKey = fmtDateKey(d);
        }
        p.todos.items.unshift({ id: uid("t"), text: tx.slice(0, 200), done: false, date: dateKey, ts: Date.now() });
        this.draftTodoPage = "";
        ui.q = "";
        ui.imp = false;
        ui.filter = ui.date === "tomorrow" ? "tomorrow" : "today";
        p.saveTodos();
        this.render();
        const inp = this.el && this.el.querySelector('[data-draft="todo-page"]');
        if (inp) inp.focus();
        return true;
    }

    clearDoneTodos() {
        const p = this.plugin;
        const items = (p.todos && p.todos.items) || [];
        const n = items.filter((t) => t.done).length;
        if (!n) return;
        this.confirmModal({
            title: "清除已完成待办",
            desc: `将删除全部 ${n} 条已完成的待办，删除后无法恢复。`,
            okLabel: "清除",
            danger: true,
            onOk: () => {
                p.todos.items = p.todos.items.filter((t) => !t.done);
                p.saveTodos();
                if (this.page === "todos") this.render();
                showMessage("已清除已完成待办", 1500);
            }
        });
    }

    /* ---------------- 快速捕获 ---------------- */

    openCapture(tab) {
        const live = this.modalEl && this.modalEl.querySelector("[data-cap-text]");
        if (live) this._capText = live.value;
        if (!this.modalEl) this._capText = "";
        this._capTab = tab === "todo" ? "todo" : "note";
        const root = this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">快速捕获</div><div class="swh-modal__sub">想到什么先记下来 · ${esc(isMac() ? "⌘⇧N" : "Ctrl Shift N")} 随时呼出，回车保存（Shift + Enter 换行）</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-cap">
    <div class="swh-seg swh-cap__tabs">
        <button type="button" class="${this._capTab === "note" ? "is-on" : ""}" data-act="cap-tab" data-tab="note">记一条随记</button>
        <button type="button" class="${this._capTab === "todo" ? "is-on" : ""}" data-act="cap-tab" data-tab="todo">加一条今日待办</button>
    </div>
    <textarea class="swh-cap__input" data-cap-text rows="4" placeholder="${this._capTab === "todo" ? "今天要做什么…" : "此刻的想法、摘抄、灵感…"}">${esc(this._capText || "")}</textarea>
</div>
<div class="swh-modal__foot"><span class="swh-modal__hint">${this._capTab === "todo" ? "保存后出现在首页「今日待办」" : "保存后出现在首页「随手记」"}</span><button type="button" class="swh-btn swh-btn--primary" data-act="cap-save">保存</button></div>`, "swh-modal__box--cap", "capture");
        const ta = root.querySelector("[data-cap-text]");
        if (ta) {
            ta.addEventListener("input", () => { this._capText = ta.value; });
            ta.addEventListener("keydown", (e) => {
                if (!e.isComposing && e.keyCode !== 229 && e.key === "Enter" && !e.shiftKey && !e.altKey) { e.preventDefault(); this.saveCapture(); }
            });
            setTimeout(() => ta.focus(), 30);
        }
    }

    async saveCapture() {
        if (this._capSaving) return;
        const ta = this.modalEl && this.modalEl.querySelector("[data-cap-text]");
        const text = String((ta ? ta.value : this._capText) || "").trim();
        if (!text) { showMessage(this._capTab === "todo" ? "先写下要做的事" : "先写点什么再记录", 1800, "error"); return; }
        const tab = this._capTab;
        if (tab === "todo") {
            const p = this.plugin;
            p.todos.items.unshift({ id: uid("t"), text: text.slice(0, 200), done: false, date: fmtDateKey(new Date()), ts: Date.now() });
            p.saveTodos();
            this.closeModal();
            if (this.page !== "home") this.page = "home";
            this.render();
            showMessage("已加到今日待办", 1500);
            return;
        }
        this._capSaving = true;
        try {
            const p = this.plugin;
            const item = { id: uid("n"), text: text.slice(0, 2000), ts: Date.now() };
            p.notes.items.unshift(item);
            if (p.notes.items.length > 500) p.notes.items.length = 500;
            await p.saveNotes();
            const cfg = p.config;
            if (cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id) {
                try {
                    const md = `- ${fmtNoteTime(item.ts)} ${item.text.replace(/\r?\n+/g, " ")}`;
                    await post("/api/block/appendBlock", { dataType: "markdown", data: md, parentID: cfg.noteDoc.id });
                } catch (e) {
                    showMessage("已记到本地，追加到笔记失败：" + ((e && e.message) || e), 3800, "error");
                }
            }
            if (this.detached) return;
            this.closeModal();
            if (this.page !== "home") this.page = "home";
            this.render();
            showMessage("已记录", 1500);
        } finally {
            this._capSaving = false;
        }
    }

    /* ---------------- 快捷键提示 ---------------- */

    openHelp() {
        const mod = isMac() ? "⌘" : "Ctrl ";
        const rows = [
            [`${mod}K`, "聚焦搜索框"],
            [`${mod}⇧N`, "快速捕获：记随记或加待办"],
            [`${mod}1 – ${mod}${this.navItems().length}`, `按顶栏顺序切换页面：${this.navItems().map((it) => it.label).join(" / ")}`],
            ["Enter", "在随记或快速捕获里保存（Shift + Enter 换行）"],
            ["Esc", "关闭弹窗 / 下拉 / 右键菜单"],
            ["右键文档", "打开、固定/取消固定、复制文档链接、复制块引用"],
            ["拖动手柄", "常用文档分组与条目可拖动排序"],
            ["拖动卡片把手", "主页卡片与右栏卡片的标题左侧把手：按住拖动调整顺序；右键主页卡片把手可切换整行显示或取消展示（取消后可在 设置 → 卡片 重新开启）"],
            ["点击热力格", "查看当天文档或新建日记"],
            ["点击节点前圆圈", "直接在项目管家里把该节点勾选完成"],
            ["切换图库风格", "光影图库卡片右上角的方块按钮循环切换展示风格；右键卡片可从拼贴 / 九宫格 / 杂志 / 影带 / 轮播中任选，设置 → 卡片里也能切"],
            ["选择图库相册", "光影图库卡片标题旁的相册胶囊：点开可选「全部相册」或指定相册，只用该相册的照片套用当前展示风格；所选相册被删除时自动回到全部相册"],
            ["点击图库照片", "在主页里放大查看，支持 ← → 切换；点「在光影图库中打开」进入图库"]
        ];
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">快捷键与操作提示</div><div class="swh-modal__sub">页面上这些地方都能点、能拖、能右键</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-help">${rows.map((r) => `<div class="swh-help__row"><kbd class="swh-help__k">${esc(r[0])}</kbd><span>${esc(r[1])}</span></div>`).join("")}</div>
<div class="swh-modal__foot swh-modal__foot--end"><button type="button" class="swh-btn swh-btn--primary" data-act="modal-close">知道了</button></div>`, "swh-modal__box--help", "help");
    }

    /* ---------------- 常去笔记本：最近文档 ---------------- */

    async openSpaceModal(boxId) {
        const sp = (this.data.spaces || []).find((s) => s.id === boxId);
        const name = sp ? sp.name : "笔记本";
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${esc(name)}</div><div class="swh-modal__sub">近 30 天写得最多的笔记本 · 最近更新的文档</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-daylist" data-daylist><div class="swh-daylist__empty">正在查看…</div></div>
<div class="swh-modal__foot"><span class="swh-modal__hint">最多列出最近更新的 40 篇</span></div>`, "swh-modal__box--day", "space");
        let rows = [];
        try {
            rows = await post("/api/query/sql", {
                stmt: `select id, content, hpath, updated from blocks where type='d' and box='${String(boxId).replace(/'/g, "")}' order by updated desc limit 40`
            });
        } catch (e) { rows = []; }
        if (!this.modalEl || this._modalKey !== "space") return;
        const listEl = this.modalEl.querySelector("[data-daylist]");
        if (!listEl) return;
        if (!Array.isArray(rows) || !rows.length) {
            listEl.innerHTML = `<div class="swh-daylist__empty">这个笔记本里还没有文档</div>`;
        } else {
            listEl.innerHTML = rows.map((r) => `
<button type="button" class="swh-daydoc" data-act="day-open" data-id="${esc(r.id)}">
    <span class="swh-daydoc__ico">${ICON.doc}</span>
    <span class="swh-daydoc__tx"><span class="swh-daydoc__t">${esc(r.content || "未命名文档")}</span><span class="swh-daydoc__p">${esc(r.hpath || "")}</span></span>
</button>`).join("");
        }
    }

    /* ---------------- 项目节点：行内勾选完成 ---------------- */

    async nodeDone(id, name) {
        if (!id || !name) return;
        try {
            const attrs = await post("/api/attr/getBlockAttrs", { id });
            const raw = attrs && attrs["custom-swc-nodes"];
            let list = [];
            try { list = JSON.parse(raw || "[]"); } catch (e) { list = []; }
            if (!Array.isArray(list) || !list.length) { showMessage("这个工作包没有节点数据", 2400, "error"); return; }
            const strip = (s) => String(s || "").replace(/\(已完成\)$/, "").trim();
            const hit = list.find((n) => n && strip(n.n) === name) || list.find((n) => n && String(n.n || "") === name);
            if (!hit) { showMessage("在项目管家里没找到这个节点，可能已经改过名", 3000, "error"); return; }
            if (hit.x) { showMessage("这个节点已经是完成状态了", 1800); return; }
            hit.x = true;
            await post("/api/attr/setBlockAttrs", { id, attrs: { "custom-swc-nodes": JSON.stringify(list) } });
            showMessage(`已完成节点「${name}」`, 1800);
            await this.load();
        } catch (e) {
            showMessage("勾选节点失败：" + ((e && e.message) || e), 3200, "error");
        }
    }

    /* ---------------- 右键菜单 ---------------- */

    openCtx(x, y, id) {
        this.closeCtx();
        const pinned = this.isPinned(id);
        const info = this.docInfo(id);
        const el = document.createElement("div");
        el.className = "swh-ctx";
        el.setAttribute("role", "menu");
        el.innerHTML = `
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="open">${ICON.doc}<span>打开文档</span></button>
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="${pinned ? "unpin" : "pin"}">${pinned ? ICON.close : ICON.pin}<span>${pinned ? "取消固定" : "固定到常用文档"}</span></button>
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="link">${ICON.link}<span>复制文档链接</span></button>
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="ref">${ICON.edit}<span>复制块引用</span></button>`;
        document.body.appendChild(el);
        this.ctxEl = el;
        this.ctxId = id;
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = x;
        let top = y;
        if (left + r.width > vw - 8) left = Math.max(8, x - r.width);
        if (top + r.height > vh - 8) top = Math.max(8, y - r.height);
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.addEventListener("click", (e) => {
            if (this.detached) return;
            const b = e.target.closest && e.target.closest("[data-cact]");
            if (!b) return;
            e.preventDefault();
            e.stopPropagation();
            const act = b.dataset.cact;
            const docId = this.ctxId;
            const doc = this.docInfo(docId);
            this.closeCtx();
            if (act === "open") {
                this.plugin.openDoc(docId);
            } else if (act === "pin" || act === "unpin") {
                if (this.isPinned(docId)) this.unpinDoc(docId); else this.pinDoc(doc, "default");
            } else if (act === "link") {
                copyText(`siyuan://blocks/${docId}`, "已复制文档链接");
            } else if (act === "ref") {
                copyText(`((${docId} "${String((doc && doc.title) || "未命名文档").replace(/"/g, "'")}"))`, "已复制块引用");
            }
        });
    }

    /* 卡片把手右键菜单：整行显示 / 半列显示 */
    openCardCtx(x, y, key) {
        this.closeCtx();
        const cfg = this.plugin.config;
        const isDock = this.viewScope === "dock";
        const wide = (cfg.wideCards || []).includes(key);
        const el = document.createElement("div");
        const gcur = GALLERY_STYLE_KEYS.includes(cfg.galleryStyle) ? cfg.galleryStyle : "collage";
        const styleRows = key === "gallery" && !isDock ? `
<i class="swh-ctx__sep"></i>
<div class="swh-ctx__label">图片展示风格</div>
${GALLERY_STYLES.map((st) => `<button type="button" class="swh-ctx__row${gcur === st.key ? " is-on" : ""}" role="menuitemradio" aria-checked="${gcur === st.key ? "true" : "false"}" data-cact="gstyle" data-style="${st.key}" title="${esc(st.desc)}">${ICON.layout}<span>${st.label}</span><i class="swh-ctx__chk">${gcur === st.key ? ICON.check : ""}</i></button>`).join("")}` : "";
        el.className = "swh-ctx swh-ctx--card";
        el.setAttribute("role", "menu");
        el.innerHTML = isDock
            ? `<button type="button" class="swh-ctx__row" role="menuitem" data-cact="hide">${ICON.close}<span>取消展示</span></button>`
            : `
<button type="button" class="swh-ctx__row${wide ? " is-on" : ""}" role="menuitemcheckbox" aria-checked="${wide ? "true" : "false"}" data-cact="wide">${ICON.chart}<span>整行显示</span><i class="swh-ctx__chk">${wide ? ICON.check : ""}</i></button>
${styleRows}
<i class="swh-ctx__sep"></i>
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="hide">${ICON.close}<span>取消展示</span></button>`;
        document.body.appendChild(el);
        this.ctxEl = el;
        this.ctxCard = key;
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = x;
        let top = y;
        if (left + r.width > vw - 8) left = Math.max(8, x - r.width);
        if (top + r.height > vh - 8) top = Math.max(8, y - r.height);
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.addEventListener("click", (e) => {
            if (this.detached) return;
            const b = e.target.closest && e.target.closest("[data-cact]");
            if (!b) return;
            e.preventDefault();
            e.stopPropagation();
            if (b.dataset.cact === "wide") this.toggleWide(key);
            else if (b.dataset.cact === "gstyle") this.setGalleryStyle(b.dataset.style);
            else if (b.dataset.cact === "hide") this.hideCard(key);
            this.closeCtx();
        });
    }

    openRailCtx(x, y, key) {
        this.closeCtx();
        const el = document.createElement("div");
        el.className = "swh-ctx swh-ctx--card";
        el.setAttribute("role", "menu");
        el.innerHTML = `
<button type="button" class="swh-ctx__row" role="menuitem" data-cact="hide">${ICON.close}<span>取消展示</span></button>`;
        document.body.appendChild(el);
        this.ctxEl = el;
        this.ctxCard = key;
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = x;
        let top = y;
        if (left + r.width > vw - 8) left = Math.max(8, x - r.width);
        if (top + r.height > vh - 8) top = Math.max(8, y - r.height);
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.addEventListener("click", (e) => {
            if (this.detached) return;
            const b = e.target.closest && e.target.closest("[data-cact]");
            if (!b) return;
            e.preventDefault();
            e.stopPropagation();
            if (b.dataset.cact === "hide") this.hideCard(key);
            this.closeCtx();
        });
    }

    hideCard(key) {
        const cardState = this.getCardState();
        cardState.addHidden(key);
        this.plugin.saveConfigNow();
        const meta = CARDS.find((c) => c.key === key);
        showMessage(`已取消展示「${meta ? meta.label : key}」，可在 设置 → 卡片${this.viewScope === "dock" ? " → 思源侧栏" : ""} 重新开启`, 2600);
        this.render();
    }

    toggleWide(key) {
        const cfg = this.plugin.config;
        const list = (cfg.wideCards || []).slice();
        const i = list.indexOf(key);
        if (i === -1) list.push(key); else list.splice(i, 1);
        cfg.wideCards = list;
        this.plugin.saveConfigNow();
        this.render();
    }

    closeCtx() {
        if (this.ctxEl) {
            this.ctxEl.remove();
            this.ctxEl = null;
        }
        this.ctxId = "";
        this.ctxCard = "";
    }

    /* ---------------- 专注计时 ---------------- */

    startFocusTicker() {
        clearInterval(this._ftimer);
        this._ftimer = setInterval(() => {
            if (this.detached) return;
            if (!this.focus.running) return;
            this.focus.elapsed += 1;
            const today = fmtDateKey(new Date());
            const p = this.plugin;
            if (!p.focus) p.focus = normalizeFocus(null);
            p.focus.days[today] = (Number(p.focus.days[today]) || 0) + 1;
            this._focusFlush += 1;
            if (this._focusFlush >= 10) { this._focusFlush = 0; p.saveFocus(); }
            if (this.focus.mode === "pomo" && this.focus.elapsed >= FOCUS_POMO * 60) {
                this.focus.running = false;
                this.focus.elapsed = FOCUS_POMO * 60;
                p.saveFocus();
                showMessage("番茄钟完成，休息 5 分钟吧", 3200);
                this.render();
                return;
            }
            const clk = this.el.querySelector(".swh-focus__time");
            if (clk) clk.textContent = this.focusDisplay();
            const td = this.el.querySelector(".swh-focus__today");
            if (td) td.textContent = fmtUsage(this.focusTodaySec());
            if (this.focus.mode === "pomo") {
                const bar = this.el.querySelector(".swh-focus__bar > i");
                if (bar) bar.style.width = `${Math.min(100, Math.round((this.focus.elapsed / (FOCUS_POMO * 60)) * 100))}%`;
            }
        }, 1000);
    }

    flushFocus(force) {
        if (this._focusFlush > 0 || force) {
            this._focusFlush = 0;
            try { this.plugin.saveFocus(); } catch (e) { /* ignore */ }
        }
    }

    focusToggle() {
        const f = this.focus;
        if (!f.running) {
            if (f.mode === "pomo" && f.elapsed >= FOCUS_POMO * 60) f.elapsed = 0;
            f.running = true;
        } else {
            f.running = false;
            this.flushFocus(true);
        }
        this.render();
    }

    focusReset() {
        const f = this.focus;
        f.running = false;
        f.elapsed = 0;
        this.flushFocus(true);
        this.render();
    }

    focusMode(mode) {
        const f = this.focus;
        const m = mode === "pomo" ? "pomo" : "count";
        if (f.mode === m) return;
        if (f.mode === "pomo" && f.elapsed >= FOCUS_POMO * 60 && m === "count") { f.elapsed = 0; }
        if (f.running) { f.running = false; this.flushFocus(true); }
        f.mode = m;
        f.elapsed = 0;
        this.render();
    }

    /* ---------------- 外观弹窗 ---------------- */

    openAppearance() {
        const cfg = this.plugin.config;
        this.openModal(`
<div class="swh-modal__head">
    <span class="swh-modal__ico">${ICON.palette}</span>
    <div class="swh-modal__titles"><div class="swh-modal__title">外观</div><div class="swh-modal__sub">夜间模式与主题色，改动立即生效；更多外观选项在「设置」里</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-look swh-look--modal">
    <div class="swh-look__row">
        <span class="swh-look__label">显示模式</span>
        <div class="swh-seg" data-look="mode">${THEME_MODES.map((m) => `<button type="button" class="${cfg.themeMode === m.key ? "is-on" : ""}" data-act="set-mode" data-mode="${m.key}">${m.label}</button>`).join("")}</div>
    </div>
    <div class="swh-look__row">
        <span class="swh-look__label">主题色</span>
        <div class="swh-skins" data-look="skins">${skinsHTML(cfg)}</div>
    </div>
</div>`, "swh-modal__box--look", "appearance");
    }

    syncLookModal() {
        if (!this.modalEl) return;
        const cfg = this.plugin.config;
        const modeWrap = this.modalEl.querySelector('[data-look="mode"]');
        if (modeWrap) Array.from(modeWrap.children).forEach((b) => b.classList.toggle("is-on", b.dataset.mode === cfg.themeMode));
        const skinWrap = this.modalEl.querySelector('[data-look="skins"]');
        if (skinWrap) Array.from(skinWrap.querySelectorAll(".swh-skin")).forEach((b) => b.classList.toggle("is-on", b.dataset.skin === cfg.skin));
    }

    /* ---------------- 文档选择器（固定 / 选择追加目标） ---------------- */

    openPicker(opts) {
        const mode = opts && opts.mode === "target" ? "target" : "pin";
        const group = opts && opts.group ? opts.group : "default";
        const q = this.plugin.quick;
        const gname = group === "default" ? "未分类" : ((q.groups.find((g) => g.id === group) || {}).name || "未分类");
        this.ui.pick = { q: "", items: [], group, mode, active: 0, loading: false, pending: false };
        const title = mode === "target" ? "选择要追加到的笔记" : "固定到常用文档";
        const sub = mode === "target" ? "每条随记会以列表项追加到这篇文档的末尾" : `点击文档即可固定或取消 · 添加到「${esc(gname)}」`;
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${title}</div><div class="swh-modal__sub">${sub}</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-picksearch">${ICON.search}<input type="text" data-pick="q" placeholder="搜索文档标题或内容…" autocomplete="off" spellcheck="false"><kbd>${esc(kbdText())}</kbd></div>
<div class="swh-picklist" data-picklist></div>
<div class="swh-modal__foot"><span class="swh-modal__hint">${mode === "target" ? "还没选好？先搜索文档标题或正文" : "也可以直接在「最近文档」里点图钉固定"}</span></div>`, "swh-modal__box--pick", "pick");
        // 初始列表：最近文档
        const initial = (this.data.recent || []).map((d) => ({ id: d.id, title: d.title, path: d.path }));
        this.ui.pick.items = initial;
        this.renderPickList();
        setTimeout(() => {
            const inp = this.modalEl && this.modalEl.querySelector('[data-pick="q"]');
            if (inp) inp.focus();
        }, 30);
    }

    onPickInput(val) {
        const pick = this.ui.pick;
        pick.q = String(val || "");
        clearTimeout(this._pickTimer);
        if (!pick.q.trim()) {
            pick.items = (this.data.recent || []).map((d) => ({ id: d.id, title: d.title, path: d.path }));
            pick.loading = false;
            pick.pending = false;
            this.renderPickList();
            return;
        }
        pick.loading = true;
        pick.pending = true;
        this.renderPickList();
        this._pickTimer = setTimeout(async () => {
            const q = pick.q.trim();
            if (!q) return;
            try {
                const items = await this.plugin.searchDocs(q);
                if (!this.modalEl || this._modalKey !== "pick" || this.ui.pick.q.trim() !== q) return;
                this.ui.pick.items = items;
            } catch (e) {
                this.ui.pick.items = [];
            }
            this.ui.pick.loading = false;
            this.ui.pick.pending = false;
            this.renderPickList();
        }, 220);
    }

    renderPickList() {
        if (!this.modalEl || this._modalKey !== "pick") return;
        const wrap = this.modalEl.querySelector("[data-picklist]");
        if (!wrap) return;
        const pick = this.ui.pick;
        if (pick.loading) {
            wrap.innerHTML = `<div class="swh-picklist__empty">正在搜索…</div>`;
            return;
        }
        if (!pick.items.length) {
            wrap.innerHTML = `<div class="swh-picklist__empty">${pick.q.trim() ? `没有找到「${esc(pick.q.trim())}」相关的文档` : "还没有最近文档，输入关键词搜索"}</div>`;
            return;
        }
        const title = pick.q.trim() ? "搜索结果" : "最近文档";
        const rows = pick.items.map((it) => {
            this._docs.set(it.id, { id: it.id, title: it.title, path: it.path || "" });
            const pinned = this.isPinned(it.id);
            const isTarget = this.plugin.config.noteDoc && this.plugin.config.noteDoc.id === it.id;
            const mark = pick.mode === "target"
                ? (isTarget ? `<span class="swh-prow__state is-on">${ICON.check}<span>当前目标</span></span>` : `<span class="swh-prow__state"><span>选择</span></span>`)
                : (pinned ? `<span class="swh-prow__state is-on">${ICON.check}<span>已固定</span></span>` : `<span class="swh-prow__state"><span>固定</span></span>`);
            return `<button type="button" class="swh-prow${pinned && pick.mode === "pin" ? " is-pinned" : ""}${isTarget && pick.mode === "target" ? " is-pinned" : ""}" data-act="pick-row" data-id="${esc(it.id)}">
                <span class="swh-prow__ico">${ICON.doc}</span>
                <span class="swh-prow__tx"><span class="swh-prow__t">${richText(it.title)}</span><span class="swh-prow__p">${esc(it.path || "")}</span></span>
                ${mark}
            </button>`;
        }).join("");
        wrap.innerHTML = `<div class="swh-picklist__label">${title}<span>${pick.items.length} 篇</span></div>${rows}`;
    }

    pickRowClick(id) {
        const pick = this.ui.pick;
        const doc = this._docs.get(id) || pick.items.find((it) => it.id === id);
        if (!doc) return;
        const plainTitle = String(doc.plain || stripTags(doc.title || "") || "未命名文档");
        if (pick.mode === "target") {
            this.plugin.config.noteDoc = { id: String(doc.id), title: plainTitle };
            this.plugin.config.noteMode = "append";
            this.plugin.saveConfigNow();
            this.closeModal();
            showMessage(`随记会追加到「${plainTitle}」`, 2000);
            this.render();
            return;
        }
        if (this.isPinned(id)) this.unpinDoc(id);
        else this.pinDoc({ id: doc.id, title: plainTitle, path: doc.path || "" }, pick.group);
        this.renderPickList();
        this.render();
    }

    /* ---------------- 分组弹窗 ---------------- */

    openBookmarkModal(id) {
        const editing = !!id;
        const bm = this.plugin.bookmarks || {};
        const items = bm.items || [];
        const groups = bm.groups || [];
        const b = editing ? items.find((x) => x.id === id) : null;
        if (editing && !b) return;
        const curFilter = (this.ui.bm && this.ui.bm.group) || "all";
        const presetGroup = curFilter !== "all" && curFilter !== "pinned" && curFilter !== "ungrouped" && groups.some((g) => g.id === curFilter) ? curFilter : "";
        const draft = b || { id: uid("b"), title: "", url: "", icon: "", group: presetGroup, pinned: false };
        const gid = groups.some((g) => g.id === draft.group) ? draft.group : "";
        const gLabel = gid ? ((groups.find((g) => g.id === gid) || {}).name || "未分类") : "未分类";
        this._bmDraft = { id: draft.id, editing, pinned: !!draft.pinned };
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${editing ? "编辑网页书签" : "添加网页书签"}</div><div class="swh-modal__sub">${editing ? "修改后立即生效，点击书签会在思源页签内打开" : "填上网站名称和地址，点击会在思源页签内打开"}</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-bmform">
    <label class="swh-bmform__f"><span>网站名称</span><input class="swh-input" type="text" data-bm-title value="${esc(draft.title)}" placeholder="如 知乎 / 百度 / 常用后台" maxlength="40"></label>
    <label class="swh-bmform__f"><span>网页地址</span><input class="swh-input" type="text" data-bm-url value="${esc(draft.url)}" placeholder="https://example.com" maxlength="1000" spellcheck="false" autocomplete="off"></label>
    <label class="swh-bmform__f"><span>图标地址 <em>可选</em></span><input class="swh-input" type="text" data-bm-icon value="${esc(draft.icon || "")}" placeholder="留空自动用网站图标，失败显示首字母" maxlength="1000" spellcheck="false" autocomplete="off"></label>
    <div class="swh-bmform__row">
        <div class="swh-bmform__f"><span>分组</span>${this.ddHTML("bmGroup", gLabel, gid)}</div>
        <div class="swh-bmform__f"><span>置顶</span><button type="button" class="swh-bmpin${draft.pinned ? " is-on" : ""}" data-act="bm-pin-toggle" aria-pressed="${draft.pinned ? "true" : "false"}">${ICON.pin}<span>${draft.pinned ? "已置顶" : "普通"}</span></button></div>
    </div>
</div>
<div class="swh-modal__foot">
    ${editing ? `<button type="button" class="swh-bmform__del" data-act="bm-del" data-id="${esc(draft.id)}">${ICON.trash}<span>删除书签</span></button>` : "<span></span>"}
    <div class="swh-bmform__ops">
        <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
        <button type="button" class="swh-btn swh-btn--primary" data-act="modal-primary">${editing ? "保存" : "添加"}</button>
    </div>
</div>`, "swh-modal__box--sm swh-modal__box--bm", "bookmark");
        setTimeout(() => {
            const inp = this.modalEl && this.modalEl.querySelector(editing ? "[data-bm-title]" : "[data-bm-url]");
            if (inp) { inp.focus(); if (inp.select) inp.select(); }
        }, 30);
    }

    saveBookmarkModal() {
        if (!this.modalEl || this._modalKey !== "bookmark") return;
        const draft = this._bmDraft || {};
        const titleInp = this.modalEl.querySelector("[data-bm-title]");
        const urlInp = this.modalEl.querySelector("[data-bm-url]");
        const iconInp = this.modalEl.querySelector("[data-bm-icon]");
        const url = normalizeBookmarkUrl(urlInp ? urlInp.value : "");
        if (!url) {
            showMessage("请输入有效的网页地址，如 https://example.com", 2600, "error");
            if (urlInp) urlInp.focus();
            return;
        }
        const groupEl = this.modalEl.querySelector('.swh-dd[data-dd="bmGroup"]');
        const groupRaw = groupEl ? (groupEl.dataset.value || "") : "";
        const iconRaw = String(iconInp ? iconInp.value : "").trim();
        const icon = normalizeBookmarkIcon(iconRaw);
        if (iconRaw && !icon) {
            showMessage("图标地址无效，请填写 http:// 或 https:// 开头的图片地址", 2800, "error");
            if (iconInp) iconInp.focus();
            return;
        }
        const host = bookmarkHost(url);
        const title = String(titleInp ? titleInp.value : "").trim().slice(0, 40) || host || "网页";
        const p = this.plugin;
        if (!p.bookmarks) p.bookmarks = normalizeBookmarks(null);
        const items = p.bookmarks.items;
        const groups = p.bookmarks.groups || [];
        const group = groups.some((g) => g.id === groupRaw) ? groupRaw : "";
        const pinned = !!(this._bmDraft && this._bmDraft.pinned);
        const dup = items.find((x) => x.url === url && x.id !== draft.id);
        if (dup) {
            showMessage("这个网址已经在书签里了", 2400, "error");
            if (urlInp) urlInp.focus();
            return;
        }
        if (draft.editing) {
            const b = items.find((x) => x.id === draft.id);
            if (!b) { this.closeModal(); return; }
            b.title = title; b.url = url; b.icon = icon; b.group = group; b.pinned = pinned;
        } else {
            if (items.length >= 60) { showMessage("最多保存 60 个网页书签", 2400, "error"); return; }
            items.push({ id: draft.id || uid("b"), title, url, icon, ts: Date.now(), group, pinned, visits: 0, lastVisit: 0 });
        }
        p.saveBookmarks();
        const saved = items.find((x) => x.url === url) || { id: draft.id || "", title, url, icon };
        try {
            p._bmIconStates = p._bmIconStates || new Map();
            p._bmIconStates.delete(bookmarkIconUrl(saved));
        } catch (e) { /* ignore */ }
        p.bookmarkIconReady(saved).then((ok) => { if (ok) p.applyBookmarkIconSymbol(saved); });
        this.closeModal();
        this.render();
        showMessage(draft.editing ? "书签已更新" : "已添加网页书签", 1600);
    }

    deleteBookmark(id) {
        const p = this.plugin;
        if (!p.bookmarks || !Array.isArray(p.bookmarks.items)) return;
        const i = p.bookmarks.items.findIndex((x) => x.id === id);
        if (i === -1) return;
        p.bookmarks.items.splice(i, 1);
        p.saveBookmarks();
        this.closeModal();
        this.render();
        showMessage("已删除书签", 1600);
    }

    toggleBookmarkPin(id) {
        const p = this.plugin;
        const b = ((p.bookmarks && p.bookmarks.items) || []).find((x) => x.id === id);
        if (!b) return;
        b.pinned = !b.pinned;
        p.saveBookmarks();
        if (this.page === "bookmarks") this.refreshBookmarksPage();
        else this.render();
        showMessage(b.pinned ? "已置顶书签" : "已取消置顶", 1400);
    }

    touchBookmark(b) {
        if (!b) return;
        b.visits = Math.max(0, Math.min(999999, (Number(b.visits) || 0) + 1));
        b.lastVisit = Date.now();
        this.plugin.saveBookmarks();
    }

    openBmGroupsModal(editId) {
        const p = this.plugin;
        if (!p.bookmarks) p.bookmarks = normalizeBookmarks(null);
        const groups = p.bookmarks.groups || [];
        const items = p.bookmarks.items || [];
        const editing = editId || "";
        const rows = groups.map((g) => {
            const n = items.filter((b) => b.group === g.id).length;
            if (editing === g.id) {
                return `<div class="swh-bmgrow is-editing" data-bmg-id="${esc(g.id)}">
    <input class="swh-input" type="text" data-bmg-name value="${esc(g.name)}" maxlength="12" placeholder="分组名称">
    <div class="swh-bmgrow__ops">
        <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="bmg-rename-save" data-group="${esc(g.id)}">保存</button>
        <button type="button" class="swh-btn swh-btn--ghost swh-btn--sm" data-act="bmg-rename-cancel">取消</button>
    </div>
</div>`;
            }
            return `<div class="swh-bmgrow" data-bmg-id="${esc(g.id)}">
    <span class="swh-bmgrow__ico">${ICON.folderOpen}</span>
    <span class="swh-bmgrow__name">${esc(g.name)}</span>
    <span class="swh-bmgrow__meta">${n} 个书签</span>
    <div class="swh-bmgrow__ops">
        <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="bmg-rename" data-group="${esc(g.id)}" title="重命名分组" aria-label="重命名分组">${ICON.edit}</button>
        <button type="button" class="swh-ibtn swh-ibtn--ghost" data-act="bmg-del" data-group="${esc(g.id)}" title="删除分组" aria-label="删除分组">${ICON.trash}</button>
    </div>
</div>`;
        }).join("");
        const unN = items.filter((b) => !b.group).length;
        const full = groups.length >= 12;
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">书签分组</div><div class="swh-modal__sub">最多 12 个分组 · 删除分组后，里面的书签会移到「未分类」</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-bmglist">
    <div class="swh-bmgrow is-fixed">
        <span class="swh-bmgrow__ico">${ICON.folder}</span>
        <span class="swh-bmgrow__name">未分类</span>
        <span class="swh-bmgrow__meta">${unN} 个书签</span>
        <span class="swh-bmgrow__tag">默认</span>
    </div>
    ${rows}
</div>
<div class="swh-bmform__f swh-bmgnew">
    <span>新建分组</span>
    <div class="swh-bmgnew__row">
        <input class="swh-input" type="text" data-bmg-new maxlength="12" placeholder="${full ? "分组已达上限（12 个）" : "如 工作 / 工具 / 学习…"}" ${full ? "disabled" : ""} autocomplete="off">
        <button type="button" class="swh-btn swh-btn--primary" data-act="bmg-add" ${full ? "disabled" : ""}>${ICON.plus}<span>添加分组</span></button>
    </div>
</div>
<div class="swh-modal__foot swh-modal__foot--end">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">完成</button>
</div>`, "swh-modal__box--sm swh-modal__box--bm", "bmgroups");
        if (!full) setTimeout(() => { const inp = this.modalEl && this.modalEl.querySelector("[data-bmg-new]"); if (inp) inp.focus(); }, 30);
    }

    addBmGroup() {
        const p = this.plugin;
        const inp = this.modalEl && this.modalEl.querySelector("[data-bmg-new]");
        const name = String(inp ? inp.value : "").trim().slice(0, 12);
        if (!name) { showMessage("请输入分组名称", 1800, "error"); if (inp) inp.focus(); return; }
        const groups = p.bookmarks.groups || [];
        if (groups.length >= 12) { showMessage("最多 12 个分组", 1800, "error"); return; }
        if (groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) { showMessage("已有同名分组", 1800, "error"); if (inp) inp.focus(); return; }
        groups.push({ id: uid("bg"), name });
        p.saveBookmarks();
        this.openBmGroupsModal();
        if (this.page === "bookmarks") this.refreshBookmarksPage();
        showMessage(`已新建分组「${name}」`, 1500);
    }

    renameBmGroup(id) {
        const p = this.plugin;
        const inp = this.modalEl && this.modalEl.querySelector("[data-bmg-name]");
        const name = String(inp ? inp.value : "").trim().slice(0, 12);
        if (!name) { showMessage("分组名称不能为空", 1800, "error"); if (inp) inp.focus(); return; }
        const groups = p.bookmarks.groups || [];
        const g = groups.find((x) => x.id === id);
        if (!g) { this.openBmGroupsModal(); return; }
        if (groups.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) { showMessage("已有同名分组", 1800, "error"); if (inp) inp.focus(); return; }
        g.name = name;
        p.saveBookmarks();
        this.openBmGroupsModal();
        if (this.page === "bookmarks") this.refreshBookmarksPage();
        showMessage("分组已重命名", 1500);
    }

    deleteBmGroup(id) {
        const p = this.plugin;
        const groups = p.bookmarks.groups || [];
        const i = groups.findIndex((g) => g.id === id);
        if (i === -1) return;
        const gName = groups[i].name;
        groups.splice(i, 1);
        (p.bookmarks.items || []).forEach((b) => { if (b.group === id) b.group = ""; });
        if (this.ui.bm && this.ui.bm.group === id) this.ui.bm.group = "all";
        p.saveBookmarks();
        this.openBmGroupsModal();
        if (this.page === "bookmarks") this.refreshBookmarksPage();
        showMessage(`已删除分组「${gName}」，书签移到未分类`, 1800);
    }

    openGroupModal(group) {
        const editing = !!group;
        const g = group || { id: uid("g"), name: "" };
        this._groupDraft = { id: g.id, editing };
        this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${editing ? "重命名分组" : "新建分组"}</div><div class="swh-modal__sub">${editing ? "改名不会影响分组里的文档" : "给常用文档分个类，主页上会按分组显示"}</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-modalfield"><input class="swh-input" type="text" data-group-name value="${esc(g.name)}" placeholder="分组名称，如 日常 / 项目 / 参考资料" maxlength="20"></div>
<div class="swh-modal__foot swh-modal__foot--end">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="modal-close">取消</button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="modal-primary">${editing ? "保存" : "创建"}</button>
</div>`, "swh-modal__box--sm", "group");
        setTimeout(() => {
            const inp = this.modalEl && this.modalEl.querySelector("[data-group-name]");
            if (inp) { inp.focus(); inp.select(); }
        }, 30);
    }

    saveGroupModal() {
        if (!this.modalEl || this._modalKey !== "group") return;
        const inp = this.modalEl.querySelector("[data-group-name]");
        const draft = this._groupDraft || {};
        const name = String(inp ? inp.value : "").trim().slice(0, 20);
        if (!name) { showMessage("先给分组起个名字", 2000, "error"); return; }
        const q = this.plugin.quick;
        if (draft.editing) {
            const g = q.groups.find((x) => x.id === draft.id);
            if (g) g.name = name;
        } else {
            if (q.groups.some((x) => x.name === name)) { showMessage("已经有同名分组了", 2000, "error"); return; }
            q.groups.push({ id: draft.id, name });
        }
        this.plugin.saveQuick();
        this.closeModal();
        this.render();
    }

    confirmDeleteGroup(groupId) {
        const q = this.plugin.quick;
        const g = q.groups.find((x) => x.id === groupId);
        if (!g) return;
        const n = q.items.filter((it) => it.group === groupId).length;
        this.confirmModal({
            title: `删除分组「${g.name}」？`,
            desc: n ? `分组里的 ${n} 篇文档会回到「未分类」，文档本身不受影响。` : "分组里没有文档；删除后无法恢复。",
            okLabel: "删除分组",
            danger: true,
            onOk: () => {
                q.items.forEach((it) => { if (it.group === groupId) it.group = "default"; });
                q.groups = q.groups.filter((x) => x.id !== groupId);
                this.plugin.saveQuick();
                this.render();
                showMessage("已删除分组");
            }
        });
    }

    /* ---------------- 拖拽排序 ---------------- */

    clearDropMarks(scope, except) {
        const root = scope || this.el;
        root.querySelectorAll(".is-drop-before, .is-drop-after, .is-dropover, .is-ext-drop").forEach((n) => {
            if (n !== except) n.classList.remove("is-drop-before", "is-drop-after", "is-dropover", "is-ext-drop");
        });
    }

    captureExternalDragStart(e) {
        this._extDragDocs = null;
        const rawTarget = e && e.target;
        const el = rawTarget && rawTarget.nodeType === 1 ? rawTarget : (rawTarget && rawTarget.parentElement);
        if (!el || (this.el && this.el.contains(el))) return;
        const fileEl = el.closest && el.closest('li[data-type="navigation-file"][data-node-id]');
        if (!fileEl) return;
        const docs = [];
        const seen = new Set();
        let nodes = [fileEl];
        if (fileEl.classList.contains("b3-list-item--focus")) {
            const tree = fileEl.closest(".sy__file") || fileEl.parentElement;
            const focused = tree ? Array.from(tree.querySelectorAll('li[data-type="navigation-file"].b3-list-item--focus[data-node-id]')) : [];
            if (focused.length) nodes = focused;
        }
        nodes.forEach((n) => {
            const id = String((n.dataset && n.dataset.nodeId) || "").trim();
            if (!/^\d{14}-[a-z0-9]{7}$/.test(id) || seen.has(id)) return;
            seen.add(id);
            const tx = n.querySelector(".b3-list-item__text");
            docs.push({ id, title: tx ? String(tx.textContent || "").trim() : "" });
        });
        if (docs.length) this._extDragDocs = docs;
    }

    isExternalDocDrag(e) {
        if (this._drag) return false;
        if (this._extDragDocs && this._extDragDocs.length) return true;
        const dragEl = window.siyuan && window.siyuan.dragElement;
        if (dragEl && dragEl.nodeType === 1) {
            const fileEl = dragEl.dataset && dragEl.dataset.type === "navigation-file"
                ? dragEl
                : (dragEl.closest && dragEl.closest('li[data-type="navigation-file"]'));
            if (fileEl && fileEl.dataset && fileEl.dataset.nodeId) return true;
        }
        const types = e && e.dataTransfer && e.dataTransfer.types ? Array.from(e.dataTransfer.types) : [];
        return types.some((t) => {
            const s = String(t || "").toLowerCase();
            return s === "application/siyuan-file" || s === "application/siyuan-documents" || s === "application/siyuan";
        });
    }

    findQuickDropTarget(target) {
        const el = target && target.nodeType === 1 ? target : (target && target.parentElement);
        if (!el || !el.closest) return null;
        const tab = el.closest('[data-act="quick-group-tab"][data-group]');
        if (tab && this.el.contains(tab)) {
            return { el: tab, group: tab.dataset.group || "default" };
        }
        const qmGroup = el.closest(".swh-qmgroup[data-group]");
        if (qmGroup && this.el.contains(qmGroup)) {
            return { el: qmGroup, group: qmGroup.dataset.group || "default" };
        }
        const card = el.closest('.swh-card[data-card="quick"]');
        if (card && this.el.contains(card)) {
            const gid = this._quickGroupActive || this.plugin.config.quickGroupActive || "default";
            return { el: card, group: gid };
        }
        return null;
    }

    extractExternalDragDocs(e) {
        const docs = [];
        const seen = new Set();
        const push = (id, title) => {
            const cleanId = String(id || "").trim();
            if (!/^\d{14}-[a-z0-9]{7}$/.test(cleanId) || seen.has(cleanId)) return;
            seen.add(cleanId);
            docs.push({ id: cleanId, title: String(title || "").trim() });
        };
        if (this._extDragDocs && this._extDragDocs.length) {
            this._extDragDocs.forEach((d) => push(d.id, d.title));
        }
        if (!docs.length) {
            const dragEl = window.siyuan && window.siyuan.dragElement;
            if (dragEl && dragEl.nodeType === 1) {
                const fileEl = dragEl.dataset && dragEl.dataset.type === "navigation-file"
                    ? dragEl
                    : (dragEl.closest && dragEl.closest('li[data-type="navigation-file"]'));
                if (fileEl && fileEl.dataset && fileEl.dataset.nodeId) {
                    let nodes = [fileEl];
                    if (fileEl.classList.contains("b3-list-item--focus")) {
                        const tree = fileEl.closest(".sy__file") || fileEl.parentElement;
                        const focused = tree ? Array.from(tree.querySelectorAll('li[data-type="navigation-file"].b3-list-item--focus[data-node-id]')) : [];
                        if (focused.length) nodes = focused;
                    }
                    nodes.forEach((n) => {
                        const tx = n.querySelector(".b3-list-item__text");
                        push(n.dataset.nodeId, tx ? tx.textContent : "");
                    });
                }
            }
        }
        if (!docs.length && e && e.dataTransfer) {
            const types = Array.from(e.dataTransfer.types || []);
            const parts = [];
            types.forEach((t) => {
                try {
                    const v = e.dataTransfer.getData(t);
                    if (v) parts.push(v);
                } catch (err) { /* ignore */ }
            });
            ["application/siyuan-file", "application/siyuan-documents", "application/siyuan", "text/plain"].forEach((t) => {
                try {
                    const v = e.dataTransfer.getData(t);
                    if (v) parts.push(v);
                } catch (err) { /* ignore */ }
            });
            const matches = parts.join(" ").match(/\d{14}-[a-z0-9]{7}/g) || [];
            matches.forEach((id) => push(id, ""));
        }
        return docs;
    }

    async pinExternalDocs(rawDocs, targetGroup) {
        if (!rawDocs || !rawDocs.length) return;
        const q = this.plugin.quick;
        const gid = targetGroup && q.groups.some((g) => g.id === targetGroup) ? targetGroup : "default";
        const groupObj = q.groups.find((g) => g.id === gid);
        const groupName = groupObj ? groupObj.name : "常用文档";
        const ids = rawDocs.map((d) => d.id);
        const meta = {};
        try {
            const stmt = `select id, content, hpath, box from blocks where id in (${ids.map((id) => "'" + sqlEsc(id) + "'").join(",")}) and type = 'd'`;
            const rows = await post("/api/query/sql", { stmt });
            (Array.isArray(rows) ? rows : []).forEach((r) => { if (r && r.id) meta[r.id] = r; });
        } catch (err) { /* ignore */ }
        let added = 0, moved = 0, existed = 0, lastTitle = "";
        rawDocs.forEach((d) => {
            const m = meta[d.id];
            if (!m && !d.title) return;
            const title = (m && m.content) || d.title || "未命名文档";
            const path = (m && m.hpath) || "";
            const existing = q.items.find((it) => it.id === d.id);
            if (existing) {
                if (existing.group !== gid) {
                    existing.group = gid;
                    if (title) existing.title = title;
                    if (path) existing.path = path;
                    moved += 1;
                    lastTitle = title;
                } else {
                    existed += 1;
                    lastTitle = title;
                }
            } else {
                this.pinDoc({ id: d.id, title, path }, gid);
                added += 1;
                lastTitle = title;
            }
        });
        if (moved && !added) this.plugin.saveQuick();
        if (added || moved) {
            if (this.page === "home") this.plugin.config.quickGroupActive = gid;
            this.render();
        }
        if (added && moved) {
            showMessage(`已固定 ${added} 篇、移入 ${moved} 篇到「${groupName}」`, 2600, "info");
        } else if (added === 1) {
            showMessage(`已固定「${lastTitle}」到${groupObj ? `「${groupName}」` : "常用文档"}`, 2400, "info");
        } else if (added > 1) {
            showMessage(`已固定 ${added} 篇文档到${groupObj ? `「${groupName}」` : "常用文档"}`, 2400, "info");
        } else if (moved === 1) {
            showMessage(`已将「${lastTitle}」移至「${groupName}」`, 2400, "info");
        } else if (moved > 1) {
            showMessage(`已将 ${moved} 篇文档移至「${groupName}」`, 2400, "info");
        } else if (existed) {
            showMessage(existed === 1 ? `「${lastTitle}」已在${groupObj ? `「${groupName}」` : "常用文档"}中` : `所选文档已在${groupObj ? `「${groupName}」` : "常用文档"}中`, 2200, "info");
        }
    }

    onDragLeave(e) {
        if (this._drag) return;
        const related = e.relatedTarget;
        if (!related || !this.el.contains(related)) {
            this.clearDropMarks(this.el);
            return;
        }
        if (!this.findQuickDropTarget(related)) {
            this.clearDropMarks(this.el);
        }
    }

    onDragStart(e) {
        const el = e.target.closest && e.target.closest("[data-drag]");
        if (!el || !this.el.contains(el)) return;
        this._drag = { kind: el.dataset.drag, id: el.dataset.id, group: el.dataset.group || "" };
        this._dragging = true;
        const card = this._drag.kind === "card" ? el.closest(".swh-card, .swh-rcard") : null;
        let ghost = null;
        if (card) ghost = this.makeDragGhost(card);
        try {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", JSON.stringify(this._drag));
            if (ghost) e.dataTransfer.setDragImage(ghost, 28, 18);
        } catch (err) { /* ignore */ }
        if (ghost) setTimeout(() => { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 0);
        if (card) setTimeout(() => { if (card) card.classList.add("is-dragging"); }, 0);
        else el.classList.add("is-dragging");
    }

    /* 拖动卡片时的「圆角卡片」预览：克隆卡片贴到 body 上，复制主题变量，加圆角/底色/投影 */
    makeDragGhost(card) {
        const r = card.getBoundingClientRect();
        const cs = getComputedStyle(this.el);
        const ghost = card.cloneNode(true);
        ghost.classList.add("swh-dragghost");
        ghost.removeAttribute("data-card");
        ghost.querySelectorAll("[data-drag]").forEach((n) => n.removeAttribute("data-drag"));
        for (let i = 0; i < cs.length; i++) {
            const k = cs[i];
            if (k.startsWith("--swh-")) ghost.style.setProperty(k, cs.getPropertyValue(k).trim());
        }
        const padX = 16, padY = 14;
        ghost.style.cssText += `position:fixed;left:${r.left - padX}px;top:${r.top - padY}px;width:${r.width + padX * 2}px;height:${r.height + padY * 2}px;box-sizing:border-box;margin:0;padding:${padY}px ${padX}px;background:var(--swh-bg);border-radius:22px;overflow:hidden;pointer-events:none;z-index:2147483646;opacity:0.96;box-shadow:0 16px 38px color-mix(in srgb, var(--swh-accent) 22%, transparent), 0 3px 10px rgba(0,0,0,0.10);`;
        document.body.appendChild(ghost);
        return ghost;
    }

    onDragOver(e) {
        if (!this._drag) {
            if (!this.isExternalDocDrag(e)) return;
            const hit = this.findQuickDropTarget(e.target);
            if (!hit) {
                this.clearDropMarks(this.el);
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            try {
                const allowed = (e.dataTransfer && e.dataTransfer.effectAllowed) || "";
                if (allowed === "copy" || allowed === "copyLink" || allowed === "copyMove" || allowed === "all") {
                    e.dataTransfer.dropEffect = "copy";
                } else {
                    e.dataTransfer.dropEffect = "move";
                }
            } catch (err) { /* ignore */ }
            const wnd = this.el.closest && this.el.closest(".layout-tab-container");
            if (wnd) wnd.classList.remove("dragover__center", "dragover__top", "dragover__bottom", "dragover__left", "dragover__right");
            this.clearDropMarks(this.el, hit.el);
            hit.el.classList.add("is-ext-drop");
            return;
        }
        const drag = this._drag;
        this.updateDragAutoScroll(this.findDragScroller(drag), e.clientY);
        if (drag.kind === "card") {
            const isRail = RAIL_KEYS.includes(drag.id);
            let zone = e.target.closest && e.target.closest(".swh-cards, .swh-railcard");
            if (!zone) {
                // 拖到顶部导航/问候区或底部边缘时仍保持可拖放状态，方便触发边缘自动滚动
                e.preventDefault();
                try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
                return;
            }
            if (this.viewScope === "dock") {
                if (!zone.classList.contains("swh-cards")) return;
            } else if (isRail !== zone.classList.contains("swh-railcard")) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            this.clearDropMarks(this.el);
            const sel = (this.viewScope !== "dock" && isRail) ? ".swh-rcard" : ".swh-card";
            const hit = this.findCardDropTarget(zone, sel, drag.id, e.target, e.clientX, e.clientY);
            if (hit && hit.el) {
                this._dragTarget = { key: hit.key, after: hit.after };
                hit.el.classList.add(hit.after ? "is-drop-after" : "is-drop-before");
            } else {
                this._dragTarget = null;
            }
            return;
        }
        if (drag.kind === "doc") {
            const list = e.target.closest && e.target.closest(".swh-qmlist");
            if (!list) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            this.clearDropMarks(this.el);
            const over = e.target.closest && e.target.closest(".swh-qmrow");
            if (over && over.dataset.id !== drag.id) {
                const r = over.getBoundingClientRect();
                const after = e.clientY > r.top + r.height / 2;
                over.classList.add(after ? "is-drop-after" : "is-drop-before");
            } else if (!list.querySelector(".swh-qmrow:not(.is-dragging)")) {
                list.classList.add("is-dropover");
            }
            return;
        }
        if (drag.kind === "nav") {
            const row = e.target.closest && e.target.closest('.swh-navrow[data-drag="nav"]');
            if (!row || row.dataset.id === drag.id) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            this.clearDropMarks(this.el);
            const r = row.getBoundingClientRect();
            const after = e.clientY > r.top + r.height / 2;
            row.classList.add(after ? "is-drop-after" : "is-drop-before");
            return;
        }
        if (drag.kind === "group") {
            const sec = e.target.closest && e.target.closest(".swh-qmgroup");
            if (!sec) return;
            const gid = sec.dataset.group;
            if (!gid || gid === "default" || gid === drag.id) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            this.clearDropMarks(this.el);
            const r = sec.getBoundingClientRect();
            const after = e.clientY > r.top + r.height / 2;
            sec.classList.add(after ? "is-drop-after" : "is-drop-before");
        }
    }

    onDrop(e) {
        if (!this._drag) {
            if (!this.isExternalDocDrag(e)) return;
            const hit = this.findQuickDropTarget(e.target);
            this.clearDropMarks(this.el);
            if (!hit) return;
            e.preventDefault();
            e.stopPropagation();
            const docs = this.extractExternalDragDocs(e);
            this._extDragDocs = null;
            if (docs.length) this.pinExternalDocs(docs, hit.group);
            return;
        }
        const drag = this._drag;
        const q = this.plugin.quick;
        const cfg = this.plugin.config;
        if (drag.kind === "card") {
            const cardState = this.getCardState();
            const isRail = RAIL_KEYS.includes(drag.id);
            const zone = e.target.closest && e.target.closest(this.viewScope === "dock" ? ".swh-cards" : (isRail ? ".swh-railcard" : ".swh-cards"));
            if (!zone) { this.clearDrag(); return; }
            e.preventDefault();
            const keys = (isRail ? cardState.railOrder : cardState.cardOrder).slice();
            const sel = (this.viewScope !== "dock" && isRail) ? ".swh-rcard" : ".swh-card";
            const hit = this.findCardDropTarget(zone, sel, drag.id, e.target, e.clientX, e.clientY) || this._dragTarget;
            if (!hit || !hit.key || hit.key === drag.id) { this.clearDrag(); return; }
            if (!isRail && this.viewScope !== "dock") {
                // 锁定当前所有非整行卡片的列归属，并将被拖卡片归入目标卡片所在列，避免双列瀑布流跨列乱跳
                const colsMap = Object.assign({}, cfg.cardCols || {});
                const gRect = zone.getBoundingClientRect();
                const midX = gRect.left + gRect.width / 2;
                Array.from(zone.querySelectorAll(":scope > .swh-card")).forEach((c) => {
                    const k = c.dataset.card;
                    if (!k || c.classList.contains("swh-card--wide")) return;
                    const col = Number(c.dataset.col) || ((c.getBoundingClientRect().left + c.getBoundingClientRect().width / 2) < midX ? 1 : 2);
                    colsMap[k] = col === 2 ? 2 : 1;
                });
                const targetEl = hit.el || zone.querySelector(`:scope > .swh-card[data-card="${hit.key}"]`);
                if (targetEl && !targetEl.classList.contains("swh-card--wide")) {
                    const tCol = Number(targetEl.dataset.col) || ((targetEl.getBoundingClientRect().left + targetEl.getBoundingClientRect().width / 2) < midX ? 1 : 2);
                    colsMap[drag.id] = tCol === 2 ? 2 : 1;
                } else if (targetEl && targetEl.classList.contains("swh-card--wide")) {
                    colsMap[drag.id] = e.clientX < midX ? 1 : 2;
                }
                cfg.cardCols = colsMap;
            }
            const from = keys.indexOf(drag.id);
            if (from === -1) { this.clearDrag(); return; }
            keys.splice(from, 1);
            const ti = keys.indexOf(hit.key);
            if (ti === -1) { this.clearDrag(); return; }
            const pos = hit.after ? ti + 1 : ti;
            keys.splice(pos, 0, drag.id);
            cardState.setOrder(isRail, keys);
            this.plugin.saveConfigNow();
            this.clearDrag(true);
            return;
        }
        if (drag.kind === "doc") {
            const list = e.target.closest && e.target.closest(".swh-qmlist");
            if (!list) { this.clearDrag(); return; }
            e.preventDefault();
            const targetGroup = list.dataset.group;
            const over = e.target.closest && e.target.closest(".swh-qmrow");
            const idx = q.items.findIndex((it) => it.id === drag.id);
            if (idx === -1) { this.clearDrag(); return; }
            const overId = over && over.dataset.id !== drag.id ? over.dataset.id : "";
            const after = over && overId ? (e.clientY > over.getBoundingClientRect().top + over.getBoundingClientRect().height / 2) : false;
            const item = q.items.splice(idx, 1)[0];
            item.group = q.groups.some((g) => g.id === targetGroup) ? targetGroup : "default";
            if (overId) {
                const overIdx = q.items.findIndex((it) => it.id === overId);
                if (overIdx !== -1) q.items.splice(after ? overIdx + 1 : overIdx, 0, item);
                else q.items.push(item);
            } else {
                let last = -1;
                q.items.forEach((it, i) => { if (it.group === item.group) last = i; });
                if (last === -1) q.items.push(item);
                else q.items.splice(last + 1, 0, item);
            }
            this.plugin.saveQuick();
            this.clearDrag(true);
            this.render();
            return;
        }
        if (drag.kind === "nav") {
            const row = e.target.closest && e.target.closest('.swh-navrow[data-drag="nav"]');
            if (!row || row.dataset.id === drag.id) { this.clearDrag(); return; }
            e.preventDefault();
            const keys = normalizeOrder(cfg.navOrder, NAV_MID_KEYS).slice();
            const from = keys.indexOf(drag.id);
            const toId = row.dataset.id;
            if (from === -1 || !keys.includes(toId)) { this.clearDrag(); return; }
            keys.splice(from, 1);
            const ti = keys.indexOf(toId);
            const r = row.getBoundingClientRect();
            const after = e.clientY > r.top + r.height / 2;
            keys.splice(ti + (after ? 1 : 0), 0, drag.id);
            cfg.navOrder = keys;
            this.plugin.saveConfigNow();
            this.clearDrag(true);
            return;
        }
        if (drag.kind === "group") {
            const sec = e.target.closest && e.target.closest(".swh-qmgroup");
            if (!sec) { this.clearDrag(); return; }
            const toId = sec.dataset.group;
            e.preventDefault();
            const secs = Array.from(this.el.querySelectorAll(".swh-qmgroup"));
            const ids = secs.map((s) => s.dataset.group).filter((id) => id !== "default" && q.groups.some((g) => g.id === id));
            let after = false;
            if (toId !== "default" && toId !== drag.id) {
                const r = sec.getBoundingClientRect();
                after = e.clientY > r.top + r.height / 2;
            }
            const rest = ids.filter((id) => id !== drag.id);
            let pos;
            if (toId === "default") pos = 0;
            else {
                const ti = rest.indexOf(toId);
                pos = ti === -1 ? rest.length : (after ? ti + 1 : ti);
            }
            rest.splice(pos, 0, drag.id);
            const byId = {};
            q.groups.forEach((g) => { byId[g.id] = g; });
            q.groups = rest.map((id) => byId[id]).filter(Boolean);
            this.plugin.saveQuick();
            this.clearDrag(true);
            this.render();
        }
    }

    /* 统一计算卡片拖拽落点：直接命中目标卡片或落在卡片间隙时吸附到最近卡片，按上下半区精准判前后 */ 
    findCardDropTarget(zone, sel, dragId, targetEl, clientX, clientY) {
        if (!zone) return null;
        let over = targetEl && targetEl.closest ? targetEl.closest(sel) : null;
        if (over && (!zone.contains(over) || over.dataset.card === dragId)) over = null;
        if (!over) {
            const cards = Array.from(zone.querySelectorAll(`:scope > ${sel}`)).filter((c) => c.dataset.card && c.dataset.card !== dragId);
            let best = null;
            let bestDist = Infinity;
            for (const c of cards) {
                const r = c.getBoundingClientRect();
                if (!r.width || !r.height) continue;
                const dx = clientX < r.left ? (r.left - clientX) : (clientX > r.right ? (clientX - r.right) : 0);
                const dy = clientY < r.top ? (r.top - clientY) : (clientY > r.bottom ? (clientY - r.bottom) : 0);
                // 优先同列吸附（水平偏移权重更高），间隙内按最近边吸附
                const dist = dx * 2.5 + dy;
                if (dist < bestDist) {
                    bestDist = dist;
                    best = c;
                }
            }
            over = best;
        }
        if (!over || !over.dataset.card) return null;
        const r = over.getBoundingClientRect();
        const after = clientY > r.top + r.height / 2;
        return { el: over, key: over.dataset.card, after };
    }

    findDragScroller(drag) {
        if (!this.el) return null;
        const isRail = drag && drag.kind === "card" && this.viewScope !== "dock" && RAIL_KEYS.includes(drag.id);
        const sels = isRail ? [".swh-railcard", ".swh-rail", ".swh-root"] : [".swh-body", ".swh-root"];
        for (const s of sels) {
            const el = this.el.querySelector(s);
            if (el && el.scrollHeight > el.clientHeight + 2) return el;
        }
        return null;
    }

    updateDragAutoScroll(scroller, clientY) {
        if (!scroller || !this._drag || this.detached) { this.stopDragAutoScroll(); return; }
        const r = scroller.getBoundingClientRect();
        if (!r.height) { this.stopDragAutoScroll(); return; }
        const edge = Math.min(110, Math.max(64, r.height * 0.16));
        let vy = 0;
        if (clientY < r.top + edge) {
            const ratio = Math.min(1, Math.max(0, (r.top + edge - clientY) / edge));
            vy = -(4 + ratio * ratio * 20);
        } else if (clientY > r.bottom - edge) {
            const ratio = Math.min(1, Math.max(0, (clientY - (r.bottom - edge)) / edge));
            vy = 4 + ratio * ratio * 20;
        }
        if (!vy) { this.stopDragAutoScroll(); return; }
        this._dragScroll = { el: scroller, vy };
        if (!this._dragScrollRaf) {
            const tick = () => {
                this._dragScrollRaf = 0;
                if (!this._drag || this.detached || !this._dragScroll || !this._dragScroll.vy) return;
                const { el, vy: step } = this._dragScroll;
                if (!el || !el.isConnected) { this._dragScroll = null; return; }
                el.scrollTop += step;
                this._dragScrollRaf = requestAnimationFrame(tick);
            };
            this._dragScrollRaf = requestAnimationFrame(tick);
        }
    }

    stopDragAutoScroll() {
        if (this._dragScrollRaf) { cancelAnimationFrame(this._dragScrollRaf); this._dragScrollRaf = 0; }
        this._dragScroll = null;
    }

    clearDrag(rerender) {
        this.stopDragAutoScroll();
        this._drag = null;
        this._dragTarget = null;
        clearTimeout(this._dragTimer);
        this._dragTimer = setTimeout(() => { this._dragging = false; }, 80);
        if (this.el) {
            this.clearDropMarks(this.el);
            this.el.querySelectorAll(".is-dragging").forEach((n) => n.classList.remove("is-dragging"));
        }
        if (rerender) this.render();
    }

    /* ---------------- 可视化页面布局编辑器 ---------------- */

    getLayoutCardMeta(key) {
        const c = CARDS.find((x) => x.key === key);
        return c || { key, label: key, desc: "" };
    }

    isCardUnavailable(key) {
        if (this.plugin.cardLocked(key)) return true;
        if (key === "gallery" && this.data.gallery && this.data.gallery.pluginOn === false) return true;
        if (key === "reader" && this.data.reader && this.data.reader.pluginOn === false) return true;
        if (key === "project" && this.data.nodes && this.data.nodes.pluginOn === false) return true;
        return false;
    }

    getLayoutState() {
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        const hiddenSet = new Set(Array.isArray(cardState.hidden) ? cardState.hidden : []);
        const wideSet = new Set(Array.isArray(cfg.wideCards) ? cfg.wideCards : []);
        const isDock = this.viewScope === "dock";
        if (isDock) {
            const mainVis = cardState.cardOrder.filter((k) => !hiddenSet.has(k) && !this.isCardUnavailable(k));
            const railVis = cardState.railOrder.filter((k) => !hiddenSet.has(k) && !this.isCardUnavailable(k));
            const hidden = CARD_KEYS.concat(RAIL_KEYS).filter((k) => hiddenSet.has(k) && !this.isCardUnavailable(k));
            return { isDock: true, dockMain: mainVis, dockRail: railVis, hidden, wideSet };
        }
        // 读取当前页面真实列归属，保证打开布局弹窗时左右列与主页完全一致
        const domCols = {};
        if (this.el) {
            const grid = this.el.querySelector(".swh-cards");
            if (grid) {
                const gRect = grid.getBoundingClientRect();
                const midX = gRect.left + gRect.width / 2;
                Array.from(grid.querySelectorAll(":scope > .swh-card")).forEach((el) => {
                    const k = el.dataset.card;
                    if (!k) return;
                    const dc = Number(el.dataset.col);
                    if (dc === 1 || dc === 2) domCols[k] = dc;
                    else if (!el.classList.contains("swh-card--wide") && gRect.width > 0) {
                        const er = el.getBoundingClientRect();
                        domCols[k] = (er.left + er.width / 2) < midX ? 1 : 2;
                    }
                });
            }
        }
        const savedCols = (cfg.cardCols && typeof cfg.cardCols === "object") ? cfg.cardCols : {};
        const col1 = [];
        const col2 = [];
        let alt = 1;
        cardState.cardOrder.forEach((k) => {
            if (hiddenSet.has(k) || this.isCardUnavailable(k)) return;
            const c = savedCols[k] || domCols[k] || alt;
            if (c === 2) col2.push(k);
            else col1.push(k);
            alt = alt === 1 ? 2 : 1;
        });
        const rail = cardState.railOrder.filter((k) => !hiddenSet.has(k) && !this.isCardUnavailable(k));
        const hidden = CARD_KEYS.concat(RAIL_KEYS).filter((k) => hiddenSet.has(k) && !this.isCardUnavailable(k));
        return { isDock: false, col1, col2, rail, hidden, wideSet };
    }

    layoutItemHTML(key, zone, isMain, wideSet) {
        const meta = this.getLayoutCardMeta(key);
        const isWide = isMain && wideSet.has(key);
        return `
<div class="swh-lyitem${isWide ? " is-wide" : ""}" draggable="true" data-ly-item="${esc(key)}" data-ly-zone="${esc(zone)}">
    <span class="swh-lyitem__grip" aria-hidden="true">${ICON.grip}</span>
    <span class="swh-lyitem__name">${esc(meta.label)}</span>
    <div class="swh-lyitem__ops">
        ${isMain ? `<button type="button" class="swh-lypill${isWide ? " is-on" : ""}" data-act="ly-wide" data-id="${esc(key)}" title="${isWide ? "当前为整行跨两列，点击改为半宽" : "点击切换为整行跨两列"}">${isWide ? "整行" : "半宽"}</button>` : ""}
        <button type="button" class="swh-lyhide" data-act="ly-hide" data-id="${esc(key)}" title="隐藏此卡片" aria-label="隐藏 ${esc(meta.label)}">${ICON.close}</button>
    </div>
</div>`;
    }

    layoutBoardHTML() {
        const st = this.getLayoutState();
        const hiddenHTML = st.hidden.length ? `
<div class="swh-lyhidden">
    <div class="swh-lyhidden__lbl">已隐藏卡片 <span>点击恢复显示</span></div>
    <div class="swh-lyhidden__chips">
        ${st.hidden.map((k) => {
            const m = this.getLayoutCardMeta(k);
            return `<button type="button" class="swh-lychip" data-act="ly-show" data-id="${esc(k)}">+ ${esc(m.label)}</button>`;
        }).join("")}
    </div>
</div>` : "";
        if (st.isDock) {
            return `
<div class="swh-lyboard swh-lyboard--dock">
    <div class="swh-lycol" data-ly-col="dockMain">
        <div class="swh-lycol__head"><b>主栏卡片</b><span>${st.dockMain.length} 张</span></div>
        <div class="swh-lylist" data-ly-list="dockMain">
            ${st.dockMain.length ? st.dockMain.map((k) => this.layoutItemHTML(k, "dockMain", false, st.wideSet)).join("") : `<div class="swh-lyempty">暂无显示卡片</div>`}
        </div>
    </div>
    <div class="swh-lycol" data-ly-col="dockRail">
        <div class="swh-lycol__head"><b>侧栏小卡片</b><span>${st.dockRail.length} 张</span></div>
        <div class="swh-lylist" data-ly-list="dockRail">
            ${st.dockRail.length ? st.dockRail.map((k) => this.layoutItemHTML(k, "dockRail", false, st.wideSet)).join("") : `<div class="swh-lyempty">暂无显示卡片</div>`}
        </div>
    </div>
</div>
${hiddenHTML}`;
        }
        return `
<div class="swh-lyboard">
    <div class="swh-lycol" data-ly-col="col1">
        <div class="swh-lycol__head"><b>主栏 · 左列</b><span>${st.col1.length} 张</span></div>
        <div class="swh-lylist" data-ly-list="col1">
            ${st.col1.length ? st.col1.map((k) => this.layoutItemHTML(k, "col1", true, st.wideSet)).join("") : `<div class="swh-lyempty">拖卡片到这里</div>`}
        </div>
    </div>
    <div class="swh-lycol" data-ly-col="col2">
        <div class="swh-lycol__head"><b>主栏 · 右列</b><span>${st.col2.length} 张</span></div>
        <div class="swh-lylist" data-ly-list="col2">
            ${st.col2.length ? st.col2.map((k) => this.layoutItemHTML(k, "col2", true, st.wideSet)).join("") : `<div class="swh-lyempty">拖卡片到这里</div>`}
        </div>
    </div>
    <div class="swh-lycol swh-lycol--rail" data-ly-col="rail">
        <div class="swh-lycol__head"><b>右侧边栏</b><span>${st.rail.length} 张</span></div>
        <div class="swh-lylist" data-ly-list="rail">
            ${st.rail.length ? st.rail.map((k) => this.layoutItemHTML(k, "rail", false, st.wideSet)).join("") : `<div class="swh-lyempty">暂无显示卡片</div>`}
        </div>
    </div>
</div>
${hiddenHTML}`;
    }

    syncLayoutModal() {
        if (!this.modalEl || this._modalKey !== "layout-editor") return;
        const wrap = this.modalEl.querySelector("[data-ly-wrap]");
        if (wrap) wrap.innerHTML = this.layoutBoardHTML();
    }

    openLayoutModal() {
        const root = this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles">
        <div class="swh-modal__title">页面布局</div>
        <div class="swh-modal__sub">拖动卡片名称块自由调整左/右列与上下顺序，修改实时生效</div>
    </div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭" aria-label="关闭">${ICON.close}</button>
</div>
<div class="swh-lywrap" data-ly-wrap>${this.layoutBoardHTML()}</div>
<div class="swh-modal__foot">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="ly-reset">恢复默认布局</button>
    <div class="swh-modal__acts">
        <button type="button" class="swh-btn swh-btn--primary" data-act="modal-close">完成</button>
    </div>
</div>`, "swh-modal__box--ly", "layout-editor");
        if (!root) return;
        let lyDrag = null;
        const clearMarks = () => {
            root.querySelectorAll(".is-ly-before, .is-ly-after, .is-ly-over, .is-ly-dragging").forEach((n) => {
                n.classList.remove("is-ly-before", "is-ly-after", "is-ly-over", "is-ly-dragging");
            });
        };
        const compatibleZone = (fromZone, toZone) => {
            if (fromZone === toZone) return true;
            if ((fromZone === "col1" || fromZone === "col2") && (toZone === "col1" || toZone === "col2")) return true;
            return false;
        };
        root.addEventListener("dragstart", (e) => {
            const item = e.target.closest && e.target.closest("[data-ly-item]");
            if (!item || !root.contains(item)) return;
            if (e.target.closest && e.target.closest("button")) { e.preventDefault(); return; }
            lyDrag = { key: item.dataset.lyItem, zone: item.dataset.lyZone };
            item.classList.add("is-ly-dragging");
            try {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", lyDrag.key);
            } catch (err) { /* ignore */ }
        });
        root.addEventListener("dragover", (e) => {
            if (!lyDrag) return;
            const col = e.target.closest && e.target.closest("[data-ly-col]");
            if (!col || !root.contains(col)) return;
            const toZone = col.dataset.lyCol;
            if (!compatibleZone(lyDrag.zone, toZone)) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            root.querySelectorAll(".is-ly-before, .is-ly-after, .is-ly-over").forEach((n) => {
                n.classList.remove("is-ly-before", "is-ly-after", "is-ly-over");
            });
            col.classList.add("is-ly-over");
            const over = e.target.closest && e.target.closest("[data-ly-item]");
            if (over && col.contains(over) && over.dataset.lyItem !== lyDrag.key) {
                const r = over.getBoundingClientRect();
                const after = e.clientY > r.top + r.height / 2;
                over.classList.add(after ? "is-ly-after" : "is-ly-before");
            }
        });
        root.addEventListener("drop", (e) => {
            if (!lyDrag) return;
            const col = e.target.closest && e.target.closest("[data-ly-col]");
            if (!col || !root.contains(col)) { clearMarks(); lyDrag = null; return; }
            const toZone = col.dataset.lyCol;
            if (!compatibleZone(lyDrag.zone, toZone)) { clearMarks(); lyDrag = null; return; }
            e.preventDefault();
            const over = e.target.closest && e.target.closest("[data-ly-item]");
            let targetKey = "";
            let after = true;
            if (over && col.contains(over) && over.dataset.lyItem !== lyDrag.key) {
                targetKey = over.dataset.lyItem;
                const r = over.getBoundingClientRect();
                after = e.clientY > r.top + r.height / 2;
            } else {
                // 落在空白区时按鼠标位置找最近的一项或插到末尾
                const items = Array.from(col.querySelectorAll("[data-ly-item]")).filter((n) => n.dataset.lyItem !== lyDrag.key);
                if (items.length) {
                    const firstR = items[0].getBoundingClientRect();
                    if (e.clientY < firstR.top) {
                        targetKey = items[0].dataset.lyItem;
                        after = false;
                    } else {
                        targetKey = items[items.length - 1].dataset.lyItem;
                        after = true;
                    }
                }
            }
            const dragInfo = lyDrag;
            clearMarks();
            lyDrag = null;
            this.applyLayoutMove(dragInfo.key, dragInfo.zone, toZone, targetKey, after);
        });
        root.addEventListener("dragend", () => {
            clearMarks();
            lyDrag = null;
        });
    }

    applyLayoutMove(dragKey, fromZone, toZone, targetKey, after) {
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        const st = this.getLayoutState();
        if (st.isDock) {
            const isRail = toZone === "dockRail";
            const vis = (isRail ? st.dockRail : st.dockMain).slice();
            const fi = vis.indexOf(dragKey);
            if (fi === -1) return;
            vis.splice(fi, 1);
            let pos = vis.length;
            if (targetKey) {
                const ti = vis.indexOf(targetKey);
                if (ti !== -1) pos = after ? ti + 1 : ti;
            }
            vis.splice(pos, 0, dragKey);
            const base = isRail ? cardState.railOrder : cardState.cardOrder;
            const rest = base.filter((k) => !vis.includes(k));
            cardState.setOrder(isRail, vis.concat(rest));
            this.plugin.saveConfigNow();
            this.render();
            this.syncLayoutModal();
            return;
        }
        if (toZone === "rail") {
            const vis = st.rail.slice();
            const fi = vis.indexOf(dragKey);
            if (fi === -1) return;
            vis.splice(fi, 1);
            let pos = vis.length;
            if (targetKey) {
                const ti = vis.indexOf(targetKey);
                if (ti !== -1) pos = after ? ti + 1 : ti;
            }
            vis.splice(pos, 0, dragKey);
            const rest = cardState.railOrder.filter((k) => !vis.includes(k));
            cardState.setOrder(true, vis.concat(rest));
            this.plugin.saveConfigNow();
            this.render();
            this.syncLayoutModal();
            return;
        }
        // 主栏左列 / 右列重排与跨列移动
        const c1 = st.col1.filter((k) => k !== dragKey);
        const c2 = st.col2.filter((k) => k !== dragKey);
        const dest = toZone === "col2" ? c2 : c1;
        let pos = dest.length;
        if (targetKey) {
            const ti = dest.indexOf(targetKey);
            if (ti !== -1) pos = after ? ti + 1 : ti;
        }
        dest.splice(pos, 0, dragKey);
        const colsMap = Object.assign({}, cfg.cardCols || {});
        c1.forEach((k) => { colsMap[k] = 1; });
        c2.forEach((k) => { colsMap[k] = 2; });
        cfg.cardCols = colsMap;
        // 交替合并左右列顺序，兼顾窄屏单列展示与宽卡片位置
        const merged = [];
        const maxLen = Math.max(c1.length, c2.length);
        for (let i = 0; i < maxLen; i++) {
            if (i < c1.length) merged.push(c1[i]);
            if (i < c2.length) merged.push(c2[i]);
        }
        const rest = cardState.cardOrder.filter((k) => !merged.includes(k));
        cardState.setOrder(false, merged.concat(rest));
        this.plugin.saveConfigNow();
        this.render();
        this.syncLayoutModal();
    }

    toggleLayoutWide(key) {
        if (!CARD_KEYS.includes(key)) return;
        const cfg = this.plugin.config;
        const cur = Array.isArray(cfg.wideCards) ? cfg.wideCards.slice() : [];
        const idx = cur.indexOf(key);
        if (idx >= 0) cur.splice(idx, 1);
        else cur.push(key);
        cfg.wideCards = cur;
        this.plugin.saveConfigNow();
        this.render();
        this.syncLayoutModal();
    }

    toggleLayoutHide(key, hide) {
        if (!hide && this.plugin.cardLocked(key)) { this.openLicense(key); return; }
        const cardState = this.getCardState();
        const set = new Set(cardState.hidden);
        if (hide) set.add(key);
        else set.delete(key);
        cardState.setHidden(Array.from(set));
        this.plugin.saveConfigNow();
        this.render();
        this.syncLayoutModal();
    }

    resetLayoutToDefault() {
        const cfg = this.plugin.config;
        const cardState = this.getCardState();
        cardState.setOrder(false, CARD_KEYS.slice());
        cardState.setOrder(true, RAIL_KEYS.slice());
        if (this.viewScope !== "dock") {
            cfg.cardCols = {};
            cfg.wideCards = [];
        }
        this.plugin.saveConfigNow();
        this.render();
        this.syncLayoutModal();
        showMessage("已恢复默认布局", 1600, "info");
    }

    /* ---------------- 自绘下拉 ---------------- */

    notebookLabel(id) {
        if (!id) return "自动选择（优先「日记 / 笔记」笔记本）";
        const nb = (this.plugin.notebooks || []).find((n) => n.id === id);
        return nb ? nb.name : "（所选笔记本已不可用，将自动选择）";
    }

    ddHTML(field, label, valOverride) {
        const cfg = this.plugin.config;
        let val = valOverride != null ? String(valOverride) : "";
        if (field === "diaryNotebook") val = cfg.diaryNotebook || "";
        else if (field === "galleryAlbum") {
            const g = this.data.gallery || galleryEmpty();
            val = cfg.galleryAlbum && (g.albumNames || []).includes(cfg.galleryAlbum) ? cfg.galleryAlbum : "";
        }
        const mini = field === "galleryAlbum" || field === "bmSort";
        return `<div class="swh-dd${mini ? " swh-dd--mini" : ""}" tabindex="0" role="combobox" aria-haspopup="listbox" aria-expanded="false"${mini ? ' title="选择要显示的相册" aria-label="选择相册"' : ""} data-dd="${esc(field)}" data-value="${esc(val)}"><span class="swh-dd__val">${esc(label)}</span><span class="swh-dd__arrow">${ICON.chevD}</span></div>`;
    }

    ddOptions(field) {
        if (field === "diaryNotebook") {
            const list = [{ v: "", label: "自动选择（优先「日记 / 笔记」笔记本）" }];
            (this.plugin.notebooks || []).forEach((n) => list.push({ v: n.id, label: n.name }));
            return list;
        }
        if (field === "galleryAlbum") {
            const g = this.data.gallery || galleryEmpty();
            const list = [{ v: "", label: "全部相册" }];
            (g.albumNames || []).forEach((name) => list.push({ v: name, label: name }));
            return list;
        }
        if (field === "bmGroup") {
            const groups = (this.plugin.bookmarks && this.plugin.bookmarks.groups) || [];
            return [{ v: "", label: "未分类" }].concat(groups.map((g) => ({ v: g.id, label: g.name })));
        }
        if (field === "bmSort") {
            return [{ v: "custom", label: "默认排序" }, { v: "recent", label: "最近访问" }, { v: "visits", label: "访问最多" }, { v: "name", label: "名称 A–Z" }, { v: "added", label: "最近添加" }];
        }
        return [];
    }

    toggleDD(el) {
        if (this.ddEl === el) { this.closeDD(); return; }
        this.openDD(el);
    }

    openDD(el) {
        this.closeDD();
        const field = el.dataset.dd;
        const opts = this.ddOptions(field);
        if (!opts.length) return;
        const portal = document.createElement("div");
        portal.className = "swh-dd-portal";
        portal.setAttribute("role", "listbox");
        const cur = el.dataset.value || "";
        portal.innerHTML = opts.map((o) => `<button type="button" role="option" aria-selected="${o.v === cur ? "true" : "false"}" class="${o.v === cur ? "is-on" : ""}" data-dd-val="${esc(o.v)}"><span>${esc(o.label)}</span></button>`).join("");
        document.body.appendChild(portal);
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const width = Math.max(rect.width, 240);
        const left = Math.max(10, Math.min(rect.left, vw - width - 10));
        const maxH = 280;
        const ph = Math.min(maxH, Math.max(40, portal.scrollHeight));
        let top = rect.bottom + 6;
        if (top + ph > vh - 8) {
            // 下方放不下：先尝试向上展开，仍放不下就夹在视口内
            top = rect.top - 6 - ph;
            if (top < 8) top = Math.max(8, vh - ph - 8);
        }
        portal.style.width = width + "px";
        portal.style.left = left + "px";
        portal.style.top = Math.round(top) + "px";
        portal.style.bottom = "auto";
        portal.style.maxHeight = Math.min(maxH, Math.max(80, vh - top - 8)) + "px";
        portal.addEventListener("click", (e) => {
            const b = e.target.closest && e.target.closest("[data-dd-val]");
            if (!b) return;
            e.stopPropagation();
            this.pickDD(field, b.dataset.ddVal || "");
        });
        el.classList.add("is-open");
        el.setAttribute("aria-expanded", "true");
        this.ddEl = el;
        this.ddPortal = portal;
    }

    pickDD(field, value) {
        const cfg = this.plugin.config;
        if (field === "bmGroup") {
            const el = this.ddEl;
            const v = value || "";
            const opt = this.ddOptions("bmGroup").find((o) => o.v === v);
            if (el) {
                el.dataset.value = v;
                const lab = el.querySelector(".swh-dd__val");
                if (lab) lab.textContent = opt ? opt.label : "未分类";
            }
            this.closeDD();
            return;
        }
        if (field === "bmSort") {
            this.ui.bm.sort = value || "custom";
            this.closeDD();
            if (this.page === "bookmarks") this.refreshBookmarksPage();
            return;
        }
        if (field === "diaryNotebook") cfg.diaryNotebook = value || "";
        else if (field === "galleryAlbum") cfg.galleryAlbum = value || "";
        this.plugin.saveConfigNow();
        this.closeDD();
        this.render();
    }

    closeDD() {
        if (this.ddPortal) { this.ddPortal.remove(); this.ddPortal = null; }
        if (this.ddEl) {
            this.ddEl.classList.remove("is-open");
            this.ddEl.setAttribute("aria-expanded", "false");
            this.ddEl = null;
        }
    }

    /* ---------------- 设置项输入 ---------------- */

    onSettingInput(t) {
        const key = t.dataset.set;
        const cfg = this.plugin.config;
        if (key === "name") cfg.name = String(t.value || "").slice(0, 16);
        else if (key === "quoteText") cfg.quoteText = String(t.value || "").slice(0, 80);
        else if (key === "diaryPath") cfg.diaryPath = String(t.value || "");
        else return;
        this.plugin.saveConfigDebounced();
        // 问候条即时更新，不用等失焦
        if (key === "name") {
            const g = this.el.querySelector(".swh-greet__title");
            if (g) g.textContent = this.greetingText();
        }
        if (key === "quoteText") {
            const q = this.el.querySelector(".swh-greet__sub");
            if (q) q.textContent = this.quoteText();
        }
    }

    onSettingChange(t) {
        const key = t.dataset.set;
        const cfg = this.plugin.config;
        if (key === "recentCount") cfg.recentCount = clampInt(t.value, 3, 30, 8);
        else if (key === "noteCount") cfg.noteCount = clampInt(t.value, 3, 30, 5);
        else if (key === "diaryNotebook") cfg.diaryNotebook = t.value || "";
        else if (key === "name") cfg.name = String(t.value || "").trim().slice(0, 16);
        else if (key === "quoteText") cfg.quoteText = String(t.value || "").trim().slice(0, 80);
        else if (key === "diaryPath") {
            let v = String(t.value || "").trim();
            if (!v) v = "/日记/{yyyy}/{yyyy-MM-dd}";
            if (!v.startsWith("/")) v = "/" + v;
            cfg.diaryPath = v;
        } else if (key === "weatherCity") {
            const v = String(t.value || "").trim().slice(0, 24) || WEATHER_DEFAULT_CITY;
            const changed = v !== cfg.weatherCity;
            cfg.weatherCity = v;
            t.value = v;
            if (changed) this._weatherAfterRender = true;
        } else return;
        this.plugin.saveConfigNow();
        if (this._weatherAfterRender) {
            this._weatherAfterRender = false;
            this.refreshWeather(true);
        } else {
            this.render();
        }
    }

    /* ---------------- 统一动作分发 ---------------- */

    handleAction(t, e) {
        const act = t.dataset.act;
        const p = this.plugin;
        const cfg = p.config;
        switch (act) {
            case "page":
                this.go(t.dataset.page);
                break;
            case "gallery-style-next":
                this.cycleGalleryStyle();
                break;
            case "set-gstyle":
                if (t.dataset.style) this.setGalleryStyle(t.dataset.style);
                break;
            case "set-cards-tab":
                this._cardsTab = t.dataset.tab === "pro" ? "pro" : "normal";
                this.render();
                break;
            case "set-cards-scope":
                this._cardsScope = t.dataset.scope === "dock" ? "dock" : "main";
                this.render();
                break;
            case "gallery-spot":
                this.gallerySpotStep(Number(t.dataset.dir) || 0, t.dataset.idx !== undefined ? Number(t.dataset.idx) : NaN);
                break;
            case "reader-open":
                if (t.dataset.id) this.plugin.openReader(t.dataset.id);
                break;
            case "reader-idea-open":
                if (t.dataset.mark) this.plugin.openReaderIdea(t.dataset.mark);
                else if (t.dataset.id) this.plugin.openReader(t.dataset.id);
                break;
            case "reader-go":
                this.plugin.openReader();
                break;
            case "reader-refresh":
                this.refreshReaderCard();
                break;
            case "reader-tab": {
                const tab = t.dataset.tab === "ideas" ? "ideas" : "books";
                if (!this.ui.reader) this.ui.reader = { tab: "books" };
                if (this.ui.reader.tab === tab) break;
                this.ui.reader.tab = tab;
                const rCard = this.el && this.el.querySelector('[data-card="reader"]');
                if (rCard && this.page === "home") {
                    rCard.outerHTML = this.cardReaderHTML();
                    this.syncCardsMasonry();
                    this.scheduleScrollMark();
                } else {
                    this.render();
                }
                break;
            }
            case "gallery-go":
                this.closeModal();
                this.plugin.openGallery();
                break;
            case "gallery-refresh":
                this.refreshGallery();
                break;
            case "gallery-open":
                if (t.dataset.key) this.openGalleryPhoto(t.dataset.key);
                break;
            case "gallery-step":
                this.galleryStep(Number(t.dataset.dir) || 1);
                break;
            case "refresh":
                this.load();
                break;
            case "layout-open":
                this.openLayoutModal();
                break;
            case "ly-wide":
                if (t.dataset.id) this.toggleLayoutWide(t.dataset.id);
                break;
            case "ly-hide":
                if (t.dataset.id) this.toggleLayoutHide(t.dataset.id, true);
                break;
            case "ly-show":
                if (t.dataset.id) this.toggleLayoutHide(t.dataset.id, false);
                break;
            case "ly-reset":
                this.resetLayoutToDefault();
                break;
            case "weather-refresh":
                this.refreshWeather(true);
                break;
            case "sub-prev": {
                const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
                const d = new Date(st.y, st.m - 1, 1);
                st.y = d.getFullYear(); st.m = d.getMonth();
                this.rerenderSubsCard();
                break;
            }
            case "sub-next": {
                const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
                const d = new Date(st.y, st.m + 1, 1);
                st.y = d.getFullYear(); st.m = d.getMonth();
                this.rerenderSubsCard();
                break;
            }
            case "sub-today": {
                const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
                const n = new Date();
                st.y = n.getFullYear(); st.m = n.getMonth();
                this.rerenderSubsCard();
                break;
            }
            case "sub-sort": {
                const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
                const order = this.page === "subscriptions" ? ["date", "amount", "name"] : ["date", "amount", "name", "all"];
                st.sort = order[(order.indexOf(st.sort) + 1) % order.length];
                this.rerenderSubsCard();
                break;
            }
            case "sub-filter": {
                const st = this.ui.subs || (this.ui.subs = { y: new Date().getFullYear(), m: new Date().getMonth(), sort: "date", filter: "all" });
                st.filter = t.dataset.val || "all";
                this.rerenderSubsCard();
                break;
            }
            case "sub-open-page":
                if (this.plugin.cardLocked("subscriptions")) { this.openLicense("subscriptions"); break; }
                this.page = "subscriptions";
                this.render();
                break;
            case "sub-add":
                this.openSubModal(null);
                break;
            /* 快捷模板 */
            case "tpl-run":
                if (t.dataset.id) this.runTemplate(t.dataset.id);
                break;
            case "tpl-add":
                this.openTemplateModal(null);
                break;
            case "tpl-edit":
                e.stopPropagation();
                if (t.dataset.id) this.openTemplateModal(t.dataset.id);
                break;
            case "tpl-save":
                this.saveTemplateFromModal();
                break;
            case "tpl-del":
                if (t.dataset.id) this.deleteTemplate(t.dataset.id);
                break;
            case "tpl-icon":
                if (this.modalEl && t.dataset.val) {
                    const ii = this.modalEl.querySelector('[data-tpl-f="icon"]');
                    if (ii) ii.value = t.dataset.val;
                    this.modalEl.querySelectorAll('[data-act="tpl-icon"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                }
                break;
            /* 我的装备 / 资产折旧 */
            case "asset-open-page":
                if (this.plugin.cardLocked("assets")) { this.openLicense("assets"); break; }
                this.page = "assets";
                this.render();
                break;
            case "asset-add":
                this.openAssetModal(null);
                break;
            case "asset-edit":
                if (t.dataset.id) this.openAssetModal(t.dataset.id);
                break;
            case "asset-cat":
                if (this._assetDraft && t.dataset.val) {
                    this._assetDraft.category = t.dataset.val;
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="asset-cat"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                    }
                }
                break;
            case "asset-status":
                if (this._assetDraft && t.dataset.val) {
                    this._assetDraft.status = t.dataset.val;
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="asset-status"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                        const rs = this.modalEl.querySelector("[data-ast-resale]");
                        if (rs) rs.classList.toggle("is-hide", t.dataset.val === "active");
                    }
                }
                break;
            case "asset-save":
                this.saveAssetFromModal();
                break;
            case "asset-del":
                if (t.dataset.id) this.deleteAsset(t.dataset.id);
                break;
            case "asset-filter": {
                const st = this.ui.assets || (this.ui.assets = { filter: "all", sort: "daily" });
                st.filter = t.dataset.val || "all";
                this.render();
                break;
            }
            case "asset-sort": {
                const st = this.ui.assets || (this.ui.assets = { filter: "all", sort: "daily" });
                const order = ["daily", "price", "date"];
                st.sort = order[(order.indexOf(st.sort) + 1) % order.length];
                this.render();
                break;
            }
            /* 影音墙（电影 / 剧集 · 豆瓣联动） */
            case "mov-open-page":
                if (this.plugin.cardLocked("movies")) { this.openLicense("movies"); break; }
                this.page = "movies";
                this.render();
                break;
            case "mov-add":
                this.openMovieModal(null);
                break;
            case "mov-detail":
                if (t.dataset.id) this.openMovieDetailModal(t.dataset.id);
                break;
            case "mov-edit":
                if (t.dataset.id) this.openMovieModal(t.dataset.id);
                break;
            case "mov-save":
                this.saveMovieFromModal();
                break;
            case "mov-del":
                if (t.dataset.id) this.deleteMovie(t.dataset.id);
                break;
            case "mov-status-filter":
                this.moviesUI().status = t.dataset.val || "all";
                this.refreshMoviesView(null);
                break;
            case "mov-type-filter":
                this.moviesUI().type = t.dataset.val || "all";
                this.refreshMoviesView(null);
                break;
            case "mov-sort": {
                const st = this.moviesUI();
                const order = ["updated", "douban", "my", "year"];
                st.sort = order[(order.indexOf(st.sort) + 1) % order.length];
                this.refreshMoviesView(null);
                break;
            }
            case "mov-form-type":
                if (this._movDraft && t.dataset.val) {
                    this._movDraft.type = t.dataset.val === "tv" ? "tv" : "movie";
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="mov-form-type"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === this._movDraft.type));
                        const epRow = this.modalEl.querySelector("[data-mov-eprow]");
                        if (epRow) epRow.classList.toggle("is-hide", this._movDraft.type !== "tv");
                    }
                }
                break;
            case "mov-form-status":
                if (this._movDraft && t.dataset.val) {
                    this._movDraft.status = t.dataset.val;
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="mov-form-status"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                    }
                }
                break;
            case "mov-form-rate":
                if (this._movDraft && t.dataset.val) {
                    const r = Number(t.dataset.val) || 0;
                    this._movDraft.myRating = this._movDraft.myRating === r ? 0 : r;
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="mov-form-rate"]').forEach((b) => {
                            const n = Number(b.dataset.val) || 0;
                            const on = this._movDraft.myRating >= n;
                            b.classList.toggle("is-on", on);
                            b.innerHTML = on ? ICON.starFill : ICON.star;
                        });
                    }
                }
                break;
            case "mov-db-search":
                this.searchDoubanInModal();
                break;
            case "mov-db-pick":
                if (t.dataset.idx !== undefined) this.pickDoubanResult(Number(t.dataset.idx));
                break;
            case "mov-open-db":
                if (t.dataset.url) openExternalUrl(t.dataset.url);
                break;
            case "mov-sync-db":
                if (t.dataset.id) this.refreshMovieFromDouban(t.dataset.id);
                break;
            case "mov-quick-status":
                if (t.dataset.id && t.dataset.val) this.quickMovieStatus(t.dataset.id, t.dataset.val);
                break;
            case "mov-quick-rate":
                if (t.dataset.id && t.dataset.val) this.quickMovieRate(t.dataset.id, Number(t.dataset.val));
                break;
            case "mov-ep-inc":
                if (t.dataset.id) this.quickMovieEp(t.dataset.id, 1);
                break;
            case "mov-ep-dec":
                if (t.dataset.id) this.quickMovieEp(t.dataset.id, -1);
                break;
            case "mov-doc":
                if (t.dataset.id) this.openOrCreateMovieDoc(t.dataset.id);
                break;
            /* 习惯打卡 */
            case "habit-add":
                this.openHabitModal(null);
                break;
            case "habit-edit":
                if (t.dataset.id) this.openHabitModal(t.dataset.id);
                break;
            case "habit-toggle":
                if (t.dataset.id && t.dataset.date) this.toggleHabitDay(t.dataset.id, t.dataset.date);
                break;
            case "habit-icon":
                if (this.modalEl && t.dataset.val) {
                    const ii = this.modalEl.querySelector('[data-hab-f="icon"]');
                    if (ii) ii.value = t.dataset.val;
                    this.modalEl.querySelectorAll('[data-act="habit-icon"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                }
                break;
            case "habit-preset":
                if (this.modalEl) {
                    const ni = this.modalEl.querySelector('[data-hab-f="name"]');
                    const ii = this.modalEl.querySelector('[data-hab-f="icon"]');
                    if (ni && t.dataset.name) ni.value = t.dataset.name;
                    if (ii && t.dataset.icon) {
                        ii.value = t.dataset.icon;
                        this.modalEl.querySelectorAll('[data-act="habit-icon"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.icon));
                    }
                }
                break;
            case "habit-save":
                this.saveHabitFromModal();
                break;
            case "habit-del":
                if (t.dataset.id) this.deleteHabit(t.dataset.id);
                break;
            /* 倒数日 */
            case "cd-add":
                this.openCountdownModal(null);
                break;
            case "cd-edit":
                if (t.dataset.id) this.openCountdownModal(t.dataset.id);
                break;
            case "cd-repeat":
                if (this._cdDraft && t.dataset.val) {
                    this._cdDraft.repeat = t.dataset.val;
                    if (this.modalEl) {
                        this.modalEl.querySelectorAll('[data-act="cd-repeat"]').forEach((b) => b.classList.toggle("is-on", b.dataset.val === t.dataset.val));
                    }
                }
                break;
            case "cd-save":
                this.saveCountdownFromModal();
                break;
            case "cd-del":
                if (t.dataset.id) this.deleteCountdown(t.dataset.id);
                break;
            case "sub-edit":
                if (t.dataset.id) this.openSubModal(t.dataset.id);
                break;
            case "sub-toggle-paid":
                if (t.dataset.id && t.dataset.date) this.toggleSubPaid(t.dataset.id, t.dataset.date);
                break;
            case "sub-info":
                this.openSubInfoModal();
                break;
            case "sub-del":
                if (t.dataset.id) this.deleteSub(t.dataset.id);
                break;
            case "sub-preset": {
                const key = t.dataset.preset;
                const p = SUB_PRESETS.find((x) => x.key === key);
                if (!p || !this._subDraft || !this.modalEl) break;
                this._subDraft.iconKey = p.key;
                this.modalEl.querySelectorAll(".swh-subform__preset").forEach((el) => el.classList.toggle("is-on", el.dataset.preset === key));
                const nameInp = this.modalEl.querySelector("[data-sub-name]");
                if (nameInp && (!nameInp.value.trim() || SUB_PRESETS.some((x) => x.name === nameInp.value.trim()))) nameInp.value = p.name;
                const amtInp = this.modalEl.querySelector("[data-sub-amount]");
                if (amtInp && !amtInp.value.trim() && p.defaultAmount) amtInp.value = p.defaultAmount.toFixed(2);
                break;
            }
            case "sub-curr": {
                const val = t.dataset.val;
                if (!this._subDraft || !this.modalEl || !SUB_CURRENCIES.some((c) => c.key === val)) break;
                this._subDraft.currency = val;
                this.modalEl.querySelectorAll('[data-act="sub-curr"]').forEach((el) => el.classList.toggle("is-on", el.dataset.val === val));
                break;
            }
            case "sub-cycle": {
                const val = t.dataset.val;
                if (!this._subDraft || !this.modalEl || !SUB_CYCLES.some((c) => c.key === val)) break;
                this._subDraft.cycle = val;
                this.modalEl.querySelectorAll('[data-act="sub-cycle"]').forEach((el) => el.classList.toggle("is-on", el.dataset.val === val));
                break;
            }
            case "sub-modal-paid": {
                if (!this._subDraft) break;
                this._subDraft.paid = !this._subDraft.paid;
                t.classList.toggle("is-on", this._subDraft.paid);
                t.setAttribute("aria-pressed", this._subDraft.paid ? "true" : "false");
                t.innerHTML = `<span>${this._subDraft.paid ? "✓ 已支付" : "待支付"}</span>`;
                break;
            }
            case "sub-reset-demo": {
                this.plugin.subs = defaultSubsData();
                this.plugin.saveSubs();
                this.closeModal();
                this.rerenderSubsCard();
                showMessage("已恢复 6 条示例订阅", 1800, "info");
                break;
            }
            case "sub-clear-all": {
                this.plugin.subs = { initialized: true, items: [], paid: {} };
                this.plugin.saveSubs();
                this.closeModal();
                this.rerenderSubsCard();
                showMessage("已清空全部订阅", 1800, "info");
                break;
            }
            case "appearance":
                this.openAppearance();
                break;
            case "capture":
                this.openCapture();
                break;
            case "help":
                this.openHelp();
                break;
            case "cap-tab": {
                const ta = this.modalEl && this.modalEl.querySelector("[data-cap-text]");
                if (ta) this._capText = ta.value;
                this.openCapture(t.dataset.tab);
                break;
            }
            case "cap-save":
                this.saveCapture();
                break;
            case "todo-add":
                this.addTodo();
                break;
            case "todo-toggle":
                if (t.dataset.id) this.toggleTodo(t.dataset.id);
                break;
            case "todo-del":
                if (t.dataset.id) this.delTodo(t.dataset.id);
                break;
            case "todo-tomorrow":
                if (t.dataset.id) this.tomorrowTodo(t.dataset.id);
                break;
            case "todo-today":
                if (t.dataset.id) this.todayTodo(t.dataset.id);
                break;
            case "todo-important":
                if (t.dataset.id) this.toggleTodoImportant(t.dataset.id);
                break;
            case "todo-edit":
                if (t.dataset.id) this.startTodoEdit(t.dataset.id);
                break;
            case "todo-edit-save":
                this.saveTodoEdit();
                break;
            case "todo-edit-cancel":
                this.cancelTodoEdit();
                break;
            case "todo-date-open":
                if (t.dataset.id) this.openTodoDateModal(t.dataset.id);
                break;
            case "todo-date-quick": {
                const id = t.dataset.id;
                const dk = t.dataset.d;
                this.closeModal();
                this.setTodoDate(id, dk);
                break;
            }
            case "todo-imp": {
                const ui = this.todoUI();
                ui.imp = !ui.imp;
                this.render();
                break;
            }
            case "todo-page-add":
                this.addTodoPage();
                break;
            case "todo-filter": {
                const ui = this.todoUI();
                const f = ["today", "tomorrow", "all", "done"].indexOf(t.dataset.f) !== -1 ? t.dataset.f : "today";
                ui.filter = f;
                ui.date = f === "tomorrow" ? "tomorrow" : "today";
                this.render();
                break;
            }
            case "todo-date": {
                const ui = this.todoUI();
                ui.date = t.dataset.date === "tomorrow" ? "tomorrow" : "today";
                if (ui.date === "tomorrow") ui.filter = "tomorrow";
                else if (ui.filter === "tomorrow") ui.filter = "today";
                this.render();
                const inp = this.el && this.el.querySelector('[data-draft="todo-page"]');
                if (inp) inp.focus();
                break;
            }
            case "todo-clear-done":
                this.clearDoneTodos();
                break;
            case "space-open":
                if (t.dataset.box) this.openSpaceModal(t.dataset.box);
                break;
            case "node-done": {
                e.stopPropagation();
                const id = t.dataset.id || (t.closest(".swh-nitem") && t.closest(".swh-nitem").dataset.id);
                this.nodeDone(id, t.dataset.node || "");
                break;
            }
            case "heat-day":
                if (t.dataset.day) this.openDayModal(t.dataset.day);
                break;
            case "focus-toggle":
                this.focusToggle();
                break;
            case "focus-reset":
                this.focusReset();
                break;
            case "focus-mode":
                this.focusMode(t.dataset.mode);
                break;
            case "set-amb":
                if (t.dataset.amb) {
                    cfg.ambience = t.dataset.amb;
                    p.saveConfigNow();
                    this.render();
                }
                break;
            case "set-pet":
                if (t.dataset.pet) {
                    cfg.pet = t.dataset.pet;
                    p.saveConfigNow();
                    this.render();
                }
                break;
            case "bm-add":
                this.openBookmarkModal(null);
                break;
            case "bm-open": {
                if (e && e.preventDefault) e.preventDefault();
                const bmo = ((p.bookmarks && p.bookmarks.items) || []).find((x) => x.id === t.dataset.id);
                if (bmo) {
                    this.touchBookmark(bmo);
                    if (this.page === "bookmarks") this.refreshBookmarksPage();
                    p.openBookmarkTab(bmo);
                }
                break;
            }
            case "bm-ext": {
                const bme = ((p.bookmarks && p.bookmarks.items) || []).find((x) => x.id === t.dataset.id);
                if (bme) {
                    this.touchBookmark(bme);
                    if (this.page === "bookmarks") this.refreshBookmarksPage();
                    openExternalUrl(bme.url);
                }
                break;
            }
            case "bm-edit":
                if (t.dataset.id) this.openBookmarkModal(t.dataset.id);
                break;
            case "bm-del":
                if (t.dataset.id) this.deleteBookmark(t.dataset.id);
                break;
            case "bm-pin":
                if (t.dataset.id) this.toggleBookmarkPin(t.dataset.id);
                break;
            case "bm-pin-toggle": {
                if (!this._bmDraft) break;
                this._bmDraft.pinned = !this._bmDraft.pinned;
                const bBtn = this.modalEl && this.modalEl.querySelector('[data-act="bm-pin-toggle"]');
                if (bBtn) {
                    bBtn.classList.toggle("is-on", this._bmDraft.pinned);
                    bBtn.setAttribute("aria-pressed", this._bmDraft.pinned ? "true" : "false");
                    const sp = bBtn.querySelector("span");
                    if (sp) sp.textContent = this._bmDraft.pinned ? "已置顶" : "普通";
                }
                break;
            }
            case "bm-filter":
                this.ui.bm.group = t.dataset.group || "all";
                this.refreshBookmarksPage();
                break;
            case "bm-clear-filter":
                this.ui.bm.q = "";
                this.ui.bm.group = "all";
                this.render();
                break;
            case "bmg-open":
                this.openBmGroupsModal();
                break;
            case "bmg-add":
                this.addBmGroup();
                break;
            case "bmg-rename":
                if (t.dataset.group) this.openBmGroupsModal(t.dataset.group);
                break;
            case "bmg-rename-save":
                if (t.dataset.group) this.renameBmGroup(t.dataset.group);
                break;
            case "bmg-rename-cancel":
                this.openBmGroupsModal();
                break;
            case "bmg-del":
                if (t.dataset.group) this.deleteBmGroup(t.dataset.group);
                break;
            case "modal-close":
                this.closeModal();
                break;
            case "confirm-ok": {
                const cb = this._confirm;
                this._confirm = null;
                this.closeModal();
                if (typeof cb === "function") cb();
                break;
            }
            case "modal-primary":
                if (this._modalKey === "group") this.saveGroupModal();
                else if (this._modalKey === "bookmark") this.saveBookmarkModal();
                else if (this._modalKey === "subscription") this.saveSubModal();
                else if (this._modalKey === "license") this.activateLicenseFromModal();
                else if (this._modalKey === "tododate") {
                    const inp = this.modalEl && this.modalEl.querySelector("[data-todo-date-input]");
                    const id = this._todoDateId;
                    const v = inp ? String(inp.value || "") : "";
                    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(v)) { showMessage("请选择有效日期", 1800, "error"); break; }
                    this.closeModal();
                    this.setTodoDate(id, v);
                }
                break;
            case "license-open":
                this.openLicense("");
                break;
            case "license-remove":
                this.removeLicense();
                break;
            case "open": {
                const id = t.dataset.id;
                if (!id) break;
                this._docs.set(id, this.docInfo(id));
                this.plugin.openDoc(id);
                break;
            }
            case "pin": {
                const id = t.dataset.id;
                if (!id) break;
                if (this.isPinned(id)) this.unpinDoc(id);
                else this.pinDoc(this.docInfo(id), "default");
                this.render();
                break;
            }
            case "unpin": {
                const id = t.dataset.id;
                if (!id) break;
                if (this.unpinDoc(id)) {
                    if (this._modalKey === "pick") this.renderPickList();
                    this.render();
                }
                break;
            }
            case "quick-add":
                this.openPicker({ group: t.dataset.group || "default", mode: "pin" });
                break;
            case "quick-group-tab": {
                const gid = t.dataset.group || "default";
                const cfg = this.plugin.config;
                if (cfg.quickGroupActive === gid) break;
                cfg.quickGroupActive = gid;
                this.plugin.saveConfigNow();
                this.render();
                break;
            }
            case "pick-row":
                if (t.dataset.id) this.pickRowClick(t.dataset.id);
                break;
            case "note-add":
                this.addNote();
                break;
            case "note-del":
                if (t.dataset.id) this.deleteNote(t.dataset.id);
                break;
            case "note-pin":
                if (t.dataset.id) this.toggleNotePin(t.dataset.id);
                break;
            case "note-edit":
                if (t.dataset.id) this.startNoteEdit(t.dataset.id);
                break;
            case "note-edit-save":
                this.saveNoteEdit();
                break;
            case "note-edit-cancel":
                this.cancelNoteEdit();
                break;
            case "note-copy":
                if (t.dataset.id) this.copyNote(t.dataset.id);
                break;
            case "note-todo":
                if (t.dataset.id) this.noteToTodo(t.dataset.id);
                break;
            case "note-filter": {
                const ui = this.noteUI();
                ui.filter = t.dataset.f === "pinned" ? "pinned" : "all";
                this.refreshNotesPage();
                break;
            }
            case "search-open": {
                const idx = parseInt(t.dataset.idx, 10);
                const it = this.ui.search.items[idx >= 0 ? idx : 0] || this.ui.search.items.find((x) => x.id === t.dataset.id);
                this.openSearchItem(it);
                break;
            }
            case "cal-prev":
                this.changeMonth(-1);
                break;
            case "cal-next":
                this.changeMonth(1);
                break;
            case "cal-today": {
                const d = new Date();
                const y = d.getFullYear();
                const m = d.getMonth();
                this.ui.cal.y = y;
                this.ui.cal.m = m;
                this.render();
                this.fetchMonthDots(y, m).then((dots) => {
                    if (this.detached || this.ui.cal.y !== y || this.ui.cal.m !== m) return;
                    this.data.dots = dots || {};
                    this.render();
                }).catch(() => { /* ignore */ });
                break;
            }
            case "cal-day":
                if (t.dataset.day) this.openDayModal(t.dataset.day);
                break;
            case "day-open":
                if (t.dataset.id) {
                    this.closeModal();
                    this.plugin.openDoc(t.dataset.id);
                }
                break;
            case "day-new":
                if (t.dataset.day) this.createDiaryForDay(t.dataset.day);
                break;
            case "group-add":
                this.openGroupModal(null);
                break;
            case "group-rename": {
                const g = p.quick.groups.find((x) => x.id === t.dataset.group);
                if (g) this.openGroupModal(g);
                break;
            }
            case "group-del":
                if (t.dataset.group) this.confirmDeleteGroup(t.dataset.group);
                break;
            case "toggle-card": {
                const key = t.dataset.card;
                if (!key) break;
                const scope = this.cardsScope();
                if (PRO_CARD_KEYS.includes(key) && this.plugin.cardLocked(key)) {
                    this.openLicense(key);
                    break;
                }
                if (key === "gallery") { this.toggleGalleryCard(scope); break; }
                if (key === "project") { this.toggleProjectCard(scope); break; }
                if (key === "reader") { this.toggleReaderCard(scope); break; }
                const cardState = this.getCardState(scope);
                if (cardState.has(key)) cardState.removeHidden(key); else cardState.addHidden(key);
                p.saveConfigNow();
                this.render();
                break;
            }
            case "cards-reset": {
                const scope = t.dataset.scope === "pro" ? "pro" : "normal";
                const cardState = this.getCardState(this.cardsScope());
                cardState.setHidden(cardState.hidden.filter((k) => PRO_CARD_KEYS.includes(k) !== (scope === "pro")));
                p.saveConfigNow();
                this.render();
                if (scope === "pro") {
                    if (!p.isPro()) showMessage("Pro 卡片需激活 Pro 后显示", 2600);
                    else showMessage("Pro 卡片已全部显示", 1800);
                } else {
                    showMessage("常规卡片已全部显示", 1800);
                }
                break;
            }
            case "card-up":
            case "card-down": {
                const key = t.dataset.card;
                const cardState = this.getCardState(this.cardsScope());
                const isRail = RAIL_KEYS.includes(key);
                const arr = (isRail ? cardState.railOrder : cardState.cardOrder).slice();
                const i = arr.indexOf(key);
                if (i === -1) break;
                const keyIsPro = PRO_CARD_KEYS.includes(key);
                const step = act === "card-up" ? -1 : 1;
                let j = i + step;
                while (j >= 0 && j < arr.length && PRO_CARD_KEYS.includes(arr[j]) !== keyIsPro) j += step;
                if (j < 0 || j >= arr.length) break;
                arr.splice(i, 1);
                arr.splice(j, 0, key);
                cardState.setOrder(isRail, arr);
                p.saveConfigNow();
                this.render();
                break;
            }
            case "toggle-nav": {
                const key = t.dataset.nav;
                if (!NAV_MID_KEYS.includes(key)) break;
                if ((key === "subscriptions" || key === "assets" || key === "movies") && p.cardLocked(key)) {
                    this.openLicense(key);
                    break;
                }
                const hidden = cfg.hiddenNav || (cfg.hiddenNav = []);
                const i = hidden.indexOf(key);
                if (i === -1) hidden.push(key); else hidden.splice(i, 1);
                p.saveConfigNow();
                this.render();
                break;
            }
            case "nav-up":
            case "nav-down": {
                const key = t.dataset.nav;
                if (!NAV_MID_KEYS.includes(key)) break;
                const arr = normalizeOrder(cfg.navOrder, NAV_MID_KEYS).slice();
                const i = arr.indexOf(key);
                const j = act === "nav-up" ? i - 1 : i + 1;
                if (i === -1 || j < 0 || j >= arr.length) break;
                arr.splice(i, 1);
                arr.splice(j, 0, key);
                cfg.navOrder = arr;
                p.saveConfigNow();
                this.render();
                break;
            }
            case "nav-reset":
                cfg.navOrder = NAV_MID_KEYS.slice();
                cfg.hiddenNav = [];
                p.saveConfigNow();
                this.render();
                showMessage("顶栏导航已恢复默认", 1500);
                break;
            case "toggle-launch":
                cfg.openOnLaunch = !cfg.openOnLaunch;
                p.saveConfigNow();
                this.render();
                break;
            case "toggle-closeall":
                cfg.openHomeOnCloseAll = !cfg.openHomeOnCloseAll;
                p.saveConfigNow();
                this.render();
                break;
            case "toggle-greeting":
                cfg.showGreeting = !cfg.showGreeting;
                p.saveConfigNow();
                this.render();
                break;
            case "set-mode":
                if (t.dataset.mode) {
                    cfg.themeMode = t.dataset.mode;
                    p.applyTheme();
                    p.saveConfigNow();
                    this.render();
                    this.syncLookModal();
                }
                break;
            case "set-skin":
                if (t.dataset.skin) {
                    cfg.skin = t.dataset.skin;
                    p.applyTheme();
                    p.saveConfigNow();
                    this.render();
                    this.syncLookModal();
                }
                break;
            case "skin-add": {
                const curDef = allSkinsOf(cfg).find((x) => x.key === cfg.skin);
                openSkinColorPicker(t, curDef ? curDef.color : "#4b55c8", (color) => {
                    const c2 = p.config;
                    c2.customSkins = Array.isArray(c2.customSkins) ? c2.customSkins : [];
                    let n = 1;
                    while (c2.customSkins.some((x) => x.name === `自定义 ${n}`)) n += 1;
                    const key = "custom-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1000);
                    c2.customSkins.push({ key, name: `自定义 ${n}`, color, custom: true });
                    c2.skin = key;
                    p.applyTheme();
                    p.saveConfigNow();
                    this.render();
                    if (this.modalEl && this._modalKey === "appearance") this.openAppearance();
                });
                break;
            }
            case "skin-rename": {
                const item = t.closest(".swh-skin-item");
                const key = t.dataset.skin || "";
                const def = allSkinsOf(p.config).find((x) => x.key === key && x.custom);
                const btn = item && item.querySelector(".swh-skin");
                if (!item || !btn || !def) break;
                const input = document.createElement("input");
                input.type = "text";
                input.className = "swh-skin-rename";
                input.value = def.name;
                input.maxLength = 16;
                input.setAttribute("aria-label", "皮肤名称");
                input.setAttribute("spellcheck", "false");
                btn.style.display = "none";
                item.classList.add("is-editing");
                item.appendChild(input);
                requestAnimationFrame(() => { input.focus(); input.select(); });
                let done = false;
                const finish = (save) => {
                    if (done) return;
                    done = true;
                    const c2 = p.config;
                    const list = Array.isArray(c2.customSkins) ? c2.customSkins : [];
                    const targetSkin = list.find((x) => x.key === key);
                    if (save && targetSkin) {
                        let name = (input.value || "").trim().slice(0, 16);
                        if (name && name !== targetSkin.name) {
                            const taken = new Set(allSkinsOf(c2).filter((x) => x.key !== key).map((x) => x.name));
                            if (taken.has(name)) {
                                const base = name;
                                let n = 2;
                                while (taken.has(`${base} ${n}`)) n += 1;
                                name = `${base} ${n}`;
                            }
                            targetSkin.name = name;
                            p.applyTheme();
                            p.saveConfigNow();
                        }
                    }
                    this.render();
                    if (this.modalEl && this._modalKey === "appearance") this.openAppearance();
                };
                input.addEventListener("keydown", (ev) => {
                    ev.stopPropagation();
                    if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
                    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); finish(false); }
                });
                input.addEventListener("blur", () => finish(true));
                input.addEventListener("click", (ev) => ev.stopPropagation());
                input.addEventListener("mousedown", (ev) => ev.stopPropagation());
                break;
            }
            case "skin-del": {
                const key = t.dataset.skin || "";
                if (!key || isLockedSkin(key)) break;
                cfg.customSkins = Array.isArray(cfg.customSkins) ? cfg.customSkins : [];
                const ci = cfg.customSkins.findIndex((s) => s.key === key);
                if (ci >= 0) cfg.customSkins.splice(ci, 1);
                else {
                    cfg.hiddenSkins = Array.isArray(cfg.hiddenSkins) ? cfg.hiddenSkins : [];
                    if (cfg.hiddenSkins.indexOf(key) === -1) cfg.hiddenSkins.push(key);
                }
                if (cfg.skin === key) cfg.skin = "indigo";
                p.applyTheme();
                p.saveConfigNow();
                this.render();
                if (this.modalEl && this._modalKey === "appearance") this.openAppearance();
                break;
            }
            case "set-quote-mode":
                cfg.quoteMode = t.dataset.val === "fixed" ? "fixed" : "daily";
                p.saveConfigNow();
                this.render();
                break;
            case "set-weekstart":
                cfg.weekStart = Number(t.dataset.val) === 0 ? 0 : 1;
                p.saveConfigNow();
                this.render();
                break;
            case "set-note-mode":
                cfg.noteMode = t.dataset.val === "append" ? "append" : "local";
                p.saveConfigNow();
                this.render();
                break;
            case "note-doc-pick":
                this.openPicker({ mode: "target" });
                break;
            case "usage-clear":
                this.confirmModal({
                    title: "清空使用时长记录？",
                    desc: "只清空插件后台累计的每日使用时长；文档、常用文档和随记都不受影响。",
                    okLabel: "清空记录",
                    danger: true,
                    onOk: () => {
                        p.usage = { since: fmtDateKey(new Date()), days: {} };
                        p.saveUsage();
                        cfg.usageSince = p.usage.since;
                        p.saveConfigNow();
                        this.render();
                        showMessage("已清空使用时长记录");
                    }
                });
                break;
            default:
                break;
        }
    }
}

/* ------------------------------------------------------------------ *
 * Pro 离线授权校验（Ed25519；内嵌 tweetnacl-js 1.0.3，仅用于验签）
 * 公钥见文件顶部 PRO_PUBKEY_B64，私钥不需要、也不应该放进插件
 * ------------------------------------------------------------------ */
const SWC_NACL = (function () {
    const module = { exports: {} };
    const self = { crypto: (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.getRandomValues) ? globalThis.crypto : { getRandomValues(a) { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); return a; } } };
    !function(i){"use strict";var v=function(r){var t,n=new Float64Array(16);if(r)for(t=0;t<r.length;t++)n[t]=r[t];return n},h=function(){throw new Error("no PRNG")},o=new Uint8Array(16),n=new Uint8Array(32);n[0]=9;var s=v(),u=v([1]),p=v([56129,1]),c=v([30883,4953,19914,30187,55467,16705,2637,112,59544,30585,16505,36039,65139,11119,27886,20995]),y=v([61785,9906,39828,60374,45398,33411,5274,224,53552,61171,33010,6542,64743,22239,55772,9222]),e=v([54554,36645,11616,51542,42930,38181,51040,26924,56412,64982,57905,49316,21502,52590,14035,8553]),a=v([26200,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214,26214]),l=v([41136,18958,6951,50414,58488,44335,6150,12099,55207,15867,153,11085,57099,20417,9344,11139]);function f(r,t,n,e){r[t]=n>>24&255,r[t+1]=n>>16&255,r[t+2]=n>>8&255,r[t+3]=255&n,r[t+4]=e>>24&255,r[t+5]=e>>16&255,r[t+6]=e>>8&255,r[t+7]=255&e}function w(r,t,n,e,o){var i,h=0;for(i=0;i<o;i++)h|=r[t+i]^n[e+i];return(1&h-1>>>8)-1}function b(r,t,n,e){return w(r,t,n,e,16)}function g(r,t,n,e){return w(r,t,n,e,32)}function A(r,t,n,e){!function(r,t,n,e){for(var o,i=255&e[0]|(255&e[1])<<8|(255&e[2])<<16|(255&e[3])<<24,h=255&n[0]|(255&n[1])<<8|(255&n[2])<<16|(255&n[3])<<24,a=255&n[4]|(255&n[5])<<8|(255&n[6])<<16|(255&n[7])<<24,f=255&n[8]|(255&n[9])<<8|(255&n[10])<<16|(255&n[11])<<24,s=255&n[12]|(255&n[13])<<8|(255&n[14])<<16|(255&n[15])<<24,u=255&e[4]|(255&e[5])<<8|(255&e[6])<<16|(255&e[7])<<24,c=255&t[0]|(255&t[1])<<8|(255&t[2])<<16|(255&t[3])<<24,y=255&t[4]|(255&t[5])<<8|(255&t[6])<<16|(255&t[7])<<24,l=255&t[8]|(255&t[9])<<8|(255&t[10])<<16|(255&t[11])<<24,w=255&t[12]|(255&t[13])<<8|(255&t[14])<<16|(255&t[15])<<24,v=255&e[8]|(255&e[9])<<8|(255&e[10])<<16|(255&e[11])<<24,p=255&n[16]|(255&n[17])<<8|(255&n[18])<<16|(255&n[19])<<24,b=255&n[20]|(255&n[21])<<8|(255&n[22])<<16|(255&n[23])<<24,g=255&n[24]|(255&n[25])<<8|(255&n[26])<<16|(255&n[27])<<24,A=255&n[28]|(255&n[29])<<8|(255&n[30])<<16|(255&n[31])<<24,_=255&e[12]|(255&e[13])<<8|(255&e[14])<<16|(255&e[15])<<24,U=i,d=h,E=a,x=f,M=s,m=u,B=c,S=y,k=l,K=w,Y=v,L=p,T=b,z=g,R=A,P=_,N=0;N<20;N+=2)U^=(o=(T^=(o=(k^=(o=(M^=(o=U+T|0)<<7|o>>>25)+U|0)<<9|o>>>23)+M|0)<<13|o>>>19)+k|0)<<18|o>>>14,m^=(o=(d^=(o=(z^=(o=(K^=(o=m+d|0)<<7|o>>>25)+m|0)<<9|o>>>23)+K|0)<<13|o>>>19)+z|0)<<18|o>>>14,Y^=(o=(B^=(o=(E^=(o=(R^=(o=Y+B|0)<<7|o>>>25)+Y|0)<<9|o>>>23)+R|0)<<13|o>>>19)+E|0)<<18|o>>>14,P^=(o=(L^=(o=(S^=(o=(x^=(o=P+L|0)<<7|o>>>25)+P|0)<<9|o>>>23)+x|0)<<13|o>>>19)+S|0)<<18|o>>>14,U^=(o=(x^=(o=(E^=(o=(d^=(o=U+x|0)<<7|o>>>25)+U|0)<<9|o>>>23)+d|0)<<13|o>>>19)+E|0)<<18|o>>>14,m^=(o=(M^=(o=(S^=(o=(B^=(o=m+M|0)<<7|o>>>25)+m|0)<<9|o>>>23)+B|0)<<13|o>>>19)+S|0)<<18|o>>>14,Y^=(o=(K^=(o=(k^=(o=(L^=(o=Y+K|0)<<7|o>>>25)+Y|0)<<9|o>>>23)+L|0)<<13|o>>>19)+k|0)<<18|o>>>14,P^=(o=(R^=(o=(z^=(o=(T^=(o=P+R|0)<<7|o>>>25)+P|0)<<9|o>>>23)+T|0)<<13|o>>>19)+z|0)<<18|o>>>14;U=U+i|0,d=d+h|0,E=E+a|0,x=x+f|0,M=M+s|0,m=m+u|0,B=B+c|0,S=S+y|0,k=k+l|0,K=K+w|0,Y=Y+v|0,L=L+p|0,T=T+b|0,z=z+g|0,R=R+A|0,P=P+_|0,r[0]=U>>>0&255,r[1]=U>>>8&255,r[2]=U>>>16&255,r[3]=U>>>24&255,r[4]=d>>>0&255,r[5]=d>>>8&255,r[6]=d>>>16&255,r[7]=d>>>24&255,r[8]=E>>>0&255,r[9]=E>>>8&255,r[10]=E>>>16&255,r[11]=E>>>24&255,r[12]=x>>>0&255,r[13]=x>>>8&255,r[14]=x>>>16&255,r[15]=x>>>24&255,r[16]=M>>>0&255,r[17]=M>>>8&255,r[18]=M>>>16&255,r[19]=M>>>24&255,r[20]=m>>>0&255,r[21]=m>>>8&255,r[22]=m>>>16&255,r[23]=m>>>24&255,r[24]=B>>>0&255,r[25]=B>>>8&255,r[26]=B>>>16&255,r[27]=B>>>24&255,r[28]=S>>>0&255,r[29]=S>>>8&255,r[30]=S>>>16&255,r[31]=S>>>24&255,r[32]=k>>>0&255,r[33]=k>>>8&255,r[34]=k>>>16&255,r[35]=k>>>24&255,r[36]=K>>>0&255,r[37]=K>>>8&255,r[38]=K>>>16&255,r[39]=K>>>24&255,r[40]=Y>>>0&255,r[41]=Y>>>8&255,r[42]=Y>>>16&255,r[43]=Y>>>24&255,r[44]=L>>>0&255,r[45]=L>>>8&255,r[46]=L>>>16&255,r[47]=L>>>24&255,r[48]=T>>>0&255,r[49]=T>>>8&255,r[50]=T>>>16&255,r[51]=T>>>24&255,r[52]=z>>>0&255,r[53]=z>>>8&255,r[54]=z>>>16&255,r[55]=z>>>24&255,r[56]=R>>>0&255,r[57]=R>>>8&255,r[58]=R>>>16&255,r[59]=R>>>24&255,r[60]=P>>>0&255,r[61]=P>>>8&255,r[62]=P>>>16&255,r[63]=P>>>24&255}(r,t,n,e)}function _(r,t,n,e){!function(r,t,n,e){for(var o,i=255&e[0]|(255&e[1])<<8|(255&e[2])<<16|(255&e[3])<<24,h=255&n[0]|(255&n[1])<<8|(255&n[2])<<16|(255&n[3])<<24,a=255&n[4]|(255&n[5])<<8|(255&n[6])<<16|(255&n[7])<<24,f=255&n[8]|(255&n[9])<<8|(255&n[10])<<16|(255&n[11])<<24,s=255&n[12]|(255&n[13])<<8|(255&n[14])<<16|(255&n[15])<<24,u=255&e[4]|(255&e[5])<<8|(255&e[6])<<16|(255&e[7])<<24,c=255&t[0]|(255&t[1])<<8|(255&t[2])<<16|(255&t[3])<<24,y=255&t[4]|(255&t[5])<<8|(255&t[6])<<16|(255&t[7])<<24,l=255&t[8]|(255&t[9])<<8|(255&t[10])<<16|(255&t[11])<<24,w=255&t[12]|(255&t[13])<<8|(255&t[14])<<16|(255&t[15])<<24,v=255&e[8]|(255&e[9])<<8|(255&e[10])<<16|(255&e[11])<<24,p=255&n[16]|(255&n[17])<<8|(255&n[18])<<16|(255&n[19])<<24,b=255&n[20]|(255&n[21])<<8|(255&n[22])<<16|(255&n[23])<<24,g=255&n[24]|(255&n[25])<<8|(255&n[26])<<16|(255&n[27])<<24,A=255&n[28]|(255&n[29])<<8|(255&n[30])<<16|(255&n[31])<<24,_=255&e[12]|(255&e[13])<<8|(255&e[14])<<16|(255&e[15])<<24,U=0;U<20;U+=2)i^=(o=(b^=(o=(l^=(o=(s^=(o=i+b|0)<<7|o>>>25)+i|0)<<9|o>>>23)+s|0)<<13|o>>>19)+l|0)<<18|o>>>14,u^=(o=(h^=(o=(g^=(o=(w^=(o=u+h|0)<<7|o>>>25)+u|0)<<9|o>>>23)+w|0)<<13|o>>>19)+g|0)<<18|o>>>14,v^=(o=(c^=(o=(a^=(o=(A^=(o=v+c|0)<<7|o>>>25)+v|0)<<9|o>>>23)+A|0)<<13|o>>>19)+a|0)<<18|o>>>14,_^=(o=(p^=(o=(y^=(o=(f^=(o=_+p|0)<<7|o>>>25)+_|0)<<9|o>>>23)+f|0)<<13|o>>>19)+y|0)<<18|o>>>14,i^=(o=(f^=(o=(a^=(o=(h^=(o=i+f|0)<<7|o>>>25)+i|0)<<9|o>>>23)+h|0)<<13|o>>>19)+a|0)<<18|o>>>14,u^=(o=(s^=(o=(y^=(o=(c^=(o=u+s|0)<<7|o>>>25)+u|0)<<9|o>>>23)+c|0)<<13|o>>>19)+y|0)<<18|o>>>14,v^=(o=(w^=(o=(l^=(o=(p^=(o=v+w|0)<<7|o>>>25)+v|0)<<9|o>>>23)+p|0)<<13|o>>>19)+l|0)<<18|o>>>14,_^=(o=(A^=(o=(g^=(o=(b^=(o=_+A|0)<<7|o>>>25)+_|0)<<9|o>>>23)+b|0)<<13|o>>>19)+g|0)<<18|o>>>14;r[0]=i>>>0&255,r[1]=i>>>8&255,r[2]=i>>>16&255,r[3]=i>>>24&255,r[4]=u>>>0&255,r[5]=u>>>8&255,r[6]=u>>>16&255,r[7]=u>>>24&255,r[8]=v>>>0&255,r[9]=v>>>8&255,r[10]=v>>>16&255,r[11]=v>>>24&255,r[12]=_>>>0&255,r[13]=_>>>8&255,r[14]=_>>>16&255,r[15]=_>>>24&255,r[16]=c>>>0&255,r[17]=c>>>8&255,r[18]=c>>>16&255,r[19]=c>>>24&255,r[20]=y>>>0&255,r[21]=y>>>8&255,r[22]=y>>>16&255,r[23]=y>>>24&255,r[24]=l>>>0&255,r[25]=l>>>8&255,r[26]=l>>>16&255,r[27]=l>>>24&255,r[28]=w>>>0&255,r[29]=w>>>8&255,r[30]=w>>>16&255,r[31]=w>>>24&255}(r,t,n,e)}var U=new Uint8Array([101,120,112,97,110,100,32,51,50,45,98,121,116,101,32,107]);function d(r,t,n,e,o,i,h){var a,f,s=new Uint8Array(16),u=new Uint8Array(64);for(f=0;f<16;f++)s[f]=0;for(f=0;f<8;f++)s[f]=i[f];for(;64<=o;){for(A(u,s,h,U),f=0;f<64;f++)r[t+f]=n[e+f]^u[f];for(a=1,f=8;f<16;f++)a=a+(255&s[f])|0,s[f]=255&a,a>>>=8;o-=64,t+=64,e+=64}if(0<o)for(A(u,s,h,U),f=0;f<o;f++)r[t+f]=n[e+f]^u[f];return 0}function E(r,t,n,e,o){var i,h,a=new Uint8Array(16),f=new Uint8Array(64);for(h=0;h<16;h++)a[h]=0;for(h=0;h<8;h++)a[h]=e[h];for(;64<=n;){for(A(f,a,o,U),h=0;h<64;h++)r[t+h]=f[h];for(i=1,h=8;h<16;h++)i=i+(255&a[h])|0,a[h]=255&i,i>>>=8;n-=64,t+=64}if(0<n)for(A(f,a,o,U),h=0;h<n;h++)r[t+h]=f[h];return 0}function x(r,t,n,e,o){var i=new Uint8Array(32);_(i,e,o,U);for(var h=new Uint8Array(8),a=0;a<8;a++)h[a]=e[a+16];return E(r,t,n,h,i)}function M(r,t,n,e,o,i,h){var a=new Uint8Array(32);_(a,i,h,U);for(var f=new Uint8Array(8),s=0;s<8;s++)f[s]=i[s+16];return d(r,t,n,e,o,f,a)}var m=function(r){var t,n,e,o,i,h,a,f;this.buffer=new Uint8Array(16),this.r=new Uint16Array(10),this.h=new Uint16Array(10),this.pad=new Uint16Array(8),this.leftover=0,t=255&r[this.fin=0]|(255&r[1])<<8,this.r[0]=8191&t,n=255&r[2]|(255&r[3])<<8,this.r[1]=8191&(t>>>13|n<<3),e=255&r[4]|(255&r[5])<<8,this.r[2]=7939&(n>>>10|e<<6),o=255&r[6]|(255&r[7])<<8,this.r[3]=8191&(e>>>7|o<<9),i=255&r[8]|(255&r[9])<<8,this.r[4]=255&(o>>>4|i<<12),this.r[5]=i>>>1&8190,h=255&r[10]|(255&r[11])<<8,this.r[6]=8191&(i>>>14|h<<2),a=255&r[12]|(255&r[13])<<8,this.r[7]=8065&(h>>>11|a<<5),f=255&r[14]|(255&r[15])<<8,this.r[8]=8191&(a>>>8|f<<8),this.r[9]=f>>>5&127,this.pad[0]=255&r[16]|(255&r[17])<<8,this.pad[1]=255&r[18]|(255&r[19])<<8,this.pad[2]=255&r[20]|(255&r[21])<<8,this.pad[3]=255&r[22]|(255&r[23])<<8,this.pad[4]=255&r[24]|(255&r[25])<<8,this.pad[5]=255&r[26]|(255&r[27])<<8,this.pad[6]=255&r[28]|(255&r[29])<<8,this.pad[7]=255&r[30]|(255&r[31])<<8};function B(r,t,n,e,o,i){var h=new m(i);return h.update(n,e,o),h.finish(r,t),0}function S(r,t,n,e,o,i){var h=new Uint8Array(16);return B(h,0,n,e,o,i),b(r,t,h,0)}function k(r,t,n,e,o){var i;if(n<32)return-1;for(M(r,0,t,0,n,e,o),B(r,16,r,32,n-32,r),i=0;i<16;i++)r[i]=0;return 0}function K(r,t,n,e,o){var i,h=new Uint8Array(32);if(n<32)return-1;if(x(h,0,32,e,o),0!==S(t,16,t,32,n-32,h))return-1;for(M(r,0,t,0,n,e,o),i=0;i<32;i++)r[i]=0;return 0}function Y(r,t){var n;for(n=0;n<16;n++)r[n]=0|t[n]}function L(r){var t,n,e=1;for(t=0;t<16;t++)n=r[t]+e+65535,e=Math.floor(n/65536),r[t]=n-65536*e;r[0]+=e-1+37*(e-1)}function T(r,t,n){for(var e,o=~(n-1),i=0;i<16;i++)e=o&(r[i]^t[i]),r[i]^=e,t[i]^=e}function z(r,t){var n,e,o,i=v(),h=v();for(n=0;n<16;n++)h[n]=t[n];for(L(h),L(h),L(h),e=0;e<2;e++){for(i[0]=h[0]-65517,n=1;n<15;n++)i[n]=h[n]-65535-(i[n-1]>>16&1),i[n-1]&=65535;i[15]=h[15]-32767-(i[14]>>16&1),o=i[15]>>16&1,i[14]&=65535,T(h,i,1-o)}for(n=0;n<16;n++)r[2*n]=255&h[n],r[2*n+1]=h[n]>>8}function R(r,t){var n=new Uint8Array(32),e=new Uint8Array(32);return z(n,r),z(e,t),g(n,0,e,0)}function P(r){var t=new Uint8Array(32);return z(t,r),1&t[0]}function N(r,t){var n;for(n=0;n<16;n++)r[n]=t[2*n]+(t[2*n+1]<<8);r[15]&=32767}function O(r,t,n){for(var e=0;e<16;e++)r[e]=t[e]+n[e]}function C(r,t,n){for(var e=0;e<16;e++)r[e]=t[e]-n[e]}function F(r,t,n){var e,o,i=0,h=0,a=0,f=0,s=0,u=0,c=0,y=0,l=0,w=0,v=0,p=0,b=0,g=0,A=0,_=0,U=0,d=0,E=0,x=0,M=0,m=0,B=0,S=0,k=0,K=0,Y=0,L=0,T=0,z=0,R=0,P=n[0],N=n[1],O=n[2],C=n[3],F=n[4],I=n[5],Z=n[6],G=n[7],q=n[8],D=n[9],V=n[10],X=n[11],j=n[12],H=n[13],J=n[14],Q=n[15];i+=(e=t[0])*P,h+=e*N,a+=e*O,f+=e*C,s+=e*F,u+=e*I,c+=e*Z,y+=e*G,l+=e*q,w+=e*D,v+=e*V,p+=e*X,b+=e*j,g+=e*H,A+=e*J,_+=e*Q,h+=(e=t[1])*P,a+=e*N,f+=e*O,s+=e*C,u+=e*F,c+=e*I,y+=e*Z,l+=e*G,w+=e*q,v+=e*D,p+=e*V,b+=e*X,g+=e*j,A+=e*H,_+=e*J,U+=e*Q,a+=(e=t[2])*P,f+=e*N,s+=e*O,u+=e*C,c+=e*F,y+=e*I,l+=e*Z,w+=e*G,v+=e*q,p+=e*D,b+=e*V,g+=e*X,A+=e*j,_+=e*H,U+=e*J,d+=e*Q,f+=(e=t[3])*P,s+=e*N,u+=e*O,c+=e*C,y+=e*F,l+=e*I,w+=e*Z,v+=e*G,p+=e*q,b+=e*D,g+=e*V,A+=e*X,_+=e*j,U+=e*H,d+=e*J,E+=e*Q,s+=(e=t[4])*P,u+=e*N,c+=e*O,y+=e*C,l+=e*F,w+=e*I,v+=e*Z,p+=e*G,b+=e*q,g+=e*D,A+=e*V,_+=e*X,U+=e*j,d+=e*H,E+=e*J,x+=e*Q,u+=(e=t[5])*P,c+=e*N,y+=e*O,l+=e*C,w+=e*F,v+=e*I,p+=e*Z,b+=e*G,g+=e*q,A+=e*D,_+=e*V,U+=e*X,d+=e*j,E+=e*H,x+=e*J,M+=e*Q,c+=(e=t[6])*P,y+=e*N,l+=e*O,w+=e*C,v+=e*F,p+=e*I,b+=e*Z,g+=e*G,A+=e*q,_+=e*D,U+=e*V,d+=e*X,E+=e*j,x+=e*H,M+=e*J,m+=e*Q,y+=(e=t[7])*P,l+=e*N,w+=e*O,v+=e*C,p+=e*F,b+=e*I,g+=e*Z,A+=e*G,_+=e*q,U+=e*D,d+=e*V,E+=e*X,x+=e*j,M+=e*H,m+=e*J,B+=e*Q,l+=(e=t[8])*P,w+=e*N,v+=e*O,p+=e*C,b+=e*F,g+=e*I,A+=e*Z,_+=e*G,U+=e*q,d+=e*D,E+=e*V,x+=e*X,M+=e*j,m+=e*H,B+=e*J,S+=e*Q,w+=(e=t[9])*P,v+=e*N,p+=e*O,b+=e*C,g+=e*F,A+=e*I,_+=e*Z,U+=e*G,d+=e*q,E+=e*D,x+=e*V,M+=e*X,m+=e*j,B+=e*H,S+=e*J,k+=e*Q,v+=(e=t[10])*P,p+=e*N,b+=e*O,g+=e*C,A+=e*F,_+=e*I,U+=e*Z,d+=e*G,E+=e*q,x+=e*D,M+=e*V,m+=e*X,B+=e*j,S+=e*H,k+=e*J,K+=e*Q,p+=(e=t[11])*P,b+=e*N,g+=e*O,A+=e*C,_+=e*F,U+=e*I,d+=e*Z,E+=e*G,x+=e*q,M+=e*D,m+=e*V,B+=e*X,S+=e*j,k+=e*H,K+=e*J,Y+=e*Q,b+=(e=t[12])*P,g+=e*N,A+=e*O,_+=e*C,U+=e*F,d+=e*I,E+=e*Z,x+=e*G,M+=e*q,m+=e*D,B+=e*V,S+=e*X,k+=e*j,K+=e*H,Y+=e*J,L+=e*Q,g+=(e=t[13])*P,A+=e*N,_+=e*O,U+=e*C,d+=e*F,E+=e*I,x+=e*Z,M+=e*G,m+=e*q,B+=e*D,S+=e*V,k+=e*X,K+=e*j,Y+=e*H,L+=e*J,T+=e*Q,A+=(e=t[14])*P,_+=e*N,U+=e*O,d+=e*C,E+=e*F,x+=e*I,M+=e*Z,m+=e*G,B+=e*q,S+=e*D,k+=e*V,K+=e*X,Y+=e*j,L+=e*H,T+=e*J,z+=e*Q,_+=(e=t[15])*P,h+=38*(d+=e*O),a+=38*(E+=e*C),f+=38*(x+=e*F),s+=38*(M+=e*I),u+=38*(m+=e*Z),c+=38*(B+=e*G),y+=38*(S+=e*q),l+=38*(k+=e*D),w+=38*(K+=e*V),v+=38*(Y+=e*X),p+=38*(L+=e*j),b+=38*(T+=e*H),g+=38*(z+=e*J),A+=38*(R+=e*Q),i=(e=(i+=38*(U+=e*N))+(o=1)+65535)-65536*(o=Math.floor(e/65536)),h=(e=h+o+65535)-65536*(o=Math.floor(e/65536)),a=(e=a+o+65535)-65536*(o=Math.floor(e/65536)),f=(e=f+o+65535)-65536*(o=Math.floor(e/65536)),s=(e=s+o+65535)-65536*(o=Math.floor(e/65536)),u=(e=u+o+65535)-65536*(o=Math.floor(e/65536)),c=(e=c+o+65535)-65536*(o=Math.floor(e/65536)),y=(e=y+o+65535)-65536*(o=Math.floor(e/65536)),l=(e=l+o+65535)-65536*(o=Math.floor(e/65536)),w=(e=w+o+65535)-65536*(o=Math.floor(e/65536)),v=(e=v+o+65535)-65536*(o=Math.floor(e/65536)),p=(e=p+o+65535)-65536*(o=Math.floor(e/65536)),b=(e=b+o+65535)-65536*(o=Math.floor(e/65536)),g=(e=g+o+65535)-65536*(o=Math.floor(e/65536)),A=(e=A+o+65535)-65536*(o=Math.floor(e/65536)),_=(e=_+o+65535)-65536*(o=Math.floor(e/65536)),i=(e=(i+=o-1+37*(o-1))+(o=1)+65535)-65536*(o=Math.floor(e/65536)),h=(e=h+o+65535)-65536*(o=Math.floor(e/65536)),a=(e=a+o+65535)-65536*(o=Math.floor(e/65536)),f=(e=f+o+65535)-65536*(o=Math.floor(e/65536)),s=(e=s+o+65535)-65536*(o=Math.floor(e/65536)),u=(e=u+o+65535)-65536*(o=Math.floor(e/65536)),c=(e=c+o+65535)-65536*(o=Math.floor(e/65536)),y=(e=y+o+65535)-65536*(o=Math.floor(e/65536)),l=(e=l+o+65535)-65536*(o=Math.floor(e/65536)),w=(e=w+o+65535)-65536*(o=Math.floor(e/65536)),v=(e=v+o+65535)-65536*(o=Math.floor(e/65536)),p=(e=p+o+65535)-65536*(o=Math.floor(e/65536)),b=(e=b+o+65535)-65536*(o=Math.floor(e/65536)),g=(e=g+o+65535)-65536*(o=Math.floor(e/65536)),A=(e=A+o+65535)-65536*(o=Math.floor(e/65536)),_=(e=_+o+65535)-65536*(o=Math.floor(e/65536)),i+=o-1+37*(o-1),r[0]=i,r[1]=h,r[2]=a,r[3]=f,r[4]=s,r[5]=u,r[6]=c,r[7]=y,r[8]=l,r[9]=w,r[10]=v,r[11]=p,r[12]=b,r[13]=g,r[14]=A,r[15]=_}function I(r,t){F(r,t,t)}function Z(r,t){var n,e=v();for(n=0;n<16;n++)e[n]=t[n];for(n=253;0<=n;n--)I(e,e),2!==n&&4!==n&&F(e,e,t);for(n=0;n<16;n++)r[n]=e[n]}function G(r,t){var n,e=v();for(n=0;n<16;n++)e[n]=t[n];for(n=250;0<=n;n--)I(e,e),1!==n&&F(e,e,t);for(n=0;n<16;n++)r[n]=e[n]}function q(r,t,n){var e,o,i=new Uint8Array(32),h=new Float64Array(80),a=v(),f=v(),s=v(),u=v(),c=v(),y=v();for(o=0;o<31;o++)i[o]=t[o];for(i[31]=127&t[31]|64,i[0]&=248,N(h,n),o=0;o<16;o++)f[o]=h[o],u[o]=a[o]=s[o]=0;for(a[0]=u[0]=1,o=254;0<=o;--o)T(a,f,e=i[o>>>3]>>>(7&o)&1),T(s,u,e),O(c,a,s),C(a,a,s),O(s,f,u),C(f,f,u),I(u,c),I(y,a),F(a,s,a),F(s,f,c),O(c,a,s),C(a,a,s),I(f,a),C(s,u,y),F(a,s,p),O(a,a,u),F(s,s,a),F(a,u,y),F(u,f,h),I(f,c),T(a,f,e),T(s,u,e);for(o=0;o<16;o++)h[o+16]=a[o],h[o+32]=s[o],h[o+48]=f[o],h[o+64]=u[o];var l=h.subarray(32),w=h.subarray(16);return Z(l,l),F(w,w,l),z(r,w),0}function D(r,t){return q(r,t,n)}function V(r,t){return h(t,32),D(r,t)}function X(r,t,n){var e=new Uint8Array(32);return q(e,n,t),_(r,o,e,U)}m.prototype.blocks=function(r,t,n){for(var e,o,i,h,a,f,s,u,c,y,l,w,v,p,b,g,A,_,U,d=this.fin?0:2048,E=this.h[0],x=this.h[1],M=this.h[2],m=this.h[3],B=this.h[4],S=this.h[5],k=this.h[6],K=this.h[7],Y=this.h[8],L=this.h[9],T=this.r[0],z=this.r[1],R=this.r[2],P=this.r[3],N=this.r[4],O=this.r[5],C=this.r[6],F=this.r[7],I=this.r[8],Z=this.r[9];16<=n;)y=c=0,y+=(E+=8191&(e=255&r[t+0]|(255&r[t+1])<<8))*T,y+=(x+=8191&(e>>>13|(o=255&r[t+2]|(255&r[t+3])<<8)<<3))*(5*Z),y+=(M+=8191&(o>>>10|(i=255&r[t+4]|(255&r[t+5])<<8)<<6))*(5*I),y+=(m+=8191&(i>>>7|(h=255&r[t+6]|(255&r[t+7])<<8)<<9))*(5*F),c=(y+=(B+=8191&(h>>>4|(a=255&r[t+8]|(255&r[t+9])<<8)<<12))*(5*C))>>>13,y&=8191,y+=(S+=a>>>1&8191)*(5*O),y+=(k+=8191&(a>>>14|(f=255&r[t+10]|(255&r[t+11])<<8)<<2))*(5*N),y+=(K+=8191&(f>>>11|(s=255&r[t+12]|(255&r[t+13])<<8)<<5))*(5*P),y+=(Y+=8191&(s>>>8|(u=255&r[t+14]|(255&r[t+15])<<8)<<8))*(5*R),l=c+=(y+=(L+=u>>>5|d)*(5*z))>>>13,l+=E*z,l+=x*T,l+=M*(5*Z),l+=m*(5*I),c=(l+=B*(5*F))>>>13,l&=8191,l+=S*(5*C),l+=k*(5*O),l+=K*(5*N),l+=Y*(5*P),c+=(l+=L*(5*R))>>>13,l&=8191,w=c,w+=E*R,w+=x*z,w+=M*T,w+=m*(5*Z),c=(w+=B*(5*I))>>>13,w&=8191,w+=S*(5*F),w+=k*(5*C),w+=K*(5*O),w+=Y*(5*N),v=c+=(w+=L*(5*P))>>>13,v+=E*P,v+=x*R,v+=M*z,v+=m*T,c=(v+=B*(5*Z))>>>13,v&=8191,v+=S*(5*I),v+=k*(5*F),v+=K*(5*C),v+=Y*(5*O),p=c+=(v+=L*(5*N))>>>13,p+=E*N,p+=x*P,p+=M*R,p+=m*z,c=(p+=B*T)>>>13,p&=8191,p+=S*(5*Z),p+=k*(5*I),p+=K*(5*F),p+=Y*(5*C),b=c+=(p+=L*(5*O))>>>13,b+=E*O,b+=x*N,b+=M*P,b+=m*R,c=(b+=B*z)>>>13,b&=8191,b+=S*T,b+=k*(5*Z),b+=K*(5*I),b+=Y*(5*F),g=c+=(b+=L*(5*C))>>>13,g+=E*C,g+=x*O,g+=M*N,g+=m*P,c=(g+=B*R)>>>13,g&=8191,g+=S*z,g+=k*T,g+=K*(5*Z),g+=Y*(5*I),A=c+=(g+=L*(5*F))>>>13,A+=E*F,A+=x*C,A+=M*O,A+=m*N,c=(A+=B*P)>>>13,A&=8191,A+=S*R,A+=k*z,A+=K*T,A+=Y*(5*Z),_=c+=(A+=L*(5*I))>>>13,_+=E*I,_+=x*F,_+=M*C,_+=m*O,c=(_+=B*N)>>>13,_&=8191,_+=S*P,_+=k*R,_+=K*z,_+=Y*T,U=c+=(_+=L*(5*Z))>>>13,U+=E*Z,U+=x*I,U+=M*F,U+=m*C,c=(U+=B*O)>>>13,U&=8191,U+=S*N,U+=k*P,U+=K*R,U+=Y*z,E=y=8191&(c=(c=((c+=(U+=L*T)>>>13)<<2)+c|0)+(y&=8191)|0),x=l+=c>>>=13,M=w&=8191,m=v&=8191,B=p&=8191,S=b&=8191,k=g&=8191,K=A&=8191,Y=_&=8191,L=U&=8191,t+=16,n-=16;this.h[0]=E,this.h[1]=x,this.h[2]=M,this.h[3]=m,this.h[4]=B,this.h[5]=S,this.h[6]=k,this.h[7]=K,this.h[8]=Y,this.h[9]=L},m.prototype.finish=function(r,t){var n,e,o,i,h=new Uint16Array(10);if(this.leftover){for(i=this.leftover,this.buffer[i++]=1;i<16;i++)this.buffer[i]=0;this.fin=1,this.blocks(this.buffer,0,16)}for(n=this.h[1]>>>13,this.h[1]&=8191,i=2;i<10;i++)this.h[i]+=n,n=this.h[i]>>>13,this.h[i]&=8191;for(this.h[0]+=5*n,n=this.h[0]>>>13,this.h[0]&=8191,this.h[1]+=n,n=this.h[1]>>>13,this.h[1]&=8191,this.h[2]+=n,h[0]=this.h[0]+5,n=h[0]>>>13,h[0]&=8191,i=1;i<10;i++)h[i]=this.h[i]+n,n=h[i]>>>13,h[i]&=8191;for(h[9]-=8192,e=(1^n)-1,i=0;i<10;i++)h[i]&=e;for(e=~e,i=0;i<10;i++)this.h[i]=this.h[i]&e|h[i];for(this.h[0]=65535&(this.h[0]|this.h[1]<<13),this.h[1]=65535&(this.h[1]>>>3|this.h[2]<<10),this.h[2]=65535&(this.h[2]>>>6|this.h[3]<<7),this.h[3]=65535&(this.h[3]>>>9|this.h[4]<<4),this.h[4]=65535&(this.h[4]>>>12|this.h[5]<<1|this.h[6]<<14),this.h[5]=65535&(this.h[6]>>>2|this.h[7]<<11),this.h[6]=65535&(this.h[7]>>>5|this.h[8]<<8),this.h[7]=65535&(this.h[8]>>>8|this.h[9]<<5),o=this.h[0]+this.pad[0],this.h[0]=65535&o,i=1;i<8;i++)o=(this.h[i]+this.pad[i]|0)+(o>>>16)|0,this.h[i]=65535&o;r[t+0]=this.h[0]>>>0&255,r[t+1]=this.h[0]>>>8&255,r[t+2]=this.h[1]>>>0&255,r[t+3]=this.h[1]>>>8&255,r[t+4]=this.h[2]>>>0&255,r[t+5]=this.h[2]>>>8&255,r[t+6]=this.h[3]>>>0&255,r[t+7]=this.h[3]>>>8&255,r[t+8]=this.h[4]>>>0&255,r[t+9]=this.h[4]>>>8&255,r[t+10]=this.h[5]>>>0&255,r[t+11]=this.h[5]>>>8&255,r[t+12]=this.h[6]>>>0&255,r[t+13]=this.h[6]>>>8&255,r[t+14]=this.h[7]>>>0&255,r[t+15]=this.h[7]>>>8&255},m.prototype.update=function(r,t,n){var e,o;if(this.leftover){for(n<(o=16-this.leftover)&&(o=n),e=0;e<o;e++)this.buffer[this.leftover+e]=r[t+e];if(n-=o,t+=o,this.leftover+=o,this.leftover<16)return;this.blocks(this.buffer,0,16),this.leftover=0}if(16<=n&&(o=n-n%16,this.blocks(r,t,o),t+=o,n-=o),n){for(e=0;e<n;e++)this.buffer[this.leftover+e]=r[t+e];this.leftover+=n}};var j=k,H=K;var J=[1116352408,3609767458,1899447441,602891725,3049323471,3964484399,3921009573,2173295548,961987163,4081628472,1508970993,3053834265,2453635748,2937671579,2870763221,3664609560,3624381080,2734883394,310598401,1164996542,607225278,1323610764,1426881987,3590304994,1925078388,4068182383,2162078206,991336113,2614888103,633803317,3248222580,3479774868,3835390401,2666613458,4022224774,944711139,264347078,2341262773,604807628,2007800933,770255983,1495990901,1249150122,1856431235,1555081692,3175218132,1996064986,2198950837,2554220882,3999719339,2821834349,766784016,2952996808,2566594879,3210313671,3203337956,3336571891,1034457026,3584528711,2466948901,113926993,3758326383,338241895,168717936,666307205,1188179964,773529912,1546045734,1294757372,1522805485,1396182291,2643833823,1695183700,2343527390,1986661051,1014477480,2177026350,1206759142,2456956037,344077627,2730485921,1290863460,2820302411,3158454273,3259730800,3505952657,3345764771,106217008,3516065817,3606008344,3600352804,1432725776,4094571909,1467031594,275423344,851169720,430227734,3100823752,506948616,1363258195,659060556,3750685593,883997877,3785050280,958139571,3318307427,1322822218,3812723403,1537002063,2003034995,1747873779,3602036899,1955562222,1575990012,2024104815,1125592928,2227730452,2716904306,2361852424,442776044,2428436474,593698344,2756734187,3733110249,3204031479,2999351573,3329325298,3815920427,3391569614,3928383900,3515267271,566280711,3940187606,3454069534,4118630271,4000239992,116418474,1914138554,174292421,2731055270,289380356,3203993006,460393269,320620315,685471733,587496836,852142971,1086792851,1017036298,365543100,1126000580,2618297676,1288033470,3409855158,1501505948,4234509866,1607167915,987167468,1816402316,1246189591];function Q(r,t,n,e){for(var o,i,h,a,f,s,u,c,y,l,w,v,p,b,g,A,_,U,d,E,x,M,m,B,S=new Int32Array(16),k=new Int32Array(16),K=r[0],Y=r[1],L=r[2],T=r[3],z=r[4],R=r[5],P=r[6],N=r[7],O=t[0],C=t[1],F=t[2],I=t[3],Z=t[4],G=t[5],q=t[6],D=t[7],V=0;128<=e;){for(_=0;_<16;_++)U=8*_+V,S[_]=n[U+0]<<24|n[U+1]<<16|n[U+2]<<8|n[U+3],k[_]=n[U+4]<<24|n[U+5]<<16|n[U+6]<<8|n[U+7];for(_=0;_<80;_++)if(o=Y,i=L,h=T,c=C,y=F,l=I,x=65535&(E=D),M=E>>>16,m=65535&(d=N),B=d>>>16,x+=65535&(E=((w=Z)>>>14|(a=z)<<18)^(Z>>>18|z<<14)^(z>>>9|Z<<23)),M+=E>>>16,m+=65535&(d=(z>>>14|Z<<18)^(z>>>18|Z<<14)^(Z>>>9|z<<23)),B+=d>>>16,x+=65535&(E=Z&(v=G)^~Z&(p=q)),M+=E>>>16,m+=65535&(d=z&(f=R)^~z&(s=P)),B+=d>>>16,d=J[2*_],x+=65535&(E=J[2*_+1]),M+=E>>>16,m+=65535&d,B+=d>>>16,d=S[_%16],M+=(E=k[_%16])>>>16,m+=65535&d,B+=d>>>16,m+=(M+=(x+=65535&E)>>>16)>>>16,x=65535&(E=A=65535&x|M<<16),M=E>>>16,m=65535&(d=g=65535&m|(B+=m>>>16)<<16),B=d>>>16,x+=65535&(E=(O>>>28|K<<4)^(K>>>2|O<<30)^(K>>>7|O<<25)),M+=E>>>16,m+=65535&(d=(K>>>28|O<<4)^(O>>>2|K<<30)^(O>>>7|K<<25)),B+=d>>>16,M+=(E=O&C^O&F^C&F)>>>16,m+=65535&(d=K&Y^K&L^Y&L),B+=d>>>16,u=65535&(m+=(M+=(x+=65535&E)>>>16)>>>16)|(B+=m>>>16)<<16,b=65535&x|M<<16,x=65535&(E=l),M=E>>>16,m=65535&(d=h),B=d>>>16,M+=(E=A)>>>16,m+=65535&(d=g),B+=d>>>16,Y=K,L=o,T=i,z=h=65535&(m+=(M+=(x+=65535&E)>>>16)>>>16)|(B+=m>>>16)<<16,R=a,P=f,N=s,K=u,C=O,F=c,I=y,Z=l=65535&x|M<<16,G=w,q=v,D=p,O=b,_%16==15)for(U=0;U<16;U++)d=S[U],x=65535&(E=k[U]),M=E>>>16,m=65535&d,B=d>>>16,d=S[(U+9)%16],x+=65535&(E=k[(U+9)%16]),M+=E>>>16,m+=65535&d,B+=d>>>16,g=S[(U+1)%16],x+=65535&(E=((A=k[(U+1)%16])>>>1|g<<31)^(A>>>8|g<<24)^(A>>>7|g<<25)),M+=E>>>16,m+=65535&(d=(g>>>1|A<<31)^(g>>>8|A<<24)^g>>>7),B+=d>>>16,g=S[(U+14)%16],M+=(E=((A=k[(U+14)%16])>>>19|g<<13)^(g>>>29|A<<3)^(A>>>6|g<<26))>>>16,m+=65535&(d=(g>>>19|A<<13)^(A>>>29|g<<3)^g>>>6),B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,S[U]=65535&m|B<<16,k[U]=65535&x|M<<16;x=65535&(E=O),M=E>>>16,m=65535&(d=K),B=d>>>16,d=r[0],M+=(E=t[0])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[0]=K=65535&m|B<<16,t[0]=O=65535&x|M<<16,x=65535&(E=C),M=E>>>16,m=65535&(d=Y),B=d>>>16,d=r[1],M+=(E=t[1])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[1]=Y=65535&m|B<<16,t[1]=C=65535&x|M<<16,x=65535&(E=F),M=E>>>16,m=65535&(d=L),B=d>>>16,d=r[2],M+=(E=t[2])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[2]=L=65535&m|B<<16,t[2]=F=65535&x|M<<16,x=65535&(E=I),M=E>>>16,m=65535&(d=T),B=d>>>16,d=r[3],M+=(E=t[3])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[3]=T=65535&m|B<<16,t[3]=I=65535&x|M<<16,x=65535&(E=Z),M=E>>>16,m=65535&(d=z),B=d>>>16,d=r[4],M+=(E=t[4])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[4]=z=65535&m|B<<16,t[4]=Z=65535&x|M<<16,x=65535&(E=G),M=E>>>16,m=65535&(d=R),B=d>>>16,d=r[5],M+=(E=t[5])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[5]=R=65535&m|B<<16,t[5]=G=65535&x|M<<16,x=65535&(E=q),M=E>>>16,m=65535&(d=P),B=d>>>16,d=r[6],M+=(E=t[6])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[6]=P=65535&m|B<<16,t[6]=q=65535&x|M<<16,x=65535&(E=D),M=E>>>16,m=65535&(d=N),B=d>>>16,d=r[7],M+=(E=t[7])>>>16,m+=65535&d,B+=d>>>16,B+=(m+=(M+=(x+=65535&E)>>>16)>>>16)>>>16,r[7]=N=65535&m|B<<16,t[7]=D=65535&x|M<<16,V+=128,e-=128}return e}function W(r,t,n){var e,o=new Int32Array(8),i=new Int32Array(8),h=new Uint8Array(256),a=n;for(o[0]=1779033703,o[1]=3144134277,o[2]=1013904242,o[3]=2773480762,o[4]=1359893119,o[5]=2600822924,o[6]=528734635,o[7]=1541459225,i[0]=4089235720,i[1]=2227873595,i[2]=4271175723,i[3]=1595750129,i[4]=2917565137,i[5]=725511199,i[6]=4215389547,i[7]=327033209,Q(o,i,t,n),n%=128,e=0;e<n;e++)h[e]=t[a-n+e];for(h[n]=128,h[(n=256-128*(n<112?1:0))-9]=0,f(h,n-8,a/536870912|0,a<<3),Q(o,i,h,n),e=0;e<8;e++)f(r,8*e,o[e],i[e]);return 0}function $(r,t){var n=v(),e=v(),o=v(),i=v(),h=v(),a=v(),f=v(),s=v(),u=v();C(n,r[1],r[0]),C(u,t[1],t[0]),F(n,n,u),O(e,r[0],r[1]),O(u,t[0],t[1]),F(e,e,u),F(o,r[3],t[3]),F(o,o,y),F(i,r[2],t[2]),O(i,i,i),C(h,e,n),C(a,i,o),O(f,i,o),O(s,e,n),F(r[0],h,a),F(r[1],s,f),F(r[2],f,a),F(r[3],h,s)}function rr(r,t,n){var e;for(e=0;e<4;e++)T(r[e],t[e],n)}function tr(r,t){var n=v(),e=v(),o=v();Z(o,t[2]),F(n,t[0],o),F(e,t[1],o),z(r,e),r[31]^=P(n)<<7}function nr(r,t,n){var e,o;for(Y(r[0],s),Y(r[1],u),Y(r[2],u),Y(r[3],s),o=255;0<=o;--o)rr(r,t,e=n[o/8|0]>>(7&o)&1),$(t,r),$(r,r),rr(r,t,e)}function er(r,t){var n=[v(),v(),v(),v()];Y(n[0],e),Y(n[1],a),Y(n[2],u),F(n[3],e,a),nr(r,n,t)}function or(r,t,n){var e,o=new Uint8Array(64),i=[v(),v(),v(),v()];for(n||h(t,32),W(o,t,32),o[0]&=248,o[31]&=127,o[31]|=64,er(i,o),tr(r,i),e=0;e<32;e++)t[e+32]=r[e];return 0}var ir=new Float64Array([237,211,245,92,26,99,18,88,214,156,247,162,222,249,222,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,16]);function hr(r,t){var n,e,o,i;for(e=63;32<=e;--e){for(n=0,o=e-32,i=e-12;o<i;++o)t[o]+=n-16*t[e]*ir[o-(e-32)],n=Math.floor((t[o]+128)/256),t[o]-=256*n;t[o]+=n,t[e]=0}for(o=n=0;o<32;o++)t[o]+=n-(t[31]>>4)*ir[o],n=t[o]>>8,t[o]&=255;for(o=0;o<32;o++)t[o]-=n*ir[o];for(e=0;e<32;e++)t[e+1]+=t[e]>>8,r[e]=255&t[e]}function ar(r){var t,n=new Float64Array(64);for(t=0;t<64;t++)n[t]=r[t];for(t=0;t<64;t++)r[t]=0;hr(r,n)}function fr(r,t,n,e){var o,i,h=new Uint8Array(64),a=new Uint8Array(64),f=new Uint8Array(64),s=new Float64Array(64),u=[v(),v(),v(),v()];W(h,e,32),h[0]&=248,h[31]&=127,h[31]|=64;var c=n+64;for(o=0;o<n;o++)r[64+o]=t[o];for(o=0;o<32;o++)r[32+o]=h[32+o];for(W(f,r.subarray(32),n+32),ar(f),er(u,f),tr(r,u),o=32;o<64;o++)r[o]=e[o];for(W(a,r,n+64),ar(a),o=0;o<64;o++)s[o]=0;for(o=0;o<32;o++)s[o]=f[o];for(o=0;o<32;o++)for(i=0;i<32;i++)s[o+i]+=a[o]*h[i];return hr(r.subarray(32),s),c}function sr(r,t,n,e){var o,i=new Uint8Array(32),h=new Uint8Array(64),a=[v(),v(),v(),v()],f=[v(),v(),v(),v()];if(n<64)return-1;if(function(r,t){var n=v(),e=v(),o=v(),i=v(),h=v(),a=v(),f=v();if(Y(r[2],u),N(r[1],t),I(o,r[1]),F(i,o,c),C(o,o,r[2]),O(i,r[2],i),I(h,i),I(a,h),F(f,a,h),F(n,f,o),F(n,n,i),G(n,n),F(n,n,o),F(n,n,i),F(n,n,i),F(r[0],n,i),I(e,r[0]),F(e,e,i),R(e,o)&&F(r[0],r[0],l),I(e,r[0]),F(e,e,i),R(e,o))return 1;P(r[0])===t[31]>>7&&C(r[0],s,r[0]),F(r[3],r[0],r[1])}(f,e))return-1;for(o=0;o<n;o++)r[o]=t[o];for(o=0;o<32;o++)r[o+32]=e[o];if(W(h,r,n),ar(h),nr(a,f,h),er(f,t.subarray(32)),$(a,f),tr(i,a),n-=64,g(t,0,i,0)){for(o=0;o<n;o++)r[o]=0;return-1}for(o=0;o<n;o++)r[o]=t[o+64];return n}function ur(r,t){if(32!==r.length)throw new Error("bad key size");if(24!==t.length)throw new Error("bad nonce size")}function cr(){for(var r=0;r<arguments.length;r++)if(!(arguments[r]instanceof Uint8Array))throw new TypeError("unexpected type, use Uint8Array")}function yr(r){for(var t=0;t<r.length;t++)r[t]=0}i.lowlevel={crypto_core_hsalsa20:_,crypto_stream_xor:M,crypto_stream:x,crypto_stream_salsa20_xor:d,crypto_stream_salsa20:E,crypto_onetimeauth:B,crypto_onetimeauth_verify:S,crypto_verify_16:b,crypto_verify_32:g,crypto_secretbox:k,crypto_secretbox_open:K,crypto_scalarmult:q,crypto_scalarmult_base:D,crypto_box_beforenm:X,crypto_box_afternm:j,crypto_box:function(r,t,n,e,o,i){var h=new Uint8Array(32);return X(h,o,i),j(r,t,n,e,h)},crypto_box_open:function(r,t,n,e,o,i){var h=new Uint8Array(32);return X(h,o,i),H(r,t,n,e,h)},crypto_box_keypair:V,crypto_hash:W,crypto_sign:fr,crypto_sign_keypair:or,crypto_sign_open:sr,crypto_secretbox_KEYBYTES:32,crypto_secretbox_NONCEBYTES:24,crypto_secretbox_ZEROBYTES:32,crypto_secretbox_BOXZEROBYTES:16,crypto_scalarmult_BYTES:32,crypto_scalarmult_SCALARBYTES:32,crypto_box_PUBLICKEYBYTES:32,crypto_box_SECRETKEYBYTES:32,crypto_box_BEFORENMBYTES:32,crypto_box_NONCEBYTES:24,crypto_box_ZEROBYTES:32,crypto_box_BOXZEROBYTES:16,crypto_sign_BYTES:64,crypto_sign_PUBLICKEYBYTES:32,crypto_sign_SECRETKEYBYTES:64,crypto_sign_SEEDBYTES:32,crypto_hash_BYTES:64,gf:v,D:c,L:ir,pack25519:z,unpack25519:N,M:F,A:O,S:I,Z:C,pow2523:G,add:$,set25519:Y,modL:hr,scalarmult:nr,scalarbase:er},i.randomBytes=function(r){var t=new Uint8Array(r);return h(t,r),t},i.secretbox=function(r,t,n){cr(r,t,n),ur(n,t);for(var e=new Uint8Array(32+r.length),o=new Uint8Array(e.length),i=0;i<r.length;i++)e[i+32]=r[i];return k(o,e,e.length,t,n),o.subarray(16)},i.secretbox.open=function(r,t,n){cr(r,t,n),ur(n,t);for(var e=new Uint8Array(16+r.length),o=new Uint8Array(e.length),i=0;i<r.length;i++)e[i+16]=r[i];return e.length<32||0!==K(o,e,e.length,t,n)?null:o.subarray(32)},i.secretbox.keyLength=32,i.secretbox.nonceLength=24,i.secretbox.overheadLength=16,i.scalarMult=function(r,t){if(cr(r,t),32!==r.length)throw new Error("bad n size");if(32!==t.length)throw new Error("bad p size");var n=new Uint8Array(32);return q(n,r,t),n},i.scalarMult.base=function(r){if(cr(r),32!==r.length)throw new Error("bad n size");var t=new Uint8Array(32);return D(t,r),t},i.scalarMult.scalarLength=32,i.scalarMult.groupElementLength=32,i.box=function(r,t,n,e){var o=i.box.before(n,e);return i.secretbox(r,t,o)},i.box.before=function(r,t){cr(r,t),function(r,t){if(32!==r.length)throw new Error("bad public key size");if(32!==t.length)throw new Error("bad secret key size")}(r,t);var n=new Uint8Array(32);return X(n,r,t),n},i.box.after=i.secretbox,i.box.open=function(r,t,n,e){var o=i.box.before(n,e);return i.secretbox.open(r,t,o)},i.box.open.after=i.secretbox.open,i.box.keyPair=function(){var r=new Uint8Array(32),t=new Uint8Array(32);return V(r,t),{publicKey:r,secretKey:t}},i.box.keyPair.fromSecretKey=function(r){if(cr(r),32!==r.length)throw new Error("bad secret key size");var t=new Uint8Array(32);return D(t,r),{publicKey:t,secretKey:new Uint8Array(r)}},i.box.publicKeyLength=32,i.box.secretKeyLength=32,i.box.sharedKeyLength=32,i.box.nonceLength=24,i.box.overheadLength=i.secretbox.overheadLength,i.sign=function(r,t){if(cr(r,t),64!==t.length)throw new Error("bad secret key size");var n=new Uint8Array(64+r.length);return fr(n,r,r.length,t),n},i.sign.open=function(r,t){if(cr(r,t),32!==t.length)throw new Error("bad public key size");var n=new Uint8Array(r.length),e=sr(n,r,r.length,t);if(e<0)return null;for(var o=new Uint8Array(e),i=0;i<o.length;i++)o[i]=n[i];return o},i.sign.detached=function(r,t){for(var n=i.sign(r,t),e=new Uint8Array(64),o=0;o<e.length;o++)e[o]=n[o];return e},i.sign.detached.verify=function(r,t,n){if(cr(r,t,n),64!==t.length)throw new Error("bad signature size");if(32!==n.length)throw new Error("bad public key size");var e,o=new Uint8Array(64+r.length),i=new Uint8Array(64+r.length);for(e=0;e<64;e++)o[e]=t[e];for(e=0;e<r.length;e++)o[e+64]=r[e];return 0<=sr(i,o,o.length,n)},i.sign.keyPair=function(){var r=new Uint8Array(32),t=new Uint8Array(64);return or(r,t),{publicKey:r,secretKey:t}},i.sign.keyPair.fromSecretKey=function(r){if(cr(r),64!==r.length)throw new Error("bad secret key size");for(var t=new Uint8Array(32),n=0;n<t.length;n++)t[n]=r[32+n];return{publicKey:t,secretKey:new Uint8Array(r)}},i.sign.keyPair.fromSeed=function(r){if(cr(r),32!==r.length)throw new Error("bad seed size");for(var t=new Uint8Array(32),n=new Uint8Array(64),e=0;e<32;e++)n[e]=r[e];return or(t,n,!0),{publicKey:t,secretKey:n}},i.sign.publicKeyLength=32,i.sign.secretKeyLength=64,i.sign.seedLength=32,i.sign.signatureLength=64,i.hash=function(r){cr(r);var t=new Uint8Array(64);return W(t,r,r.length),t},i.hash.hashLength=64,i.verify=function(r,t){return cr(r,t),0!==r.length&&0!==t.length&&(r.length===t.length&&0===w(r,0,t,0,r.length))},i.setPRNG=function(r){h=r},function(){var o="undefined"!=typeof self?self.crypto||self.msCrypto:null;if(o&&o.getRandomValues){i.setPRNG(function(r,t){var n,e=new Uint8Array(t);for(n=0;n<t;n+=65536)o.getRandomValues(e.subarray(n,n+Math.min(t-n,65536)));for(n=0;n<t;n++)r[n]=e[n];yr(e)})}else"undefined"!=typeof require&&(o=require("crypto"))&&o.randomBytes&&i.setPRNG(function(r,t){var n,e=o.randomBytes(t);for(n=0;n<t;n++)r[n]=e[n];yr(e)})}()}("undefined"!=typeof module&&module.exports?module.exports:self.nacl=self.nacl||{});
    return module.exports && module.exports.sign ? module.exports : {};
})();

function utf8ToBytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(String(str));
    const s = unescape(encodeURIComponent(String(str)));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
}
function b64urlToBytes(str) {
    const raw = String(str || "");
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((raw.length + 3) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}
function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(bytes);
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += "%" + ("00" + bytes[i].toString(16)).slice(-2);
    try { return decodeURIComponent(s); } catch (e) { return ""; }
}
function fmtLicenseExpiry(payload) {
    if (!payload || !payload.e) return "永久有效";
    return `有效期至 ${fmtDateKey(new Date(payload.e * 1000))}`;
}
function verifyLicenseCode(raw) {
    const bad = (error) => ({ ok: false, payload: null, error });
    const code = String(raw == null ? "" : raw).replace(/\s+/g, "");
    if (!code) return bad("请输入激活码");
    const parts = code.split(".");
    if (parts.length !== 3 || parts[0] !== PRO_CODE_PREFIX) return bad("激活码格式不对，应为 SWC1.xxxx.xxxx");
    const signed = parts[0] + "." + parts[1];
    let sig, payloadBytes, pub;
    try {
        sig = b64urlToBytes(parts[2]);
        payloadBytes = b64urlToBytes(parts[1]);
        pub = b64urlToBytes(PRO_PUBKEY_B64);
    } catch (e) {
        return bad("激活码编码无效");
    }
    if (sig.length !== 64 || pub.length !== 32) return bad("激活码签名无效");
    let ok = false;
    try {
        ok = !!(SWC_NACL && SWC_NACL.sign && SWC_NACL.sign.detached && SWC_NACL.sign.detached.verify(
            new Uint8Array(utf8ToBytes(signed)),
            new Uint8Array(sig),
            new Uint8Array(pub)
        ));
    } catch (e) { ok = false; }
    if (!ok) return bad("激活码无效或已损坏");
    let payload;
    try { payload = JSON.parse(bytesToUtf8(payloadBytes)); } catch (e) { return bad("激活码内容无法解析"); }
    if (!payload || payload.v !== 1 || payload.p !== "pro") return bad("不是有效的 Pro 激活码");
    const e = Number(payload.e || 0);
    if (!Number.isFinite(e) || e < 0) return bad("激活码有效期无效");
    if (e && Date.now() > e * 1000) return bad(`激活码已于 ${fmtDateKey(new Date(e * 1000))} 到期`);
    return {
        ok: true,
        payload: { n: String(payload.n || "用户"), e, i: Number(payload.i || 0), t: String(payload.t || "") },
        error: ""
    };
}

SwcHomepage.__test = {
    normalizeConfig,
    normalizeQuick,
    normalizeNotes,
    normalizeUsage,
    normalizeTodos,
    normalizeBookmarks,
    normalizeSubs,
    normalizeSeen,
    normalizeFocus,
    parseProjectNodes,
    fmtUsage,
    clampInt,
    fmtDateKey,
    sqlDay,
    daysLeft,
    verifyLicenseCode,
    fmtLicenseExpiry
};

module.exports = SwcHomepage;