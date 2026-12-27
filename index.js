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
const CONFIG_FILE = "config.json";
const QUICK_FILE = "quick.json";
const NOTES_FILE = "notes.json";
const USAGE_FILE = "usage.json";
const TODOS_FILE = "todos.json";
const SEEN_FILE = "seen.json";
const FOCUS_FILE = "focus.json";
const PLUGIN_TITLE = "个人主页";
const VERSION = "1.1.87"; // 与 plugin.json 的 version 保持一致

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
    { key: "calendar", label: "日历", desc: "右栏月历：有文档的日期带圆点，点开可看当天文档或新建日记" },
    { key: "usage", label: "今日统计", desc: "笔记总数、今日写作字数与今日使用时长" },
    { key: "project", label: "项目节点", desc: "联动项目管家：逾期与 7 日内到期的节点，可直接勾选完成；需启用或下载项目管家插件" },
    { key: "heatmap", label: "写作热力图", desc: "右栏近 12 周每日写作字数，点格子看当天文档或新建日记" },
    { key: "focus", label: "专注计时", desc: "右栏正计时或 25 分钟番茄钟，自动累计今日专注时长" },
    { key: "gallery", label: "光影图库", desc: "联动光影图库：最近照片墙，点开看大图或进入图库；需启用或下载光影图库插件" }
];

/* Pro 收费功能：这两个联动卡片需要激活码才能开启和显示 */
const PRO_CARD_KEYS = ["project", "gallery"];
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
const FIXED_SKIN_KEYS = ["indigo", "teal", "ocean", "amber", "rose", "slate"];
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
    const { page, card, tx: tx0 } = systemBaseColors();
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
const CARD_KEYS = ["quick", "recent", "notes", "todos", "spaces", "gallery"];
const RAIL_KEYS = ["calendar", "usage", "heatmap", "project", "focus"];

function normalizeOrder(list, keys) {
    const src = Array.isArray(list) ? list : [];
    const out = [];
    src.forEach((k) => { if (keys.includes(k) && !out.includes(k)) out.push(k); });
    keys.forEach((k) => { if (!out.includes(k)) out.push(k); });
    return out;
}

const LAYOUTS = [
    { key: "cozy", label: "舒适" },
    { key: "compact", label: "紧凑" },
    { key: "minimal", label: "极简" }
];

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

