import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./index.css";

type TextStyle = {
  fontFamily: string;
  textColor: string; // hex
  bold: boolean;
  italic: boolean;
};

type BannerStyle = {
  backgroundColor: string; // hex
  backgroundOpacity: number; // 0..1
  textureUrl: string;
  textureOpacity: number; // 0..1
  shadowEnabled: boolean;
  shadowColor: string; // hex
  shadowOpacity: number; // 0..1
  shadowX: number;
  shadowY: number;
  shadowBlur: number;
  shadowSpread: number;
};

type AppState = {
  markdownText: string;
  important: boolean;
  speedPxPerSec: number;
  banner: BannerStyle;
  normalText: TextStyle;
  importantText: TextStyle;
  editorMode: boolean;
};

const DEFAULT_STATE: AppState = {
  markdownText: "test test test",
  important: false,
  speedPxPerSec: 120, // scrolling speed control (px/sec)
  editorMode: true,
  banner: {
    backgroundColor: "#111827",
    backgroundOpacity: 0.85,
    textureUrl: "",
    textureOpacity: 0.35,
    shadowEnabled: true,
    shadowColor: "#000000",
    shadowOpacity: 0.5,
    shadowX: 0,
    shadowY: 6,
    shadowBlur: 18,
    shadowSpread: 0,
  },
  normalText: {
    fontFamily: "Inter",
    textColor: "#FFFFFF",
    bold: true,
    italic: false,
  },
  importantText: {
    fontFamily: "Bebas Neue",
    textColor: "#FDE047",
    bold: true,
    italic: false,
  },
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace("#", "").trim();
  if (![3, 6].includes(cleaned.length)) return null;
  const full =
    cleaned.length === 3
      ? cleaned.split("").map((c) => c + c).join("")
      : cleaned;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgba(hex: string, alpha: number) {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(0,0,0,${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1)})`;
}

function useGoogleFont(fontFamily: string) {
  useEffect(() => {
    // Pull a reasonable set of weights + italics for the chosen family.
    // If the font name is invalid, Google just returns a fallback CSS.
    const id = "google-font-link";
    const existing = document.getElementById(id) as HTMLLinkElement | null;

    const family = encodeURIComponent(fontFamily.trim()).replace(/%20/g, "+");
    const href = `https://fonts.googleapis.com/css2?family=${family}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;

    const link = existing ?? document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    if (!existing) document.head.appendChild(link);

    // no cleanup: keep last loaded font cached
  }, [fontFamily]);
}

function TextStyleControls(props: {
  label: string;
  style: TextStyle;
  onChange: (next: TextStyle) => void;
}) {
  const { label, style, onChange } = props;

  const fontOptions = [
    "Inter",
    "Roboto",
    "Montserrat",
    "Poppins",
    "Oswald",
    "Roboto Condensed",
    "Bebas Neue",
    "Merriweather",
    "Noto Sans",
    "Source Sans 3",
  ];

  return (
    <div className="card">
      <div className="cardTitle">{label}</div>

      <label className="row">
        <span>Google Font</span>
        <select
          value={style.fontFamily}
          onChange={(e) => onChange({ ...style, fontFamily: e.target.value })}
        >
          {fontOptions.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>

      <label className="row">
        <span>Text color</span>
        <input
          type="color"
          value={style.textColor}
          onChange={(e) => onChange({ ...style, textColor: e.target.value })}
        />
      </label>

      <div className="row">
        <span>Weight / Style</span>
        <div className="btnRow">
          <button
            type="button"
            className={style.bold ? "btn active" : "btn"}
            onClick={() => onChange({ ...style, bold: !style.bold })}
          >
            Bold
          </button>
          <button
            type="button"
            className={style.italic ? "btn active" : "btn"}
            onClick={() => onChange({ ...style, italic: !style.italic })}
          >
            Italic
          </button>
        </div>
      </div>
    </div>
  );
}

function BannerControls(props: {
  banner: BannerStyle;
  onChange: (next: BannerStyle) => void;
}) {
  const { banner, onChange } = props;

  return (
    <div className="card">
      <div className="cardTitle">Banner</div>

      <label className="row">
        <span>Background color</span>
        <input
          type="color"
          value={banner.backgroundColor}
          onChange={(e) => onChange({ ...banner, backgroundColor: e.target.value })}
        />
      </label>

      <label className="row">
        <span>Background opacity</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={banner.backgroundOpacity}
          onChange={(e) => onChange({ ...banner, backgroundOpacity: Number(e.target.value) })}
        />
      </label>

      <label className="row">
        <span>Texture image URL</span>
        <input
          type="text"
          placeholder="https://...png/jpg (optional)"
          value={banner.textureUrl}
          onChange={(e) => onChange({ ...banner, textureUrl: e.target.value })}
        />
      </label>

      <label className="row">
        <span>Texture opacity</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={banner.textureOpacity}
          onChange={(e) => onChange({ ...banner, textureOpacity: Number(e.target.value) })}
          disabled={!banner.textureUrl}
        />
      </label>

      <div className="row">
        <span>Drop shadow</span>
        <button
          type="button"
          className={banner.shadowEnabled ? "btn active" : "btn"}
          onClick={() => onChange({ ...banner, shadowEnabled: !banner.shadowEnabled })}
        >
          {banner.shadowEnabled ? "On" : "Off"}
        </button>
      </div>

      <label className="row">
        <span>Shadow color</span>
        <input
          type="color"
          value={banner.shadowColor}
          onChange={(e) => onChange({ ...banner, shadowColor: e.target.value })}
          disabled={!banner.shadowEnabled}
        />
      </label>

      <label className="row">
        <span>Shadow opacity</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={banner.shadowOpacity}
          onChange={(e) => onChange({ ...banner, shadowOpacity: Number(e.target.value) })}
          disabled={!banner.shadowEnabled}
        />
      </label>

      <label className="row">
        <span>Shadow X</span>
        <input
          type="range"
          min={-30}
          max={30}
          step={1}
          value={banner.shadowX}
          onChange={(e) => onChange({ ...banner, shadowX: Number(e.target.value) })}
          disabled={!banner.shadowEnabled}
        />
      </label>

      <label className="row">
        <span>Shadow Y</span>
        <input
          type="range"
          min={-30}
          max={30}
          step={1}
          value={banner.shadowY}
          onChange={(e) => onChange({ ...banner, shadowY: Number(e.target.value) })}
          disabled={!banner.shadowEnabled}
        />
      </label>

      <label className="row">
        <span>Shadow blur</span>
        <input
          type="range"
          min={0}
          max={60}
          step={1}
          value={banner.shadowBlur}
          onChange={(e) => onChange({ ...banner, shadowBlur: Number(e.target.value) })}
          disabled={!banner.shadowEnabled}
        />
      </label>

      <label className="row">
        <span>Shadow spread</span>
        <input
          type="range"
          min={-20}
          max={20}
          step={1}
          value={banner.shadowSpread}
          onChange={(e) => onChange({ ...banner, shadowSpread: Number(e.target.value) })}
          disabled={!banner.shadowEnabled}
        />
      </label>
    </div>
  );
}

function Ticker(props: {
  markdown: string;
  speedPxPerSec: number;
  banner: BannerStyle;
  textStyle: TextStyle;
  important: boolean;
}) {
  const { markdown, speedPxPerSec, banner, textStyle, important } = props;

  useGoogleFont(textStyle.fontFamily);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const [dims, setDims] = useState({ containerW: 0, contentW: 0 });

  // Measure widths (container + rendered content)
  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const update = () => {
      const containerW = container.getBoundingClientRect().width;
      const contentW = content.getBoundingClientRect().width;
      setDims({ containerW, contentW });
    };

    update();

    const ro = new ResizeObserver(() => update());
    ro.observe(container);
    ro.observe(content);

    return () => ro.disconnect();
  }, [markdown, textStyle.fontFamily, textStyle.bold, textStyle.italic]);

  // Inject keyframes so we can use pixel-perfect scroll distance
  useEffect(() => {
    const { containerW, contentW } = dims;
    if (containerW <= 0 || contentW <= 0) return;

    const styleId = "ticker-keyframes";
    let tag = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!tag) {
      tag = document.createElement("style");
      tag.id = styleId;
      document.head.appendChild(tag);
    }

    tag.textContent = `
@keyframes tickerScroll {
  from { transform: translateX(${containerW}px); }
  to   { transform: translateX(-${contentW}px); }
}
`;
  }, [dims]);

  const durationSec = useMemo(() => {
    const distance = dims.containerW + dims.contentW;
    const speed = Math.max(20, speedPxPerSec); // avoid absurdly slow/fast
    return distance > 0 ? distance / speed : 10;
  }, [dims, speedPxPerSec]);

  const bannerStyle = useMemo(() => {
    const bg = rgba(banner.backgroundColor, banner.backgroundOpacity);

    const shadow = banner.shadowEnabled
      ? `${banner.shadowX}px ${banner.shadowY}px ${banner.shadowBlur}px ${banner.shadowSpread}px ${rgba(
          banner.shadowColor,
          banner.shadowOpacity
        )}`
      : "none";

    const textureLayer = banner.textureUrl
      ? `linear-gradient(${rgba("#000000", 0)}, ${rgba("#000000", 0)}), url("${banner.textureUrl}")`
      : "none";

    return {
      backgroundColor: bg,
      backgroundImage: textureLayer,
      backgroundSize: "cover",
      backgroundRepeat: "repeat",
      boxShadow: shadow,
    } as React.CSSProperties;
  }, [banner]);

  const textCss = useMemo(() => {
    return {
      fontFamily: `"${textStyle.fontFamily}", system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif`,
      color: textStyle.textColor,
      fontWeight: textStyle.bold ? 700 : 400,
      fontStyle: textStyle.italic ? "italic" : "normal",
    } as React.CSSProperties;
  }, [textStyle]);

  return (
    <div className="tickerShell" style={bannerStyle}>
      <div className="tickerContainer" ref={containerRef}>
        {important && <div className="importantPill">IMPORTANT</div>}

        <div
          className="tickerScroller"
          style={{
            animationName: "tickerScroll",
            animationDuration: `${durationSec}s`,
          }}
        >
          <div className="tickerContent" ref={contentRef} style={textCss}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}