/* 思源当前是不是深色主题：先看属性，再看主题背景色亮度 */
function siyuanIsDark() {
    try {
        const root = document.documentElement;
        const attr = (root.getAttribute("data-theme-mode") || "").toLowerCase();
        if (attr === "dark") return true;
        if (attr === "light") return false;
        const parseLum = (val) => {
            const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(String(val || ""));
            if (!m) return null;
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
const ICONS = `<symbol id="swhHome" viewBox="0 0 24 24"><path d="${HOUSE_PATH}" fill="currentColor"/></symbol>`;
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
    gallery: `<svg viewBox="0 0 24 24"><rect x="3.2" y="4.5" width="17.6" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.6" cy="9.6" r="1.7" fill="currentColor"/><path d="M4 17l4.6-4.2 3.6 3.1 3.2-3 4.6 4.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    layout: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.3" y="3.5" width="7.2" height="4.4" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.3" y="10.1" width="7.2" height="10.4" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
    heartFill: `<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.4-7.5-9.4A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.8C19.5 15.6 12 20 12 20z" fill="currentColor"/></svg>`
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
        railOrder: RAIL_KEYS.slice(),
        wideCards: [],
        quickGroupActive: "",
        galleryStyle: "collage",
        galleryAlbum: "",
        recentCount: 8,
        noteCount: 5,
        weekStart: 1,
        diaryNotebook: "",
        diaryPath: "/日记/{yyyy}/{yyyy-MM-dd}",
        noteMode: "local",
        noteDoc: { id: "", title: "" },
        openOnLaunch: false,
        openHomeOnCloseAll: true,
        proKey: "",
        usageSince: "",
        pet: "cat",
        layout: "cozy",
        ambience: "theme"
    };
}

function normalizeConfig(raw) {
    const cfg = Object.assign(defaultConfig(), raw && typeof raw === "object" ? raw : {});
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
    cfg.railOrder = normalizeOrder(cfg.railOrder, RAIL_KEYS);
    const wide = Array.isArray(cfg.wideCards) ? cfg.wideCards : [];
    cfg.wideCards = wide.filter((k, i) => CARD_KEYS.includes(k) && wide.indexOf(k) === i);
    cfg.quickGroupActive = String(cfg.quickGroupActive || "");
    if (!GALLERY_STYLE_KEYS.includes(cfg.galleryStyle)) cfg.galleryStyle = "collage";
    cfg.galleryAlbum = String(cfg.galleryAlbum == null ? "" : cfg.galleryAlbum).slice(0, 120);
    cfg.recentCount = clampInt(cfg.recentCount, 3, 30, 8);
    cfg.noteCount = clampInt(cfg.noteCount, 3, 30, 5);
    cfg.weekStart = Number(cfg.weekStart) === 0 ? 0 : 1;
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
    if (!LAYOUTS.some((l) => l.key === cfg.layout)) cfg.layout = "cozy";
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
        ts: Number(n.ts) || Date.now()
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
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || "")) ? String(t.date) : fmtDateKey(new Date()),
        ts: Number(t.ts) || Date.now()
    }));
    return { items };
}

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
        let rawCfg = null;
        try { rawCfg = await this.loadData(CONFIG_FILE); } catch (e) { rawCfg = null; }
        this._firstRun = !rawCfg || typeof rawCfg !== "object";
        this.config = normalizeConfig(rawCfg);
        this._pro = null;
        this.isPro();
        try { this.quick = normalizeQuick(await this.loadData(QUICK_FILE)); } catch (e) { this.quick = normalizeQuick(null); }
        try { this.notes = normalizeNotes(await this.loadData(NOTES_FILE)); } catch (e) { this.notes = normalizeNotes(null); }
        try { this.usage = normalizeUsage(await this.loadData(USAGE_FILE)); } catch (e) { this.usage = normalizeUsage(null); }
        try { this.todos = normalizeTodos(await this.loadData(TODOS_FILE)); } catch (e) { this.todos = normalizeTodos(null); }
        try { this.seen = normalizeSeen(await this.loadData(SEEN_FILE)); } catch (e) { this.seen = normalizeSeen(null); }
        try { this.focus = normalizeFocus(await this.loadData(FOCUS_FILE)); } catch (e) { this.focus = normalizeFocus(null); }
        if (this._firstRun) await this.saveConfigNow();

        this.hubs = [];
        this.notebooks = [];
        this._wsTimer = null;
        this._cfgTimer = null;
        this._launchTimer = null;
        this._launchScheduled = false;
        if (!this.usage.since) this.usage.since = fmtDateKey(new Date());

        this.applyTheme();

        const plugin = this;
        this.addTab({
            type: TAB_TYPE,
            init() {
                plugin.mountTab(this.element);
            },
            beforeDestroy() {
                plugin.unmountTab(this.element);
            },
            destroy() { /* noop */ }
        });

        this.addTopBar({
            id: "swc-homepage",
            icon: TOPBAR_ICON,
            title: this.tabTitle(),
            position: "left",
            callback: () => this.openHomepage()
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
                if (!h.detached && h.isVisible()) { h.refreshGalleryState(); h.refreshProjectState(); }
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
        const scheduleLaunch = () => {
            if (this._launchScheduled) return;
            this._launchScheduled = true;
            this._launchTimer = setTimeout(() => {
                this._launchTimer = null;
                if (this._unloaded) return;
                if (!this._firstRun && !this.config.openOnLaunch) return;
                this.openHomepage();
            }, 550);
        };
        this.onLayoutReady = scheduleLaunch;
        // 兜底：某些版本不会回调 onLayoutReady 时，布局就绪后也能自动进入
        this._launchFallback = setTimeout(() => {
            if (this._unloaded || this._launchScheduled) return;
            if (document.querySelector(".layout__center") || document.querySelector(".layout")) scheduleLaunch();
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

    focusSearch() {
        this.hubs.forEach((h) => h.focusSearch());
    }

    mountTab(element) {
        element.innerHTML = `<div class="swh-root"><div class="swh-dash is-bare"><div class="swh-center"><div class="swh-loading">${ICON.logo}<span>正在整理你的主页…</span></div></div></div></div>`;
        const hub = new Hub(this, element);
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
        clearInterval(this._usageTimer);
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
    constructor(plugin, el) {
        this.plugin = plugin;
        this.el = el;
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
            pick: { q: "", items: [], group: "default", mode: "pin", active: 0, loading: false, pending: false }
        };
        this.data = {
            recent: [],
            stats: { notes: 0, words: 0 },
            dots: {},
            nodes: nodesEmpty(),
            heat: {},
            spaces: [],
            gallery: galleryEmpty()
        };
        this._galleryIdx = 0;
        this._gallerySpotIdx = 0;
        this._galleryTimer = null;
        this._docs = new Map();
        this.draftNote = "";
        this.draftTodo = "";
        this._capTab = "note";
        this._capText = "";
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
        clearInterval(this._clock);
        clearInterval(this._ftimer);
        clearInterval(this._galleryTimer);
        this._galleryTimer = null;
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
            if (t.dataset.draft === "note-page") { this.draftNotePage = t.value; return; }
            if (t.dataset.draft === "todo") { this.draftTodo = t.value; return; }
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
            if (draft && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                this.addNote();
                return;
            }
            if (t && t.dataset && t.dataset.draft === "todo" && e.key === "Enter") {
                e.preventDefault();
                this.addTodo();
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
            if (e.key === "Escape" && this.modalEl) {
                e.stopPropagation();
                this.closeModal();
                return;
            }
            if (e.key === "Escape" && this.ddEl) {
                e.preventDefault();
                e.stopPropagation();
                this.closeDD();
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
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && /^[1-4]$/.test(key)) {
                if (!this.isVisible() || this.isTyping() || this.modalEl) return;
                e.preventDefault();
                this.go(["home", "quick", "notes", "settings"][parseInt(key, 10) - 1]);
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
        this._onDrop = (e) => this.onDrop(e);
        this._onDragEnd = () => this.clearDrag();
        this._onKey = (e) => this._onKeydown(e);

        this.el.addEventListener("click", this._onClick);
        this.el.addEventListener("input", this._onInput);
        this.el.addEventListener("change", this._onChange);
        this.el.addEventListener("keydown", this._onKey);
        this.el.addEventListener("dragstart", this._onDragStart);
        this.el.addEventListener("dragover", this._onDragOver);
        this.el.addEventListener("drop", this._onDrop);
        this.el.addEventListener("dragend", this._onDragEnd);
        this.el.addEventListener("contextmenu", this._onCtxMenu);
        document.addEventListener("click", this._onDocClick, true);
        document.addEventListener("keydown", this._onDocKey, true);
        this._onResize = () => {
            if (this.detached) return;
            if (this.ddEl) this.closeDD();
        };
        document.addEventListener("scroll", this._onDocScroll, true);
        window.addEventListener("resize", this._onResize);
        /* 圆点进度：滚动时高亮，停止 1 秒后淡化（不隐藏） */
        this._onScrollMark = (e) => {
            const t = e && e.target;
            if (t && t !== document && t.nodeType === 1 && !t.closest(".swh-body,.swh-railcard")) return;
            this._smActive = Date.now() + 1000;
            clearTimeout(this._smHideT);
            this._smHideT = setTimeout(() => { this._smActive = 0; if (!this.detached) this.scheduleScrollMark(); }, 1000);
            this.scheduleScrollMark();
        };
        this._onResizeMark = () => this.scheduleScrollMark();
        document.addEventListener("scroll", this._onScrollMark, true);
        window.addEventListener("resize", this._onResizeMark);
        if (typeof MutationObserver !== "undefined") {
            this._scObs = new MutationObserver(() => this.scheduleScrollMark());
            this._scObs.observe(document.body, { childList: true });
        }
        this.scheduleScrollMark();
    }

    unbind() {
        this.el.removeEventListener("click", this._onClick);
        this.el.removeEventListener("input", this._onInput);
        this.el.removeEventListener("change", this._onChange);
        this.el.removeEventListener("keydown", this._onKey);
        this.el.removeEventListener("dragstart", this._onDragStart);
        this.el.removeEventListener("dragover", this._onDragOver);
        this.el.removeEventListener("drop", this._onDrop);
        this.el.removeEventListener("dragend", this._onDragEnd);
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
        this.page = page;
        this.closeSearchPop();
        this.render();
        this.el.scrollTop = 0;
        const body = this.el.querySelector(".swh-body");
        if (body) body.scrollTop = 0;
        if (page === "settings") { this.refreshGalleryState(); this.refreshProjectState(); }
    }

    /* ---------------- 数据加载 ---------------- */

    async load() {
        if (this.detached) return;
        if (this.loading) { this._again = true; return; }
        this.loading = true;
        try {
            const now = new Date();
            this.now = now;
            const [recent, stats, dots, nodes, heat, spaces, gallery] = await Promise.all([
                this.fetchRecent().catch(() => this.data.recent),
                this.fetchStats().catch(() => this.data.stats),
                this.fetchMonthDots(this.ui.cal.y, this.ui.cal.m).catch(() => this.data.dots),
                this.fetchNodes().catch(() => this.data.nodes),
                this.fetchHeat().catch(() => this.data.heat),
                this.fetchSpaces().catch(() => this.data.spaces),
                this.fetchGallery().catch(() => this.data.gallery)
            ]);
            if (this.detached) return;
            this.data.recent = recent || [];
            this.data.stats = stats || { notes: 0, words: 0 };
            this.data.dots = dots || {};
            this.data.nodes = nodes || { items: [], overdue: 0, soon: 0, docs: 0 };
            this.data.heat = heat || {};
            this.data.spaces = spaces || [];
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
        if (this._again) { this._again = false; this.load(); }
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

    async toggleProjectCard() {
        if (this.plugin.cardLocked("project")) { this.openLicense("project"); return; }
        const on = await this.pluginEnabled("swc-project-hub");
        if (this.detached) return;
        const cfg = this.plugin.config;
        const hidden = (cfg.hiddenCards || []).slice();
        if (!on) {
            this.data.nodes = Object.assign(nodesEmpty(), { pluginOn: false });
            showMessage("未启用或未下载项目管家插件，请先启用或下载后再打开卡片", 2800);
            if (this.page === "settings") this.render();
            return;
        }
        // 目标插件停用期间卡片是「临时隐藏」的（未写入 hiddenCards），重新启用后第一次点击应当直接打开
        const visible = !hidden.includes("project") && !(this.data.nodes && this.data.nodes.pluginOn === false);
        if (!visible) {
            cfg.hiddenCards = hidden.filter((k) => k !== "project");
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
            hidden.push("project");
            cfg.hiddenCards = hidden;
            this.plugin.saveConfigNow();
            this.render();
        }
    }

    async toggleGalleryCard() {
        if (this.plugin.cardLocked("gallery")) { this.openLicense("gallery"); return; }
        const on = await this.pluginEnabled("swc-gallery");
        if (this.detached) return;
        const cfg = this.plugin.config;
        const hidden = (cfg.hiddenCards || []).slice();
        if (!on) {
            this.data.gallery = Object.assign(galleryEmpty(), { pluginOn: false });
            showMessage("未启用或未下载光影图库插件，请先启用或下载后再打开卡片", 2800);
            if (this.page === "settings") this.render();
            return;
        }
        const visible = !hidden.includes("gallery") && !(this.data.gallery && this.data.gallery.pluginOn === false);
        if (!visible) {
            cfg.hiddenCards = hidden.filter((k) => k !== "gallery");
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
            hidden.push("gallery");
            cfg.hiddenCards = hidden;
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
        const newRoot = this.el.querySelector(".swh-root");
        if (newRoot && keepRoot) { newRoot.scrollTop = keepRoot[0]; newRoot.scrollLeft = keepRoot[1]; }
        const newBody = this.el.querySelector(".swh-body");
        if (newBody && keepBody) { newBody.scrollTop = keepBody[0]; newBody.scrollLeft = keepBody[1]; }
        const newRail = this.el.querySelector(".swh-railcard");
        if (newRail && keepRail) { newRail.scrollTop = keepRail[0]; newRail.scrollLeft = keepRail[1]; }
        const qseg = this.el.querySelector(".swh-qseg");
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
        const live = new Set();
        const vw = window.innerWidth;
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
            if (c.classList.contains("swh-body")) left = r.right + 8 - 2.5;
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
        const cfg = this.plugin.config;
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const railOn = this.page !== "settings" && ["calendar", "usage", "project", "heatmap", "focus"].some((k) => !cfg.hiddenCards.includes(k) && !this.plugin.cardLocked(k) && !(k === "project" && projectOff));
        return `
<div class="swh-root swh-layout--${esc(cfg.layout || "cozy")}" data-amb="${esc(cfg.ambience || "theme")}" data-page="${esc(this.page)}">
    <div class="swh-dash${railOn ? "" : " is-norail"}">
        <div class="swh-center">
            <div class="swh-hero">
                ${this.topbarHTML()}
                <div class="swh-greet swh-greet--cat">
                    ${this.panelHeadHTML()}
                    ${cfg.showGreeting ? `<div class="swh-greet__whose">
                        <div class="swh-greet__title swh-greet__hello">${esc(this.greetingText())}</div>
                        <div class="swh-greet__sub swh-greet__quote">${esc(this.quoteText())}</div>
                    </div>` : ""}
                    ${this.petHTML()}
                </div>
            </div>
            <section class="swh-panel">
                <div class="swh-body">${this.bodyHTML()}</div>
            </section>
        </div>
        ${railOn ? this.railHTML() : ""}
    </div>
</div>`;
    }

    petHTML() {
        const k = this.plugin.config.pet || "cat";
        if (k === "none") return "";
        return PET_DOODLES[k] || PET_DOODLES.cat;
    }

    topbarHTML() {
        const q = this.ui.search.q || "";
        return `
<div class="swh-topbar">
    <span class="swh-topmark" title="个人主页"><i class="swh-topmark__halo" aria-hidden="true"></i><img class="swh-topmark__img" src="/plugins/swc-homepage/brand-glyph.png" alt=""></span>
    ${this.segHTML()}
    <div class="swh-search">
        ${ICON.search}
        <input type="text" data-filter="q" value="${esc(q)}" placeholder="搜索文档标题和内容…" autocomplete="off" spellcheck="false" title="搜索文档标题与内容（${esc(kbdText())}）· 快速捕获 ${esc(isMac() ? "⌘⇧N" : "Ctrl Shift N")} · 切换页面 ${esc(isMac() ? "⌘1–4" : "Ctrl 1–4")}">
        <kbd class="swh-search__kbd">${esc(kbdText())}</kbd>
    </div>
    <div class="swh-tbgroup" role="group" aria-label="顶栏操作">
        <button type="button" class="swh-ibtn" data-act="refresh" title="刷新数据" aria-label="刷新数据">${ICON.refresh}</button>
        <button type="button" class="swh-ibtn" data-act="appearance" title="外观：夜间模式与皮肤" aria-label="外观">${ICON.palette}</button>
    </div>
</div>`;
    }

    segHTML() {
        const item = (key, label) => `<button type="button" class="${this.page === key ? "is-on" : ""}" data-act="page" data-page="${key}" aria-pressed="${this.page === key ? "true" : "false"}">${label}</button>`;
        return `<div class="swh-seg swh-navseg" role="group" aria-label="页面切换">${item("home", "总览")}${item("quick", "常用文档")}${item("notes", "随手记")}${item("settings", "设置")}</div>`;
    }

    panelHeadHTML() {
        const cfg = this.plugin.config;
        const stats = this.data.stats;
        let title = "今日总览";
        let sub = "";
        let right = "";
        if (this.page === "quick") {
            title = "常用文档";
            const gN = this.plugin.quick.groups.length;
            sub = `${this.plugin.quick.items.length} 篇文档${gN ? ` · ${gN} 个自定义分组` : ""} · 拖动条目可排序，或拖到别的分组`;
            right = `
<div class="swh-panel__right">
    <button type="button" class="swh-btn swh-btn--ghost" data-act="group-add">${ICON.folderOpen}<span>新建分组</span></button>
    <button type="button" class="swh-btn swh-btn--primary" data-act="quick-add">${ICON.plus}<span>添加文档</span></button>
</div>`;
        } else if (this.page === "notes") {
            title = "随手记";
            const append = cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id;
            sub = `共 ${this.plugin.notes.items.length} 条 · ${append ? `同时追加到「${esc(cfg.noteDoc.title)}」` : "保存在本地，随思源同步"}`;
        } else if (this.page === "settings") {
            title = "设置";
            sub = "外观、卡片与记录偏好，改完自动保存";
        } else {
            sub = `${esc(this.dateCN())} · 笔记 <b>${this.loaded ? fmtNum(stats.notes) : "—"}</b> 篇 · 今日写作 <b>${this.loaded ? fmtNum(stats.words) : "—"}</b> 字`;
        }
        return `
<div class="swh-panel__head">
    <span class="swh-panel__title">${title}</span>
    <span class="swh-panel__sub">${sub}</span>
    ${right}
</div>`;
    }

    bodyHTML() {
        if (this.page === "quick") return this.quickPageHTML();
        if (this.page === "notes") return this.notesPageHTML();
        if (this.page === "settings") return this.settingsHTML();
        return this.homeHTML();
    }

    /* ---------------- 总览 ---------------- */

    gripHTML(key) {
        return `<span class="swh-cardgrip" draggable="true" data-drag="card" data-id="${esc(key)}" title="按住拖动调整卡片顺序" aria-label="拖动调整卡片顺序">${ICON.grip}</span>`;
    }

    homeHTML() {
        const cfg = this.plugin.config;
        const hidden = cfg.hiddenCards || [];
        const makers = {
            quick: () => this.cardQuickHTML(),
            recent: () => this.cardRecentHTML(),
            notes: () => this.cardNotesHTML(),
            todos: () => this.cardTodosHTML(),
            spaces: () => this.cardSpacesHTML(),
            gallery: () => this.cardGalleryHTML()
        };
        const order = normalizeOrder(cfg.cardOrder, CARD_KEYS);
        const wide = cfg.wideCards || [];
        const galleryOff = !!(this.data.gallery && this.data.gallery.pluginOn === false);
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const cards = order.filter((k) => makers[k] && !hidden.includes(k) && !this.plugin.cardLocked(k) && !(k === "gallery" && galleryOff)).map((k) => {
            const html = makers[k]();
            return wide.includes(k) ? html.replace('class="swh-card"', 'class="swh-card swh-card--wide"') : html;
        });
        if (!cards.length) {
            return `<div class="swh-empty">
                <div class="swh-empty__ico">${ICON.home}</div>
                <div class="swh-empty__title">卡片都藏起来了</div>
                <div class="swh-empty__desc">去「设置 → 卡片」把想看的卡片打开</div>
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
        <span class="swh-card__ico">${ICON.pin}</span>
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
            const first = photos[0];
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
                <span class="swh-gspot__count">1 / ${photos.length}</span>
                ${many ? "" : `<div class="swh-gspot__dots">${photos.map((p, i) => `<button type="button" class="swh-gspot__dot${i === 0 ? " is-on" : ""}" data-act="gallery-spot" data-idx="${i}" title="第 ${i + 1} 张" aria-label="第 ${i + 1} 张"></button>`).join("")}</div>`}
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
        const list = this.plugin.notes.items.slice(0, limit);
        if (!list.length) return `<div class="swh-emptybox swh-emptybox--plain"><div class="swh-emptybox__tx"><b>还没有随记</b><span>写一句想法，⌘/Ctrl + Enter 就能记下来</span></div></div>`;
        return list.map((n) => `
<div class="swh-note">
    <div class="swh-note__text">${esc(n.text)}</div>
    <div class="swh-note__meta"><span>${esc(fmtNoteTime(n.ts))}</span><button type="button" class="swh-note__del" data-act="note-del" data-id="${esc(n.id)}" title="删除这条随记" aria-label="删除">${ICON.close}</button></div>
</div>`).join("");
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
            <span class="swh-notecompose__hint">${esc(isMac() ? "⌘" : "Ctrl")} + Enter 保存</span>
            <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="note-add">记录</button>
        </div>
    </div>
    <div class="swh-notelist">${this.notesListHTML(cfg.noteCount)}</div>
</section>`;
    }

    /* ---------------- 今日待办 ---------------- */

    todosToday() {
        const today = fmtDateKey(new Date());
        const all = (this.plugin.todos && this.plugin.todos.items) || [];
        const list = all.filter((t) => t.date === today || (!t.done && t.date < today));
        list.sort((a, b) => (Number(a.done) - Number(b.done)) || (a.date < b.date ? -1 : (a.date > b.date ? 1 : a.ts - b.ts)));
        return { list, today };
    }

    cardTodosHTML() {
        const { list, today } = this.todosToday();
        const done = list.filter((t) => t.done).length;
        const pct = list.length ? Math.round((done / list.length) * 100) : 0;
        const rows = list.map((t) => {
            const old = t.date < today && !t.done;
            return `
<div class="swh-todo${t.done ? " is-done" : ""}" data-id="${esc(t.id)}">
    <button type="button" class="swh-todocheck${t.done ? " is-on" : ""}" data-act="todo-toggle" data-id="${esc(t.id)}" role="checkbox" aria-checked="${t.done ? "true" : "false"}" title="${t.done ? "标记为未完成" : "标记为已完成"}">${t.done ? ICON.check : ""}</button>
    <span class="swh-todo__text">${esc(t.text)}</span>
    ${old ? `<span class="swh-todo__tag" title="之前没做完，顺延到今天">${esc(t.date.slice(5))}</span>` : ""}
    ${t.done ? "" : `<button type="button" class="swh-todo__op" data-act="todo-tomorrow" data-id="${esc(t.id)}" title="移到明天">明天</button>`}
    <button type="button" class="swh-todo__x" data-act="todo-del" data-id="${esc(t.id)}" title="删除这条待办" aria-label="删除">${ICON.close}</button>
</div>`;
        }).join("");
        const inner = list.length ? rows : `<div class="swh-emptybox swh-emptybox--plain"><div class="swh-emptybox__tx"><b>今天还没有待办</b><span>写下今天要做的 3–5 件事，做完勾一下</span></div></div>`;
        return `
<section class="swh-card" data-card="todos">
    <div class="swh-card__head">
        ${this.gripHTML("todos")}
        <span class="swh-card__ico">${ICON.check}</span>
        <div class="swh-card__titles"><span class="swh-card__title">今日待办</span><span class="swh-card__sub">${list.length ? `${done} / ${list.length} 已完成` : "把今天要做的事写下来"}</span></div>
        ${list.length ? `<div class="swh-card__ops"><span class="swh-todopct">${pct}%</span></div>` : ""}
    </div>
    ${list.length ? `<div class="swh-todoprop"><i style="width:${pct}%"></i></div>` : ""}
    <div class="swh-todolist">${inner}</div>
    <div class="swh-todocompose">
        <input class="swh-todoinput" type="text" data-draft="todo" value="${esc(this.draftTodo || "")}" placeholder="添加一条今日待办，回车保存…" maxlength="120">
        <button type="button" class="swh-btn swh-btn--primary swh-btn--sm" data-act="todo-add">${ICON.plus}<span>添加</span></button>
    </div>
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
        return `<div class="swh-noteswrap">
    <div class="swh-notecompose swh-notecompose--page">
        <textarea data-draft="note-page" rows="3" placeholder="写下此刻的想法、突然想到的点子、待会儿要做的事…">${esc(this.draftNotePage || "")}</textarea>
        <div class="swh-notecompose__foot">
            <span class="swh-notecompose__hint">${esc(isMac() ? "⌘" : "Ctrl")} + Enter 保存${append ? ` · 同时追加到「${esc(cfg.noteDoc.title)}」` : ""}</span>
            <button type="button" class="swh-btn swh-btn--primary" data-act="note-add">记录</button>
        </div>
    </div>
    <div class="swh-notelist swh-notelist--page">${this.notesListHTML(9999)}</div>
</div>`;
    }

    /* ---------------- 右侧信息栏 ---------------- */

    railHTML() {
        const cfg = this.plugin.config;
        const hidden = cfg.hiddenCards || [];
        const makers = {
            calendar: () => this.calendarHTML(),
            usage: () => this.usageHTML(),
            heatmap: () => this.heatmapHTML(),
            project: () => this.nodesHTML(),
            focus: () => this.focusHTML()
        };
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const order = normalizeOrder(cfg.railOrder, RAIL_KEYS);
        const parts = order.filter((k) => makers[k] && !hidden.includes(k) && !this.plugin.cardLocked(k) && !(k === "project" && projectOff)).map((k) => makers[k]());
        if (!parts.length) return "";
        return `<aside class="swh-rail"><div class="swh-railcard">${parts.join("")}</div></aside>`;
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
        this._gallerySpotIdx = 0;
        const cfg = this.plugin.config;
        if (this.page !== "home" || cfg.galleryStyle !== "spotlight") return;
        if ((cfg.hiddenCards || []).includes("gallery") || this.plugin.cardLocked("gallery")) return;
        if (this.data.gallery && this.data.gallery.pluginOn === false) return;
        const photos = this.visibleGalleryPhotos();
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
        const hidden = cfg.hiddenCards || [];
        const todaySec = (this.plugin.usage.days || {})[fmtDateKey(new Date())] || 0;

        const galleryOff = !!(this.data.gallery && this.data.gallery.pluginOn === false);
        const projectOff = !!(this.data.nodes && this.data.nodes.pluginOn === false);
        const proInfo = this.plugin.proInfo();
        const toggle = (key, label, desc, on, warn, locked) => {
            const isRail = RAIL_KEYS.includes(key);
            const keys = isRail ? (cfg.railOrder || RAIL_KEYS) : (cfg.cardOrder || CARD_KEYS);
            const idx = keys.indexOf(key);
            const tip = locked ? "Pro 联动卡片，点击输入激活码" : (on ? "点击隐藏" : "点击显示");
            return `
<div class="swh-toggle${locked ? " is-locked" : ""}" data-toggle-card="${key}">
    <div class="swh-toggle__tx"><b>${label}${locked ? ' <span class="swh-probadge">PRO</span>' : ""}</b><span${warn ? ' class="swh-toggle__warn"' : ""}>${desc}</span></div>
    <div class="swh-mvbtns">
        <button type="button" class="swh-mvbtn swh-mvbtn--up" data-act="card-up" data-card="${key}" title="上移" aria-label="上移"${idx <= 0 ? " disabled" : ""}>${ICON.chevD}</button>
        <button type="button" class="swh-mvbtn" data-act="card-down" data-card="${key}" title="下移" aria-label="下移"${idx === -1 || idx >= keys.length - 1 ? " disabled" : ""}>${ICON.chevD}</button>
    </div>
    <button type="button" class="swh-switch${on ? " is-on" : ""}${locked ? " is-locked" : ""}" role="switch" aria-checked="${on ? "true" : "false"}"${locked ? ' aria-disabled="true"' : ""} data-act="toggle-card" data-card="${key}" data-on="${on ? 0 : 1}" title="${tip}"><i></i></button>
</div>`;
        };
        const orderedCards = normalizeOrder(cfg.cardOrder, CARD_KEYS).map((k) => CARDS.find((c) => c.key === k))
            .concat(normalizeOrder(cfg.railOrder, RAIL_KEYS).map((k) => CARDS.find((c) => c.key === k)))
            .filter(Boolean);


        return `<div class="swh-settings">
<section class="swh-optscard">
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
            <span class="swh-look__label">布局</span>
            <div class="swh-seg">${LAYOUTS.map((l) => `<button type="button" class="${cfg.layout === l.key ? "is-on" : ""}" data-act="set-layout" data-layout="${l.key}">${l.label}</button>`).join("")}</div>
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

<section class="swh-optscard${cfg.showGreeting ? "" : " is-off"}">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.home}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">问候语</div><div class="swh-optscard__sub">顶部问候条里的称呼与每日一句</div></div>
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

<section class="swh-optscard">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.doc}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">卡片</div><div class="swh-optscard__sub">打开、隐藏或调整主页与右栏卡片顺序；立即生效</div></div>
    </div>
    <div class="swh-look swh-gstylecfg">
        <div class="swh-look__row">
            <span class="swh-look__label">图库风格</span>
            <div class="swh-seg" role="group" aria-label="光影图库图片展示风格">${GALLERY_STYLES.map((st) => `<button type="button" class="${(GALLERY_STYLE_KEYS.includes(cfg.galleryStyle) ? cfg.galleryStyle : "collage") === st.key ? "is-on" : ""}" data-act="set-gstyle" data-style="${st.key}" title="${esc(st.desc)}">${st.label}</button>`).join("")}</div>
        </div>
    </div>
    <div class="swh-toggles">
        ${orderedCards.map((c) => {
            const locked = PRO_CARD_KEYS.includes(c.key) && !proInfo;
            const off = (c.key === "gallery" && galleryOff) || (c.key === "project" && projectOff);
            const desc = locked
                ? `${c.desc}（Pro 联动，需激活 Pro 后可用）`
                : (off ? `${c.desc}（当前未启用或未下载）` : c.desc);
            return toggle(c.key, c.label, desc, !hidden.includes(c.key) && !off && !locked, locked || off, locked);
        }).join("")}
        <div class="swh-toggles__foot"><span>拖动主页卡片左上角把手，或用这里的小箭头调整顺序</span><button type="button" class="swh-btn swh-btn--mini" data-act="cards-reset">全部显示</button></div>
    </div>
</section>

<section class="swh-optscard swh-procard">
    <div class="swh-optscard__head">
        <span class="swh-optscard__ico">${ICON.heartFill}</span>
        <div class="swh-optscard__titles"><div class="swh-optscard__title">Pro 授权</div><div class="swh-optscard__sub">「光影图库」「项目节点」联动卡片需要激活码；激活后开关和卡片才会解锁，离线校验、不联网</div></div>
    </div>
    <div class="swh-procard__row">
        <div class="swh-procard__line">
            <span class="swh-prostatus${proInfo ? " is-on" : ""}">${proInfo ? `${ICON.check}已激活` : "未激活"}</span>
            <span class="swh-procard__meta">${proInfo ? `${esc(proInfo.payload.n)} · ${esc(fmtLicenseExpiry(proInfo.payload))}` : "激活码只保存在本机配置里，可随时更换或移除"}</span>
        </div>
        <button type="button" class="swh-btn swh-btn--mini${proInfo ? "" : " swh-btn--primary"}" data-act="license-open">${proInfo ? "更换激活码" : "输入激活码"}</button>
    </div>
</section>

<section class="swh-optscard">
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

<section class="swh-optscard">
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
        const pageMode = this.page === "notes";
        const raw = pageMode ? String(this.draftNotePage || "") : String(this.draftNote || "");
        const text = raw.trim();
        if (!text) { showMessage("先写点什么再记录", 2000, "error"); return; }
        const p = this.plugin;
        const item = { id: uid("n"), text: text.slice(0, 2000), ts: Date.now() };
        p.notes.items.unshift(item);
        if (p.notes.items.length > 500) p.notes.items.length = 500;
        await p.saveNotes();
        if (pageMode) this.draftNotePage = ""; else this.draftNote = "";
        const cfg = p.config;
        if (cfg.noteMode === "append" && cfg.noteDoc && cfg.noteDoc.id) {
            try {
                const md = `- ${fmtNoteTime(item.ts)} ${item.text.replace(/\r?\n+/g, " ")}`;
                await post("/api/block/appendBlock", { dataType: "markdown", data: md, parentID: cfg.noteDoc.id });
            } catch (e) {
                showMessage("已记到本地，追加到笔记失败：" + ((e && e.message) || e), 3800, "error");
            }
        }
        this.render();
        showMessage("已记录", 1500);
    }

    async deleteNote(id) {
        const p = this.plugin;
        const i = p.notes.items.findIndex((n) => n.id === id);
        if (i === -1) return;
        p.notes.items.splice(i, 1);
        await p.saveNotes();
        this.render();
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
            ? `输入激活码解锁「${meta.label}」联动卡片；激活后开关会同时打开。`
            : "输入激活码解锁「光影图库」与「项目节点」联动卡片。";
        const status = active ? `<div class="swh-license__cur">当前授权：${esc(pro.payload.n)} · ${esc(fmtLicenseExpiry(pro.payload))}</div>` : "";
        const root = this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">${active ? "更换激活码" : "激活 Pro"}</div><div class="swh-modal__sub">Pro 仅联动其他插件 · 离线校验，不联网</div></div>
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
            const hidden = (p.config.hiddenCards || []).slice();
            if (hidden.includes(pending)) p.config.hiddenCards = hidden.filter((k) => k !== pending);
        }
        await p.saveConfigNow();
        this._licensePending = "";
        this.closeModal();
        this.render();
        let pendingMsg = "";
        if (pending) {
            const pkg = pending === "gallery" ? "swc-gallery" : "swc-project-hub";
            const pname = pending === "gallery" ? "光影图库" : "项目管家";
            const on = await this.pluginEnabled(pkg);
            if (this.detached) return;
            pendingMsg = on ? `已激活 Pro，已开启「${pending === "gallery" ? "光影图库" : "项目节点"}」卡片` : `已激活 Pro；${pname}插件未启用，启用后可打开卡片`;
        }
        showMessage(pendingMsg || "已激活 Pro，联动卡片已解锁", pendingMsg && pendingMsg.includes("未启用") ? 2800 : 2400);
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
        showMessage("已移除 Pro 授权，联动卡片已锁定", 2200);
    }

    openModal(inner, boxClass, key) {
        this.closeModal();
        this._modalKey = key || "";
        const root = document.createElement("div");
        root.className = "swh-modal";
        root.innerHTML = `<div class="swh-modal__box ${boxClass || ""}" role="dialog" aria-modal="true">${inner}</div>`;
        document.body.appendChild(root);
        this.modalEl = root;
        root.addEventListener("mousedown", (e) => {
            if (e.target === root) this.closeModal();
        });
        root.addEventListener("click", (e) => {
            if (this.detached) return;
            const t = e.target.closest && e.target.closest("[data-act]");
            if (!t || !root.contains(t)) return;
            this.handleAction(t, e);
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
                } else {
                    const primary = root.querySelector('[data-act="modal-primary"]');
                    if (primary) { e.preventDefault(); primary.click(); }
                }
            }
        });
        return root;
    }

    closeModal() {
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

    /* ---------------- 快速捕获 ---------------- */

    openCapture(tab) {
        const live = this.modalEl && this.modalEl.querySelector("[data-cap-text]");
        if (live) this._capText = live.value;
        if (!this.modalEl) this._capText = "";
        this._capTab = tab === "todo" ? "todo" : "note";
        const root = this.openModal(`
<div class="swh-modal__head">
    <div class="swh-modal__titles"><div class="swh-modal__title">快速捕获</div><div class="swh-modal__sub">想到什么先记下来 · ${esc(isMac() ? "⌘⇧N" : "Ctrl Shift N")} 随时呼出，${esc(isMac() ? "⌘" : "Ctrl")} + Enter 保存</div></div>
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
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); this.saveCapture(); }
            });
            setTimeout(() => ta.focus(), 30);
        }
    }

    async saveCapture() {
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
        this.closeModal();
        if (this.page !== "home") this.page = "home";
        this.render();
        showMessage("已记录", 1500);
    }

    /* ---------------- 快捷键提示 ---------------- */

    openHelp() {
        const mod = isMac() ? "⌘" : "Ctrl ";
        const rows = [
            [`${mod}K`, "聚焦搜索框"],
            [`${mod}⇧N`, "快速捕获：记随记或加待办"],
            [`${mod}1 / 2 / 3 / 4`, "切换页面：总览 / 常用文档 / 随手记 / 设置"],
            [`${mod}Enter`, "在随记输入框里保存随记"],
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
        const wide = (cfg.wideCards || []).includes(key);
        const el = document.createElement("div");
        const gcur = GALLERY_STYLE_KEYS.includes(cfg.galleryStyle) ? cfg.galleryStyle : "collage";
        const styleRows = key === "gallery" ? `
<i class="swh-ctx__sep"></i>
<div class="swh-ctx__label">图片展示风格</div>
${GALLERY_STYLES.map((st) => `<button type="button" class="swh-ctx__row${gcur === st.key ? " is-on" : ""}" role="menuitemradio" aria-checked="${gcur === st.key ? "true" : "false"}" data-cact="gstyle" data-style="${st.key}" title="${esc(st.desc)}">${ICON.layout}<span>${st.label}</span><i class="swh-ctx__chk">${gcur === st.key ? ICON.check : ""}</i></button>`).join("")}` : "";
        el.className = "swh-ctx swh-ctx--card";
        el.setAttribute("role", "menu");
        el.innerHTML = `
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
        const cfg = this.plugin.config;
        const hidden = (cfg.hiddenCards || (cfg.hiddenCards = [])).slice();
        if (!hidden.includes(key)) hidden.push(key);
        cfg.hiddenCards = hidden;
        this.plugin.saveConfigNow();
        const meta = CARDS.find((c) => c.key === key);
        showMessage(`已取消展示「${meta ? meta.label : key}」，可在 设置 → 卡片 重新开启`, 2600);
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
    <div class="swh-modal__titles"><div class="swh-modal__title">外观</div><div class="swh-modal__sub">模式与皮肤；选「跟随思源」时自动取思源自己的明暗主题（目前仅适配写味主题）</div></div>
    <button type="button" class="swh-modal__x" data-act="modal-close" title="关闭">${ICON.close}</button>
</div>
<div class="swh-look swh-look--modal">
    <div class="swh-look__row">
        <span class="swh-look__label">模式</span>
        <div class="swh-seg" data-look="mode">${THEME_MODES.map((m) => `<button type="button" class="${cfg.themeMode === m.key ? "is-on" : ""}" data-act="set-mode" data-mode="${m.key}">${m.label}</button>`).join("")}</div>
    </div>
    <div class="swh-look__row">
        <span class="swh-look__label">皮肤</span>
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
        root.querySelectorAll(".is-drop-before, .is-drop-after, .is-dropover").forEach((n) => {
            if (n !== except) n.classList.remove("is-drop-before", "is-drop-after", "is-dropover");
        });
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
        if (!this._drag) return;
        const drag = this._drag;
        if (drag.kind === "card") {
            const zone = e.target.closest && e.target.closest(".swh-cards, .swh-railcard");
            if (!zone) return;
            const isRail = RAIL_KEYS.includes(drag.id);
            if (isRail !== zone.classList.contains("swh-railcard")) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (err) { /* ignore */ }
            this.clearDropMarks(this.el);
            const sel = isRail ? ".swh-rcard" : ".swh-card";
            const over = e.target.closest && e.target.closest(sel);
            if (over && zone.contains(over) && over.dataset.card !== drag.id) {
                const r = over.getBoundingClientRect();
                const after = isRail ? (e.clientY > r.top + r.height / 2)
                    : ((e.clientY > r.top + r.height / 2) || (e.clientY > r.top + r.height * 0.3 && e.clientX > r.left + r.width / 2));
                over.classList.add(after ? "is-drop-after" : "is-drop-before");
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
        if (!this._drag) return;
        const drag = this._drag;
        const q = this.plugin.quick;
        const cfg = this.plugin.config;
        if (drag.kind === "card") {
            const isRail = RAIL_KEYS.includes(drag.id);
            const zone = e.target.closest && e.target.closest(isRail ? ".swh-railcard" : ".swh-cards");
            if (!zone) { this.clearDrag(); return; }
            e.preventDefault();
            const keys = (isRail ? cfg.railOrder : cfg.cardOrder).slice();
            const sel = isRail ? ".swh-rcard" : ".swh-card";
            const over = e.target.closest && e.target.closest(sel);
            const overKey = over && zone.contains(over) && over.dataset.card !== drag.id ? over.dataset.card : "";
            const from = keys.indexOf(drag.id);
            if (from === -1) { this.clearDrag(); return; }
            keys.splice(from, 1);
            let pos = keys.length;
            if (overKey) {
                const r = over.getBoundingClientRect();
                const after = isRail ? (e.clientY > r.top + r.height / 2)
                    : ((e.clientY > r.top + r.height / 2) || (e.clientY > r.top + r.height * 0.3 && e.clientX > r.left + r.width / 2));
                const ti = keys.indexOf(overKey);
                if (ti !== -1) pos = after ? ti + 1 : ti;
            }
            keys.splice(pos, 0, drag.id);
            if (isRail) cfg.railOrder = keys; else cfg.cardOrder = keys;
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

    clearDrag(rerender) {
        this._drag = null;
        clearTimeout(this._dragTimer);
        this._dragTimer = setTimeout(() => { this._dragging = false; }, 80);
        if (this.el) {
            this.clearDropMarks(this.el);
            this.el.querySelectorAll(".is-dragging").forEach((n) => n.classList.remove("is-dragging"));
        }
        if (rerender) this.render();
    }

    /* ---------------- 自绘下拉 ---------------- */

    notebookLabel(id) {
        if (!id) return "自动选择（优先「日记 / 笔记」笔记本）";
        const nb = (this.plugin.notebooks || []).find((n) => n.id === id);
        return nb ? nb.name : "（所选笔记本已不可用，将自动选择）";
    }

    ddHTML(field, label) {
        const cfg = this.plugin.config;
        let val = "";
        if (field === "diaryNotebook") val = cfg.diaryNotebook || "";
        else if (field === "galleryAlbum") {
            const g = this.data.gallery || galleryEmpty();
            val = cfg.galleryAlbum && (g.albumNames || []).includes(cfg.galleryAlbum) ? cfg.galleryAlbum : "";
        }
        const mini = field === "galleryAlbum";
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
        } else return;
        this.plugin.saveConfigNow();
        this.render();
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
            case "gallery-spot":
                this.gallerySpotStep(Number(t.dataset.dir) || 0, t.dataset.idx !== undefined ? Number(t.dataset.idx) : NaN);
                break;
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
            case "set-layout":
                if (t.dataset.layout) {
                    cfg.layout = t.dataset.layout;
                    p.saveConfigNow();
                    this.render();
                }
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
                else if (this._modalKey === "license") this.activateLicenseFromModal();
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
                this.ui.cal.y = d.getFullYear();
                this.ui.cal.m = d.getMonth();
                this.render();
                this.fetchMonthDots(d.getFullYear(), d.getMonth()).then((dots) => {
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
                if (PRO_CARD_KEYS.includes(key) && this.plugin.cardLocked(key)) {
                    this.openLicense(key);
                    break;
                }
                if (key === "gallery") { this.toggleGalleryCard(); break; }
                if (key === "project") { this.toggleProjectCard(); break; }
                const hidden = cfg.hiddenCards || (cfg.hiddenCards = []);
                const i = hidden.indexOf(key);
                if (i === -1) hidden.push(key); else hidden.splice(i, 1);
                p.saveConfigNow();
                this.render();
                break;
            }
            case "cards-reset":
                cfg.hiddenCards = [];
                p.saveConfigNow();
                this.render();
                if (!p.isPro()) showMessage("其他卡片已全部显示；光影图库与项目节点需激活 Pro 后显示", 2600);
                break;
            case "card-up":
            case "card-down": {
                const key = t.dataset.card;
                const isRail = RAIL_KEYS.includes(key);
                const arr = (isRail ? cfg.railOrder : cfg.cardOrder).slice();
                const i = arr.indexOf(key);
                const j = act === "card-up" ? i - 1 : i + 1;
                if (i === -1 || j < 0 || j >= arr.length) break;
                arr.splice(i, 1);
                arr.splice(j, 0, key);
                if (isRail) cfg.railOrder = arr; else cfg.cardOrder = arr;
                p.saveConfigNow();
                this.render();
                break;
            }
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