function loadState(): AppState {
  // URL mode: ?mode=ticker will hide editor UI (for OBS)
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const editorMode = mode !== "ticker";

  // localStorage for per-user persistence
  try {
    const raw = localStorage.getItem("newsTickerStateV1");
    if (!raw) return { ...DEFAULT_STATE, editorMode };
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      editorMode,
      banner: { ...DEFAULT_STATE.banner, ...(parsed.banner ?? {}) },
      normalText: { ...DEFAULT_STATE.normalText, ...(parsed.normalText ?? {}) },
      importantText: { ...DEFAULT_STATE.importantText, ...(parsed.importantText ?? {}) },
    };
  } catch {
    return { ...DEFAULT_STATE, editorMode };
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    // Persist editor changes (not mode)
    const { editorMode, ...persistable } = state;
    localStorage.setItem("newsTickerStateV1", JSON.stringify(persistable));
  }, [state]);

  const activeTextStyle = state.important ? state.importantText : state.normalText;

  return (
    <div className={state.editorMode ? "appGrid" : "appFull"}>
      {state.editorMode && (
        <div className="panel">
          <div className="panelHeader">
            <div>
              <div className="h1">News Ticker Builder</div>
              <div className="sub">
                OBS URL: add <code>?mode=ticker</code> to hide this panel
              </div>
            </div>

            <button
              className="btn"
              type="button"
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set("mode", "ticker");
                navigator.clipboard.writeText(url.toString());
                alert("Copied OBS ticker URL to clipboard.");
              }}
            >
              Copy OBS URL
            </button>
          </div>

          <div className="card">
            <div className="cardTitle">Content</div>

            <label className="row">
              <span>Important toggle</span>
              <button
                type="button"
                className={state.important ? "btn active" : "btn"}
                onClick={() => setState((s) => ({ ...s, important: !s.important }))}
              >
                {state.important ? "On" : "Off"}
              </button>
            </label>

            <label className="row">
              <span>Scroll speed (px/sec)</span>
              <input
                type="range"
                min={20}
                max={400}
                step={5}
                value={state.speedPxPerSec}
                onChange={(e) => setState((s) => ({ ...s, speedPxPerSec: Number(e.target.value) }))}
              />
            </label>
            <div className="hint">Higher = faster</div>

            <label className="stack">
              <span>Markdown text</span>
              <textarea
                value={state.markdownText}
                onChange={(e) => setState((s) => ({ ...s, markdownText: e.target.value }))}
                rows={6}
                placeholder="Type markdown…"
              />
            </label>
            <div className="hint">
              Supports basic markdown + GFM (e.g. <code>**bold**</code>, <code>*italic*</code>, lists).
            </div>
          </div>

          <BannerControls
            banner={state.banner}
            onChange={(banner) => setState((s) => ({ ...s, banner }))}
          />

          <TextStyleControls
            label="Default text style"
            style={state.normalText}
            onChange={(normalText) => setState((s) => ({ ...s, normalText }))}
          />

          <TextStyleControls
            label="Important text style"
            style={state.importantText}
            onChange={(importantText) => setState((s) => ({ ...s, importantText }))}
          />

          <div className="card">
            <div className="cardTitle">Tips</div>
            <ul className="bullets">
              <li>
                In OBS, use the URL with <code>?mode=ticker</code>.
              </li>
              <li>
                Want transparent background? Set background opacity to 0.
              </li>
              <li>
                Use a subtle texture URL (small seamless PNG) for a “broadcast” feel.
              </li>
            </ul>
          </div>
        </div>
      )}

      <div className="preview">
        <Ticker
          markdown={state.markdownText || "test test test"}
          speedPxPerSec={state.speedPxPerSec}
          banner={state.banner}
          textStyle={activeTextStyle}
          important={state.important}
        />
      </div>
    </div>
  );
}