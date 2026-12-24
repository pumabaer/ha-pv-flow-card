/*
 * PV Flow Card – one card for a whole PV system in Home Assistant.
 * No build step, no dependencies. Configure it in the UI editor.
 */
const VERSION = "2026.12.4";

/* ------------------------------------------------------------------ i18n */
const I18N = {
  de: {
    today: "Heute", day_yield: "Ertrag heute", of_forecast: "von {0} erwartet", autarky: "Autarkie",
    self_use: "Eigenverbrauch", saved_today: "Heute gespart", per_hour: "gerade {0}", home: "Haus", grid: "Netz",
    battery: "Speicher", import: "Bezug", export: "Einspeisung", idle: "ruht", charging: "lädt", discharging: "entlädt",
    rest: "Übriges", producers: "Erzeuger", history: "Letzte 24 Stunden", balance: "Tagesbilanz", forecast: "Prognose",
    savings: "Ersparnis", days: "Tage", months: "Monate", sun: "Sonne", sunrise: "Aufgang {0}", night: "Nacht",
    cover: "Sonne und Speicher decken {0} des Verbrauchs", from_grid: "Strom kommt aus dem Netz", surplus: "{0} Überschuss ins Netz",
    own: "Eigener Strom", consumption: "Verbrauch", charged: "Geladen", discharged: "Entladen", month: "Monat", total: "Gesamt",
    average: "Schnitt pro Tag", payback: "Amortisiert", days_left: "noch {0} Tage", limit: "Grenze", confirm_off: "Ausschalten?",
    confirm_on: "Einschalten?", on: "An", off: "Aus", no_data: "Noch keine Verlaufsdaten", setup: "Öffne den Editor und wähle deine Entitäten aus.",
    string: "Modul {0}", yield: "Ertrag", offline: "keine Daten",
  },
  en: {
    today: "Today", day_yield: "Yield today", of_forecast: "of {0} expected", autarky: "Self-sufficiency",
    self_use: "Self-consumption", saved_today: "Saved today", per_hour: "now {0}", home: "Home", grid: "Grid",
    battery: "Battery", import: "Import", export: "Export", idle: "idle", charging: "charging", discharging: "discharging",
    rest: "Other", producers: "Producers", history: "Last 24 hours", balance: "Today's balance", forecast: "Forecast",
    savings: "Savings", days: "Days", months: "Months", sun: "Sun", sunrise: "Sunrise {0}", night: "Night",
    cover: "Sun and battery cover {0} of consumption", from_grid: "Power comes from the grid", surplus: "{0} surplus to the grid",
    own: "Own power", consumption: "Consumption", charged: "Charged", discharged: "Discharged", month: "Month", total: "Total",
    average: "Daily average", payback: "Paid back", days_left: "{0} days left", limit: "Limit", confirm_off: "Turn off?",
    confirm_on: "Turn on?", on: "On", off: "Off", no_data: "No history yet", setup: "Open the editor and pick your entities.",
    string: "Panel {0}", yield: "Yield", offline: "no data",
  },
};

/* --------------------------------------------------------------- helpers */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = (v) => Math.round(v * 10) / 10;
const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
const P_TOWER = "M8.28,5.45L6.5,4.55L7.76,2H16.23L17.5,4.55L15.72,5.44L15,4H9L8.28,5.45M18.62,8H14.09L13.3,5H10.7L9.91,8H5.38L4.1,10.55L5.89,11.44L6.62,10H17.38L18.1,11.45L19.89,10.56L18.62,8M17.77,22H15.7L15.46,21.1L12,15.9L8.53,21.1L8.3,22H6.23L9.12,11H11.19L10.83,12.35L12,14.1L13.16,12.35L12.81,11H14.88L17.77,22M11.4,15L10.5,13.65L9.32,18.13L11.4,15M14.68,18.12L13.5,13.64L12.6,15L14.68,18.12Z";
const P_BOLT = "M11 15H6L13 1V9H18L11 23V15Z";

const collectEntities = (node, out = new Set()) => {
  if (typeof node === "string") { if (ENTITY.test(node)) out.add(node); }
  else if (Array.isArray(node)) node.forEach((n) => collectEntities(n, out));
  else if (node && typeof node === "object") Object.values(node).forEach((n) => collectEntities(n, out));
  return out;
};

/* Patch the live DOM instead of replacing it, so running animations keep going. */
const morph = (live, next) => {
  const a = [...live.childNodes], b = [...next.childNodes];
  b.forEach((n, i) => {
    const l = a[i];
    if (!l) return live.appendChild(n);
    if (l.nodeType !== n.nodeType || l.nodeName !== n.nodeName || (l.nodeType === 1 && l.getAttribute("data-k") !== n.getAttribute("data-k"))) return live.replaceChild(n, l);
    if (l.nodeType !== 1) { if (l.data !== n.data) l.data = n.data; return undefined; }
    if (l.hasAttribute("data-keep")) return undefined;
    for (const { name } of [...l.attributes]) if (!n.hasAttribute(name)) l.removeAttribute(name);
    for (const { name, value } of n.attributes) if (l.getAttribute(name) !== value) l.setAttribute(name, value);
    if (l.nodeName === "INPUT" && !l.matches(":active")) l.value = n.getAttribute("value");
    return morph(l, n);
  });
  a.slice(b.length).forEach((n) => n.remove());
};

/* ------------------------------------------------------------------ card */
/* Default places on the roof: up to three modules in one row, more in two. */
const grid = (l) => { const nc = Math.ceil(l.length / (l.length > 3 ? 2 : 1)); return l.map((_, i) => [i % nc, Math.floor(i / nc)]); };

const MAX_CONSUMERS = 10;

/* Flow dots: the more power, the smaller the gap between them. All dots move at the same pace. */
const dots = (w, gaps) => { const g = gaps[w >= 1000 ? 0 : w >= 300 ? 1 : w >= 100 ? 2 : 3]; return `--g:${g}px;--d:${g - 1}px;animation-duration:${(g / 18).toFixed(3)}s`; };

/* Field of a module in the roof plan: whole columns and rows from 0. */
const place = (q) => ({ x: Math.max(0, Math.round(+q.x || 0)), y: Math.max(0, Math.round(+q.y || 0)) });

class PvFlowCard extends HTMLElement {
  static getConfigElement() { return document.createElement("pv-flow-card-editor"); }
  static getStubConfig() { return { title: "Photovoltaik", theme: "dark" }; }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="pv"></div></ha-card>`;
    this._root = this.shadowRoot.querySelector(".pv");
    this._range = "days";
    this._stats = {};
    this._chart = null;
    this._root.addEventListener("click", (e) => this._onClick(e));
    this._root.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-mi],[data-act]") && e.target.nodeName !== "BUTTON") { e.preventDefault(); this._onClick(e); }
    });
    this._root.addEventListener("change", (e) => this._onSlide(e));
    this._root.addEventListener("input", (e) => {
      const out = e.target.closest(".slide")?.querySelector("output");
      if (out) out.textContent = this._num(+e.target.value, 0) + " W";
    });
    this._root.addEventListener("pointermove", (e) => this._onHover(e));
    this._root.addEventListener("pointerleave", () => this._hideTip());
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const list = (v) => (Array.isArray(v) ? v : []);
    this._config = {
      ...config,
      inverters: list(config.inverters).filter(Boolean),
      consumers: list(config.consumers).filter(Boolean),
      extras: list(config.extras).filter(Boolean),
      forecast: list(config.forecast).filter(Boolean),
      roof: list(config.roof).filter((r) => r?.entity),
    };
    this._ids = [...collectEntities(this._config), "sun.sun"];
    this._last = null;
    this._statsKey = null;
    if (this._hass) { this._loadStats(); this._render(); }
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (old && this._last && old.themes === hass.themes && old.locale === hass.locale && this._ids.every((id) => old.states[id] === hass.states[id])) return;
    this._loadStats();
    this._render();
  }

  getCardSize() { return 14; }
  getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }

  connectedCallback() {
    this._ro = new ResizeObserver(() => {
      const w = Math.round(this._root.clientWidth);
      const c = Math.round(this._root.querySelector(".chart")?.clientWidth || 0);
      if (w && (w !== this._w || c !== this._cw)) { this._w = w; this._cw = c; requestAnimationFrame(() => this._render()); }
    });
    this._ro.observe(this._root);
    this._timer = setInterval(() => { this._loadStats(true); this._render(); }, 300000);
    if (this._hass && this._config) { this._loadStats(true); this._render(); }
  }

  disconnectedCallback() { this._ro?.disconnect(); clearInterval(this._timer); clearTimeout(this._armTimer); }

  /* ---- values ---- */
  _t(key, ...a) {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").split("-")[0];
    return a.reduce((s, v, i) => s.replace(`{${i}}`, v), (I18N[lang] || I18N.en)[key]);
  }
  _lang() { return this._hass?.locale?.language || "en"; }
  _num(v, d = 0) {
    if (v == null || !Number.isFinite(v)) return "–";
    const f = this._hass?.locale?.number_format;
    const loc = f === "comma_decimal" ? "en-US" : f === "decimal_comma" ? "de" : f === "space_comma" ? "fr" : this._lang();
    return new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: f !== "none" }).format(Object.is(v, -0) ? 0 : v);
  }
  _st(id) { return id ? this._hass.states[id] : undefined; }
  _raw(id) {
    const s = this._st(id);
    const v = s ? parseFloat(s.state) : NaN;
    return Number.isFinite(v) ? v : null;
  }
  _unit(id) { return this._st(id)?.attributes?.unit_of_measurement || ""; }
  _power(id) {
    const v = this._raw(id);
    return v == null ? null : v * ({ kW: 1000, MW: 1e6 }[this._unit(id)] || 1);
  }
  _energy(id) {
    const v = this._raw(id);
    return v == null ? null : v * ({ Wh: 0.001, MWh: 1000 }[this._unit(id)] || 1);
  }
  _w2(v, small = true) {
    if (v == null) return `–`;
    const [n, u] = Math.abs(v) >= 10000 ? [this._num(v / 1000, 1), "kW"] : [this._num(Math.round(v), 0), "W"];
    return small ? `${n}<small>${u}</small>` : `${n} ${u}`;
  }
  _kwh(v, d = 1) { return v == null ? "–" : `${this._num(v, v >= 100 ? 0 : d)} kWh`; }
  _money(id, d = 2) { const v = this._raw(id); return v == null ? "–" : `${this._num(v, d)} ${esc(this._unit(id) || "€")}`; }
  _date(id) {
    const s = this._st(id)?.state;
    if (!s || ["unknown", "unavailable"].includes(s)) return null;
    let m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/);
    const d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : (m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)) ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    return d ? new Intl.DateTimeFormat(this._lang(), { day: "2-digit", month: "2-digit", year: "numeric" }).format(d) : esc(s);
  }
  _name(id, fallback) { return esc(fallback || this._st(id)?.attributes?.friendly_name || id || ""); }

  _model() {
    const c = this._config;
    const inv = c.inverters.map((i, n) => {
      const strings = (i.strings || []).map((id) => ({ id, p: this._power(id) }));
      const dc = strings.some((s) => s.p != null) ? strings.reduce((a, s) => a + (s.p || 0), 0) : null;
      const bp = this._power(i.battery_power);
      return {
        ...i, n, strings, dc, name: i.name || `${n + 1}`, p: this._power(i.power) ?? dc, temp: this._raw(i.temperature),
        soc: this._raw(i.battery_soc), bp: bp == null ? null : c.invert_battery ? -bp : bp, bt: this._raw(i.battery_temperature),
      };
    });
    const sum = (k) => (inv.some((i) => i[k] != null) ? inv.reduce((a, i) => a + (i[k] || 0), 0) : null);
    const pv = this._power(c.pv_power) ?? sum("dc") ?? sum("p");
    let grid = this._power(c.grid_power);
    if (grid != null && c.invert_grid) grid = -grid;
    let bat = this._power(c.battery_power);
    if (bat != null && c.invert_battery) bat = -bat;
    bat = bat ?? sum("bp"); // positive = discharging
    const home = this._power(c.home_power) ?? (pv != null || grid != null ? Math.max(0, (pv || 0) + (grid || 0) + (bat || 0)) : null);
    const withSoc = inv.filter((i) => i.soc != null);
    const cap = withSoc.reduce((a, i) => a + (+i.battery_capacity || 1), 0);
    const soc = this._raw(c.battery_soc) ?? (withSoc.length ? withSoc.reduce((a, i) => a + i.soc * (+i.battery_capacity || 1), 0) / cap : null);
    const autarky = this._raw(c.autarky) ?? (home ? clamp((1 - Math.max(0, grid || 0) / home) * 100, 0, 100) : null);
    const self = this._power(c.self_consumption) ?? (pv == null ? null : Math.max(0, pv - Math.max(0, -(grid || 0)) - Math.max(0, -(bat || 0))));
    return { inv, pv, grid, bat, home, soc, autarky, self, hasBat: soc != null || bat != null };
  }

  _sun() {
    const s = this._st("sun.sun");
    const now = Date.now(), day = 864e5;
    const rise = Date.parse(s?.attributes?.next_rising), set = Date.parse(s?.attributes?.next_setting);
    if (!s || !rise || !set) { const h = new Date().getHours() + new Date().getMinutes() / 60; return { up: h > 6 && h < 20, t: clamp((h - 6) / 14, 0, 1) }; }
    const up = s.state === "above_horizon";
    const r = rise > now ? rise - day : rise;
    return { up, t: up ? clamp((now - r) / (set - r), 0, 1) : 0, rise };
  }
  _time(ms) { return new Intl.DateTimeFormat(this._lang(), { hour: "2-digit", minute: "2-digit", timeZone: this._hass.locale?.time_zone === "server" ? this._hass.config?.time_zone : undefined }).format(ms); }

  /* ---- statistics ---- */
  async _loadStats(force) {
    if (!this._hass || !this._config) return;
    const c = this._config;
    const series = [c.pv_power, c.home_power, c.battery_power].filter(Boolean);
    const key = JSON.stringify([series, c.savings_total]);
    if (!force && key === this._statsKey) return;
    this._statsKey = key;
    const now = new Date(), start = new Date(now - 864e5);
    const ws = (msg) => this._hass.callWS(msg).catch(() => ({}));
    const get = (ids, period, from, types, units) => ws({ type: "recorder/statistics_during_period", start_time: from.toISOString(), end_time: now.toISOString(), statistic_ids: ids, period, types, ...(units && { units }) });
    const out = {};
    if (series.length) {
      const five = await get(series, "5minute", start, ["mean"], { power: "W" });
      const missing = [];
      for (const id of series) {
        if (five[id]?.length > 3) out[id] = five[id].filter((p) => p.mean != null).map((p) => [(+new Date(p.start) + +new Date(p.end)) / 2, p.mean]);
        else missing.push(id);
      }
      if (missing.length) {
        const hist = await ws({ type: "history/history_during_period", start_time: start.toISOString(), end_time: now.toISOString(), entity_ids: missing, minimal_response: true, no_attributes: true, significant_changes_only: false });
        for (const id of missing) out[id] = this._bin(hist[id] || [], +start, +now, { kW: 1000 }[this._unit(id)] || 1);
      }
    }
    const res = { series: out };
    if (c.savings_total) {
      const d0 = new Date(now); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - 9);
      const m0 = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      const [d, m] = await Promise.all([get([c.savings_total], "day", d0, ["change"]), get([c.savings_total], "month", m0, ["change"])]);
      const conv = (r) => (r[c.savings_total] || []).map((p) => ({ t: +new Date(p.start), v: p.change || 0 }));
      res.days = conv(d); res.months = conv(m);
    }
    if (key !== this._statsKey) return;
    this._stats = res;
    this._render();
  }

  /* Time-weighted 10-minute means from raw state changes. */
  _bin(rows, from, to, f) {
    const step = 6e5, pts = [];
    const ev = rows.map((r) => [Math.max(from, (r.lu ?? r.lc) * 1000), parseFloat(r.s) * f]);
    for (let t = from, i = 0; t < to; t += step) {
      const end = Math.min(t + step, to);
      let acc = 0, dur = 0;
      while (i < ev.length && (ev[i + 1]?.[0] ?? Infinity) <= t) i++;
      for (let j = i; j < ev.length && ev[j][0] < end; j++) {
        const d = Math.min(ev[j + 1]?.[0] ?? end, end) - Math.max(ev[j][0], t);
        if (Number.isFinite(ev[j][1]) && d > 0) { acc += ev[j][1] * d; dur += d; }
      }
      if (dur) pts.push([t + step / 2, acc / dur]);
    }
    return pts;
  }

  /* ---- rendering ---- */
  _render() {
    if (!this._hass || !this._config) return;
    const c = this._config, m = this._model(), show = (k) => c[`show_${k}`] !== false;
    this._last = m;
    this._w = Math.round(this._root.clientWidth) || this._w || 800;
    const dark = c.theme !== "auto" || !!this._hass.themes?.darkMode;
    const empty = m.pv == null && m.home == null && m.grid == null && !m.inv.length;
    const html = empty
      ? `<div class="empty"><ha-icon icon="mdi:solar-power-variant"></ha-icon><b>${esc(c.title || "PV Flow Card")}</b><span>${this._t("setup")}</span></div>`
      : [
        this._header(m), this._scene(m, dark), show("kpis") ? this._kpis(m) : "",
        show("inverters") && m.inv.length ? this._inverters(m) : "",
        `<div class="cols a">${show("history") ? this._history() : ""}${show("balance") ? this._balance() : ""}</div>`,
        `<div class="cols b">${show("forecast") && c.forecast.length ? this._forecast() : ""}${show("savings") ? this._savings() : ""}</div>`,
      ].map((h, i) => `<section data-k="s${i}">${h}</section>`).join("");
    const next = document.createElement("div");
    next.innerHTML = html;
    this._root.className = `pv ${dark ? "dark" : "light"} ${c.theme === "auto" ? "auto" : ""} ${this._w < 560 ? "narrow" : this._w < 860 ? "mid" : "wide"}`;
    morph(this._root, next);
  }

  _mi(id) { return id && this._st(id) ? ` data-mi="${esc(id)}" role="button" tabindex="0"` : ""; }

  _header(m) {
    const c = this._config, sun = this._sun();
    const status = m.grid != null && m.grid < -25 ? this._t("surplus", this._w2(-m.grid, false))
      : m.autarky != null && m.autarky >= 1 ? this._t("cover", this._num(m.autarky, 0) + " %")
      : this._t("from_grid");
    const chips = c.extras.map((x) => {
      const id = typeof x === "string" ? x : x.entity;
      if (!id) return "";
      const v = this._raw(id), st = this._st(id);
      const txt = v == null ? esc(st?.state ?? "–") : `${this._num(v, Math.abs(v) < 100 && !Number.isInteger(v) ? 1 : 0)} ${esc(this._unit(id))}`;
      return `<span class="chip"${this._mi(id)}><ha-icon icon="${esc(x.icon || st?.attributes?.icon || "mdi:thermometer")}"></ha-icon>${this._name(id, x.name)} <b>${txt}</b></span>`;
    }).join("");
    return `<div class="hd"><div><h2>${esc(c.title || "Photovoltaik")}</h2><p>${sun.up ? "" : this._t("night") + " · "}${status}</p></div><div class="chips">${chips}</div></div>`;
  }

  _scene(m, dark) {
    const c = this._config, narrow = this._w < 560, sun = this._sun();
    const W = narrow ? 400 : 900, H = 392, cx = W / 2, k = narrow ? 0.78 : 1, gx = narrow ? 54 : 130, bx = W - gx, y = 270;
    const max = +c.pv_max || 3000, load = clamp((m.pv || 0) / max, 0, 1), on = (v) => Math.abs(v || 0) >= 5;
    const arc = narrow ? 105 : 250, sx = sun.up ? cx - (c.invert_sun ? -1 : 1) * arc * Math.cos(Math.PI * sun.t) : cx + arc * 0.55, sy = sun.up ? 152 - 96 * Math.sin(Math.PI * sun.t) : 76;
    const flow = (d, v, col, rev) => {
      if (!on(v)) return `<path d="${d}" class="trk"/><path d="${d}" class="none"/>`;
      const a = Math.abs(v);
      return `<path d="${d}" class="trk"/><path d="${d}" class="fl${rev ? " rev" : ""}" style="${dots(a, [10, 15, 25, 40])};stroke:var(--${col});stroke-width:${r1(3 + clamp(a / max, 0, 1) * 3)}"/>`;
    };
    // Roof: one panel per module. Pale orange at low power, rich yellow from 60 % of its maximum.
    const mods = m.inv.flatMap((i) => (i.strings.length ? i.strings.map((s) => ({ v: s.p, max: +i.string_max || 500, id: s.id })) : [{ v: i.p, max: +i.max_power || 800, id: i.power }]));
    const rt = 172, rb = 240, half = (v) => (66 + 32 * v) * k; // half roof width at height v (0 top, 1 bottom)
    const pt = (u, v) => `${r1(cx + (u * 2 - 1) * half(v))},${r1(rt + (rb - rt) * v)}`;
    // With a roof plan every module sits in its own field (column x, row y) and all other fields stay empty.
    const plan = c.roof.map((q) => ({ v: this._power(q.entity), max: 500, ...mods.find((o) => o.id === q.entity), id: q.entity, ...place(q) }));
    const auto = (mods.length ? mods.slice(0, 24) : Array(6).fill({ v: m.pv, max }));
    const cells = plan.length ? plan : grid(auto).map(([x, y], i) => ({ ...auto[i], x, y }));
    const nc = Math.max(...cells.map((q) => q.x + 1), plan.length ? +c.roof_columns || 0 : 0), rows = Math.max(...cells.map((q) => q.y + 1), plan.length ? +c.roof_rows || 0 : 0);
    const panels = cells.map((p) => {
      const col = p.x, row = p.y, gu = 0.012, gv = 0.09 / Math.max(2, rows);
      const u0 = 0.05 + (col / nc) * 0.9 + gu, u1 = 0.05 + ((col + 1) / nc) * 0.9 - gu, v0 = 0.08 + (row / rows) * 0.84 + gv, v1 = 0.08 + ((row + 1) / rows) * 0.84 - gv;
      const f = clamp((p.v || 0) / p.max, 0, 1), g = Math.min(1, f / 0.6);
      return `<g${this._mi(p.id)}><polygon points="${pt(u0, v0)} ${pt(u1, v0)} ${pt(u1, v1)} ${pt(u0, v1)}" class="cell"/><polygon points="${pt(u0, v0)} ${pt(u1, v0)} ${pt(u1, v1)} ${pt(u0, v1)}" class="lit" style="opacity:${f > 0.01 ? Math.min(1, 0.42 + g * 0.75).toFixed(2) : 0};fill:color-mix(in oklab,var(--sun) ${Math.round(g * 100)}%,var(--dim))"/></g>`;
    }).join("");
    const low = sun.up && Math.abs(sx - cx) > arc * 0.5; // low sun: keep the label clear of the ray
    const right = sun.up && (sx <= cx) !== (low && !narrow), ly = sun.up && !low ? 26 : 4, lx = right ? sx + 40 : sx - 40, anchor = right ? "start" : "end";
    const stars = sun.up ? "" : [[0.08, 40], [0.17, 92], [0.26, 34], [0.36, 78], [0.45, 30], [0.56, 112], [0.79, 38], [0.86, 96], [0.94, 52]].map(([u, v], i) => `<circle cx="${r1(u * W)}" cy="${v}" r="${i % 3 ? 1.1 : 1.7}" class="star" style="animation-delay:${i * 0.4}s"/>`).join("");
    const chg = (m.bat || 0) < 0, soc = m.soc == null ? null : clamp(m.soc, 0, 100);
    const wall = 76 * k, bw = 58, bh = 88, by = y - bh / 2 + 4;
    const socCol = soc == null ? "mut" : soc <= 10 ? "bad" : "bat";
    const cons = this._consumers(m), n = cons.length, pct = (i) => ((i + 0.5) / n) * W;
    const branches = cons.map((q, i) => {
      const x = r1(pct(i)), mid = 368, rad = Math.min(10, Math.abs(x - cx) / 2), dir = Math.sign(x - cx);
      const d = Math.abs(x - cx) < 2 ? `M${cx} 345 V${H}` : `M${cx} 345 V${mid - rad} Q${cx} ${mid} ${cx + dir * rad} ${mid} H${x - dir * rad} Q${x} ${mid} ${x} ${mid + rad} V${H}`;
      // Gaps double from step to step and idle lines keep running unseen, so dots coincide where lines share a stretch.
      return `<path d="${d}" class="trk"/><path d="${d}" class="fl" style="${dots(Math.abs(q.p || 0), [10, 20, 40, 80])};stroke:${on(q.p) ? "var(--home)" : "none"};stroke-width:4"/>`;
    }).join("");
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(this._t("sun"))} ${this._w2(m.pv, false)}, ${esc(this._t("home"))} ${this._w2(m.home, false)}, ${esc(this._t("grid"))} ${this._w2(m.grid, false)}">
      <defs>
        <radialGradient id="glow"><stop offset="0" stop-color="var(--sun)" stop-opacity=".55"/><stop offset=".35" stop-color="var(--sun)" stop-opacity=".16"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient>
        <linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ground)" stop-opacity=".9"/><stop offset="1" stop-color="var(--ground)" stop-opacity="0"/></linearGradient>
        <clipPath id="bc"><rect x="${bx - bw / 2 + 5}" y="${by + 5}" width="${bw - 10}" height="${bh - 10}" rx="7"/></clipPath>
      </defs>
      ${stars}
      <path d="M0 322 C ${W * 0.2} 296, ${W * 0.34} 330, ${cx} 326 S ${W * 0.82} 298, ${W} 320 V${H} H0 Z" fill="url(#gnd)"/>
      <path d="M${cx - arc} 152 A ${arc} 96 0 0 1 ${cx + arc} 152" class="arc" style="opacity:${sun.up ? 1 : 0}"/>
      <g data-k="${sun.up ? "sun" : "moon"}"${this._mi(c.pv_power)}>${sun.up
        ? `<circle cx="${r1(sx)}" cy="${r1(sy)}" r="${r1(60 + load * 90)}" fill="url(#glow)"/>${on(m.pv) ? flow(`M${r1(sx)} ${r1(sy + 30)} L${cx} ${rt + 22}`, m.pv, "sun") : ""}<circle cx="${r1(sx)}" cy="${r1(sy)}" r="24" fill="var(--sun)"/>`
        : `<path d="M${sx + 8} ${sy - 24} a24 24 0 1 0 16 34 a19 19 0 0 1 -16 -34 Z" fill="var(--moon)"/>`}
        <text x="${r1(lx)}" y="${r1(sy + ly)}" text-anchor="${anchor}" class="big">${this._w2(m.pv, false)}</text>
        <text x="${r1(lx)}" y="${r1(sy + ly + 19)}" text-anchor="${anchor}" class="cap">${sun.up || !sun.rise ? this._t("sun") : this._t("sunrise", this._time(sun.rise))}</text>
      </g>
      ${flow(`M${gx + 42} ${y} H${cx - wall - 4}`, m.grid, (m.grid || 0) < 0 ? "exp" : "grid", (m.grid || 0) < 0)}
      ${m.hasBat ? flow(`M${cx + wall + 4} ${y} H${bx - bw / 2 - 8}`, m.bat, "bat", !chg) : ""}
      ${branches}
      <g${this._mi(c.home_power)}>
        <rect x="${cx - wall}" y="236" width="${wall * 2}" height="109" rx="10" class="house"/>
        <polygon points="${cx - 104 * k},244 ${cx - 70 * k},165 ${cx + 70 * k},165 ${cx + 104 * k},244" class="roof"/>
        <text x="${cx}" y="298" text-anchor="middle" class="big">${this._w2(m.home, false)}</text>
        <text x="${cx}" y="318" text-anchor="middle" class="cap">${this._t("home")}</text>
      </g>
      ${panels}
      <g${this._mi(c.grid_power)}>
        <circle cx="${gx}" cy="${y}" r="36" class="node" style="stroke:var(--${on(m.grid) ? (m.grid < 0 ? "exp" : "grid") : "line"})"/>
        <path d="${P_TOWER}" transform="translate(${gx - 21} ${y - 21}) scale(1.75)" class="ico"/>
        <text x="${gx}" y="${y + 62}" text-anchor="middle" class="big">${this._w2(m.grid == null ? null : Math.abs(m.grid), false)}</text>
        <text x="${gx}" y="${y - 50}" text-anchor="middle" class="cap">${on(m.grid) ? this._t(m.grid < 0 ? "export" : "import") : this._t("grid")}</text>
      </g>
      ${m.hasBat ? `<g${this._mi(c.battery_soc || c.battery_power || m.inv.find((i) => i.battery_soc)?.battery_soc)}>
        <rect x="${bx - 11}" y="${by - 6}" width="22" height="8" rx="3" class="cap2"/>
        <rect x="${bx - bw / 2}" y="${by}" width="${bw}" height="${bh}" rx="12" class="node" style="stroke:var(--${on(m.bat) ? "bat" : "line"})"/>
        ${soc == null ? "" : `<g clip-path="url(#bc)"><rect x="${bx - bw / 2}" y="${r1(by + 5 + (bh - 10) * (1 - soc / 100))}" width="${bw}" height="${bh}" style="fill:var(--${socCol})"/></g>`}
        ${on(m.bat) ? `<path d="${P_BOLT}" transform="translate(${bx - 9} ${by + 12}) scale(.75)" class="ico"/>` : `<path d="M0 0"/>`}
        <text x="${bx}" y="${by + 58}" text-anchor="middle" class="soc">${soc == null ? "–" : this._num(soc, 0) + " %"}</text>
        <text x="${bx}" y="${y + 70}" text-anchor="middle" class="big">${this._w2(m.bat == null ? null : Math.abs(m.bat), false)}</text>
        <text x="${bx}" y="${y - 54}" text-anchor="middle" class="cap">${this._t("battery")} ${on(m.bat) ? this._t(chg ? "charging" : "discharging") : ""}</text>
      </g>` : ""}
    </svg>`;
    const row = n ? `<div class="cons" style="grid-template-columns:repeat(${n},1fr)">${cons.map((q) => `<div class="con ${on(q.p) ? "" : "dim"}"${this._mi(q.id)}><ha-icon icon="${esc(q.icon)}"></ha-icon><span><b>${this._w2(q.p, false)}</b><i>${q.name}</i></span></div>`).join("")}</div>` : "";
    return `<div class="scene">${svg}${row}</div>`;
  }

  /* The three largest consumers right now, highest first; everything else is part of the last tile. */
  _consumers(m) {
    const list = this._config.consumers.filter((x) => x.entity).slice(0, MAX_CONSUMERS).map((x) => ({ id: x.entity, p: this._power(x.entity), icon: x.icon || this._st(x.entity)?.attributes?.icon || "mdi:power-plug", name: this._name(x.entity, x.name) })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1)).slice(0, 3);
    if (list.length && m.home != null) list.push({ p: Math.max(0, m.home - list.reduce((a, x) => a + (x.p || 0), 0)), icon: "mdi:dots-horizontal", name: this._t("rest") });
    return list;
  }

  _kpis(m) {
    const c = this._config, e = this._energy(c.day_pv), f = this._energy(c.forecast[0]);
    const tile = (id, label, val, sub, pct, col) => `<div class="kpi"${this._mi(id)}><span>${label}</span><b>${val}</b>${pct == null ? "" : `<div class="bar"><i style="width:${r1(clamp(pct, 0, 100))}%;background:var(--${col})"></i></div>`}<em>${sub || ""}</em></div>`;
    const small = (s) => s.replace(/ (\S+)$/, "<small>$1</small>");
    return `<div class="kpis">${[
      c.day_pv && tile(c.day_pv, this._t("day_yield"), small(this._kwh(e)), f ? this._t("of_forecast", this._kwh(f)) : "", f ? (e / f) * 100 : null, "pvc"),
      m.autarky != null && tile(c.autarky, this._t("autarky"), `${this._num(m.autarky, 0)}<small>%</small>`, "", m.autarky, "ok"),
      m.self != null && tile(c.self_consumption, this._t("self_use"), this._w2(m.self), "", (m.self / (+c.pv_max || 3000)) * 100, "home"),
      c.savings_day && tile(c.savings_day, this._t("saved_today"), small(this._money(c.savings_day)), c.savings_rate ? this._t("per_hour", this._money(c.savings_rate)) : ""),
    ].filter(Boolean).join("")}</div>`;
  }

  _temp(v, id) {
    if (v == null) return "";
    const s = v >= 50 ? "bad" : v >= 30 ? "warn" : "ok";
    return `<span class="tmp"${this._mi(id)}><ha-icon icon="${s === "bad" ? "mdi:thermometer-alert" : "mdi:thermometer"}" style="color:var(--${s})"></ha-icon>${this._num(v, 0)} °C</span>`;
  }

  _inverters(m) {
    const line = (label, pct, col, val, id) => `<div class="ln"${this._mi(id)}><span>${label}</span><div class="bar"><i style="width:${r1(clamp(pct || 0, 0, 100))}%;background:var(--${col})"></i></div><b>${val}</b></div>`;
    const names = Object.fromEntries(this._config.roof.filter((q) => q.name).map((q) => [q.entity, esc(q.name)]));
    return `<h3>${this._t("producers")}</h3><div class="invs${Object.keys(names).length ? " named" : ""}">${m.inv.map((i) => {
      const sw = this._st(i.switch), lim = this._st(i.limit), key = `sw${i.n}`;
      const strings = i.strings.map((s, j) => line(names[s.id] || (i.strings.length > 1 ? this._t("string", j + 1) : this._t("string", "").trim()), ((s.p || 0) / (+i.string_max || 500)) * 100, "pvc", this._w2(s.p, false), s.id)).join("");
      const state = i.bp == null || Math.abs(i.bp) < 5 ? this._t("idle") : `${this._t(i.bp < 0 ? "charging" : "discharging")} ${this._w2(Math.abs(i.bp), false)}`;
      const bat = i.soc == null ? "" : `<div class="ib">${line(this._t("battery"), i.soc, i.soc <= 10 ? "bad" : "bat", `${this._num(i.soc, 0)} %`, i.battery_soc)}<div class="sub"><span${this._mi(i.battery_power)}>${state}</span>${this._temp(i.bt, i.battery_temperature)}</div></div>`;
      const isOn = sw?.state === "on", avail = sw && !["unavailable", "unknown"].includes(sw.state);
      const swBtn = sw ? `<button class="pill ${isOn ? "on" : ""} ${this._arm === key ? "arm" : ""}" data-act="switch" data-id="${esc(i.switch)}" data-key="${key}" ${avail ? "" : "disabled"}><ha-icon icon="mdi:power"></ha-icon>${this._arm === key ? this._t(isOn ? "confirm_off" : "confirm_on") : avail ? this._t(isOn ? "on" : "off") : this._t("offline")}</button>` : "";
      const lv = this._raw(i.limit), open = this._open === i.n;
      const limBtn = lim ? `<button class="pill" data-act="limit" data-n="${i.n}" aria-expanded="${open}"><ha-icon icon="mdi:speedometer"></ha-icon>${this._t("limit")} ${lv == null ? "–" : this._w2(lv, false)}</button>` : "";
      const a = lim?.attributes || {};
      const slide = lim && open ? `<div class="slide" data-k="sl${i.n}"><input type="range" aria-label="${this._t("limit")} ${esc(i.name)}" data-id="${esc(i.limit)}" min="${+a.min || 0}" max="${+a.max || 1000}" step="${+a.step || 10}" value="${lv ?? 0}"><output>${this._w2(lv, false)}</output></div>` : "";
      return `<div class="inv"><div class="ih"><span>${esc(i.name)}</span>${this._temp(i.temp, i.temperature)}</div><div class="ip"${this._mi(i.power)}>${this._w2(i.p)}</div>${strings}${bat}${swBtn || limBtn ? `<div class="ctl">${swBtn}${limBtn}</div>` : ""}${slide}</div>`;
    }).join("")}</div>`;
  }

  _series() {
    const c = this._config, s = this._stats.series || {};
    return [[c.pv_power, "sun", "pvc"], [c.home_power, "home", "home"], [c.battery_power, "battery", "bat"]]
      .filter(([id]) => id).map(([id, label, col]) => ({ id, col, label: this._t(label), pts: (s[id] || []).map(([t, v]) => [t, col === "bat" && c.invert_battery ? -v : v]) }));
  }

  _history() {
    const all = this._series(), W = this._cw || Math.max(280, this._w - 32), H = this._w >= 860 ? 256 : 210, L = 44, R = 10, T = 10, B = 24;
    const pts = all.flatMap((s) => s.pts), legend = `<div class="lg">${all.map((s) => `<span${this._mi(s.id)}><i style="background:var(--${s.col})"></i>${s.label}</span>`).join("")}</div>`;
    const head = `<div class="ch"><h3>${this._t("history")}</h3>${legend}</div>`;
    if (!pts.length) { this._chart = null; return `<div class="box">${head}<div class="chart none">${this._t("no_data")}</div></div>`; }
    const t1 = Date.now(), t0 = t1 - 864e5, hi0 = Math.max(100, ...pts.map((p) => p[1])), lo0 = Math.min(0, ...pts.map((p) => p[1]));
    const step = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find((s) => (hi0 - lo0) / s <= 5) || 1e5;
    const hi = Math.ceil(hi0 / step) * step, lo = lo0 < -step * 0.05 ? Math.floor(lo0 / step) * step : 0;
    const x = (t) => r1(L + ((t - t0) / 864e5) * (W - L - R)), y = (v) => r1(T + ((hi - v) / (hi - lo)) * (H - T - B));
    let grid = "";
    for (let v = lo; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? "zero" : "gl"}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${this._num(v, 0)}</text>`;
    const h0 = new Date(t0); h0.setMinutes(0, 0, 0);
    for (let i = 0; i < 26; i++) { const d = new Date(+h0 + i * 36e5); if (d.getHours() % (W < 420 ? 6 : 4) === 0 && d >= t0 && x(+d) < W - R - 12 && x(+d) > L + 8) grid += `<text x="${x(+d)}" y="${H - 6}" text-anchor="middle">${this._time(+d)}</text>`; }
    // Break the line where data is missing for more than 40 minutes.
    const seg = (p) => p.reduce((a, q) => { const l = a[a.length - 1]; if (l && q[0] - l[l.length - 1][0] < 24e5) l.push(q); else a.push([q]); return a; }, []);
    const path = (p) => "M" + p.map((q) => `${x(q[0])} ${y(q[1])}`).join("L");
    const lines = all.map((s) => { const g = seg(s.pts); return (s.col === "pvc" ? `<path d="${g.map((p) => `${path(p)}L${x(p[p.length - 1][0])} ${y(0)}L${x(p[0][0])} ${y(0)}Z`).join("")}" fill="var(--pvc)" opacity=".16"/>` : "") + `<path d="${g.map(path).join("")}" class="ser" style="stroke:var(--${s.col})"/>`; }).join("");
    this._chart = { all, x, y, t0, L, R, W, H, T, B };
    return `<div class="box">${head}<div class="chart"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${this._t("history")}"><g>${grid}</g>${lines}<g data-keep class="xh"></g></svg><div data-keep class="tip"></div></div></div>`;
  }

  _onHover(e) {
    const el = e.composedPath().find((n) => n.classList?.contains("chart"));
    const ch = this._chart;
    if (!el || !ch) return this._hideTip();
    const box = el.getBoundingClientRect(), px = e.clientX - box.left;
    if (px < ch.L || px > ch.W - ch.R) return this._hideTip();
    const t = ch.t0 + ((px - ch.L) / (ch.W - ch.L - ch.R)) * 864e5;
    const near = ch.all.map((s) => ({ s, p: s.pts.reduce((a, q) => (!a || Math.abs(q[0] - t) < Math.abs(a[0] - t) ? q : a), null) })).filter((n) => n.p && Math.abs(n.p[0] - t) < 24e5);
    if (!near.length) return this._hideTip();
    el.querySelector(".xh").innerHTML = `<line x1="${r1(px)}" x2="${r1(px)}" y1="${ch.T}" y2="${ch.H - ch.B}" class="cross"/>${near.map((n) => `<circle cx="${ch.x(n.p[0])}" cy="${ch.y(n.p[1])}" r="4.5" class="dot" style="fill:var(--${n.s.col})"/>`).join("")}`;
    const tip = el.querySelector(".tip");
    tip.innerHTML = `<b>${this._time(near[0].p[0])}</b>${near.map((n) => `<span><i style="background:var(--${n.s.col})"></i>${n.s.label}<em>${this._w2(n.p[1], false)}</em></span>`).join("")}`;
    tip.style.cssText = `opacity:1;${px > ch.W / 2 ? `right:${r1(ch.W - px + 12)}px` : `left:${r1(px + 12)}px`}`;
    return undefined;
  }
  _hideTip() {
    const x = this._root.querySelector(".xh"), t = this._root.querySelector(".tip");
    if (x) x.innerHTML = "";
    if (t) t.style.cssText = "opacity:0";
  }

  _balance() {
    const c = this._config, imp = this._energy(c.day_import), exp = this._energy(c.day_export), home = this._energy(c.day_home);
    let own = home != null && imp != null ? home - imp : null;
    // Meters for import and consumption drift apart a little; on dark days that swallows the small own share, so use the PV balance.
    if (own != null && own <= 0) own = Math.max(0, (this._energy(c.day_pv) || 0) - (exp || 0) - (this._energy(c.day_charge) || 0) + (this._energy(c.day_discharge) || 0));
    const tot = (own || 0) + (imp || 0);
    const row = (id, icon, label, v) => (id ? `<div class="rw"${this._mi(id)}><ha-icon icon="${icon}"></ha-icon><span>${label}</span><b>${this._kwh(v, 1)}</b></div>` : "");
    const split = own != null && tot > 0 ? `<div class="split"><i style="flex:${r1((own / tot) * 100)};background:var(--ok)"></i><i style="flex:${r1((imp / tot) * 100)};background:var(--grid)"></i></div>
      <div class="lg two"><span><i style="background:var(--ok)"></i>${this._t("own")} <b>${this._kwh(own)}</b></span><span${this._mi(c.day_import)}><i style="background:var(--grid)"></i>${this._t("grid")} <b>${this._kwh(imp)}</b></span></div>` : "";
    const rows = [
      row(c.day_home, "mdi:home-lightning-bolt", this._t("consumption"), home),
      split ? "" : row(c.day_import, "mdi:transmission-tower-import", this._t("import"), imp),
      row(c.day_export, "mdi:transmission-tower-export", this._t("export"), exp),
      row(c.day_charge, "mdi:battery-arrow-up", this._t("charged"), this._energy(c.day_charge)),
      row(c.day_discharge, "mdi:battery-arrow-down", this._t("discharged"), this._energy(c.day_discharge)),
      row(c.month_pv, "mdi:calendar-month", `${this._t("yield")} ${this._t("month")}`, this._energy(c.month_pv)),
      row(c.total_pv, "mdi:sigma", `${this._t("yield")} ${this._t("total")}`, this._energy(c.total_pv)),
    ].join("");
    return rows ? `<div class="box"><h3>${this._t("balance")}</h3>${split}${rows}</div>` : "";
  }

  _bars(items, col) {
    const max = Math.max(...items.map((i) => i.v || 0), 0.01);
    return `<div class="bars">${items.map((i) => `<div class="bc"${this._mi(i.id)} title="${esc(i.title || "")}"><b>${i.label}</b><div class="bt"><i style="height:${r1(clamp((i.v || 0) / max, 0, 1) * 100)}%;background:var(--${col});opacity:${i.done == null ? 1 : 0.38}"></i>${i.done == null ? "" : `<i class="dn" style="height:${r1(clamp(i.done / max, 0, 1) * 100)}%;background:var(--${col})"></i>`}</div><span class="${i.now ? "now" : ""}">${i.cap}</span></div>`).join("")}</div>`;
  }

  _forecast() {
    const c = this._config, wd = new Intl.DateTimeFormat(this._lang(), { weekday: "short" }), done = this._energy(c.day_pv);
    const items = c.forecast.slice(0, 7).map((id, i) => {
      const d = new Date(); d.setDate(d.getDate() + i);
      const v = this._energy(id);
      return { id, v, label: this._num(v, 1), cap: i ? wd.format(d) : this._t("today"), now: !i, done: i || done == null ? null : done, title: this._kwh(v, 2) };
    });
    return `<div class="box"><div class="ch"><h3>${this._t("forecast")}</h3><small class="un">kWh</small></div>${this._bars(items, "pvc")}</div>`;
  }

  _savings() {
    const c = this._config;
    if (!["savings_total", "savings_month", "payback"].some((k) => c[k])) return "";
    const pay = this._raw(c.payback), left = this._raw(c.payback_days), date = this._date(c.payback_date);
    const src = this._stats[this._range] || [], mon = this._range === "months";
    const f = new Intl.DateTimeFormat(this._lang(), mon ? { month: "short" } : { day: "numeric" });
    const items = src.map((p, i) => ({ v: Math.max(0, p.v), label: this._num(p.v, p.v >= 10 ? 0 : 1), cap: f.format(p.t), now: i === src.length - 1, title: `${this._num(p.v, 2)} ${this._unit(c.savings_total)}` }));
    const st = (id, label) => (id ? `<div${this._mi(id)}><span>${label}</span><b>${this._money(id)}</b></div>` : "");
    return `<div class="box"><div class="ch"><h3>${this._t("savings")}</h3>${c.savings_total ? `<div class="seg">${["days", "months"].map((r) => `<button data-act="range" data-r="${r}" aria-pressed="${this._range === r}">${this._t(r)}</button>`).join("")}</div>` : ""}</div>
      <div class="sv">${st(c.savings_total, this._t("total"))}${st(c.savings_month, this._t("month"))}${st(c.savings_average, this._t("average"))}</div>
      ${items.length ? this._bars(items, "ok") : ""}
      ${pay == null ? "" : `<div class="pay"${this._mi(c.payback)}><div><span>${this._t("payback")} <b>${this._num(pay, 1)} %</b></span><span>${[left == null ? "" : this._t("days_left", this._num(left, 0)), date].filter(Boolean).join(" · ")}</span></div><div class="bar"><i style="width:${r1(clamp(pay, 0, 100))}%;background:var(--ok)"></i></div></div>`}</div>`;
  }

  /* ---- interaction ---- */
  _onClick(e) {
    const act = e.target.closest("[data-act]");
    if (act) {
      const { act: a, id, key, n, r } = act.dataset;
      if (a === "range") this._range = r;
      if (a === "limit") this._open = this._open === +n ? null : +n;
      if (a === "switch") {
        clearTimeout(this._armTimer);
        if (this._arm === key) { this._arm = null; this._hass.callService("homeassistant", "toggle", { entity_id: id }); }
        else { this._arm = key; this._armTimer = setTimeout(() => { this._arm = null; this._render(); }, 4000); }
      }
      return this._render();
    }
    const mi = e.target.closest("[data-mi]");
    if (mi) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: mi.dataset.mi } }));
    return undefined;
  }
  _onSlide(e) {
    const id = e.target.dataset?.id;
    if (e.target.type === "range" && id) this._hass.callService(id.split(".")[0], "set_value", { entity_id: id, value: +e.target.value });
  }
}

const CSS = `
:host{display:block}
ha-card{overflow:hidden;container-type:inline-size}
.pv{--sun:#fbbf24;--dim:#f59a52;--pvc:#d18f00;--home:#3f86ee;--bat:#0f9f6e;--grid:#b45fd0;--exp:#d18f00;--ok:#0f9f6e;--warn:#fab219;--bad:#e5484d;
 --tx:#e8edf6;--tx2:#a3afc4;--mut:#7c8aa3;--line:rgba(148,163,184,.28);--box:rgba(255,255,255,.04);--bd:rgba(255,255,255,.07);--trk:rgba(148,163,184,.16);
 --node:#101a2e;--ground:#1b2a45;--moon:#cbd5e1;--cell:#1d3a6b;--roof:#22304d;--srf:#0e1526;
 padding:18px;color:var(--tx);background:radial-gradient(120% 70% at 50% 0%,#1f2d4d 0%,#0e1526 58%,#0a0f1c 100%);font-family:var(--ha-font-family-body,Roboto,Inter,system-ui,sans-serif);font-size:14px;line-height:1.35}
.pv.auto{--tx:var(--primary-text-color);--tx2:var(--secondary-text-color);--mut:var(--secondary-text-color);background:none}
.pv.light{--sun:#f5a800;--dim:#ee8a3c;--pvc:#c98500;--home:#2a78d6;--bat:#0b9a68;--grid:#9a4fc0;--exp:#c98500;--ok:#0b9a68;--warn:#c77700;--bad:#d03b3b;--line:rgba(30,41,59,.2);--box:rgba(30,41,59,.035);--bd:rgba(30,41,59,.08);--trk:rgba(30,41,59,.1);--node:#fff;--ground:#dbe7d9;--moon:#94a3b8;--cell:#34507f;--roof:#8b98ad;--srf:#fff}
section{margin-top:16px}section:first-child,section:empty{margin-top:0}
h2{margin:0;font-size:20px;font-weight:600;letter-spacing:-.01em}h3{margin:0 0 10px;font-size:14px;font-weight:600;color:var(--tx)}
.hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.hd p{margin:2px 0 0;color:var(--tx2)}
.chips{display:flex;gap:6px;flex-wrap:wrap}.chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px 4px 7px;border-radius:99px;background:var(--box);border:1px solid var(--bd);color:var(--tx2);font-size:13px}.chip b{color:var(--tx);font-weight:600}
ha-icon{--mdc-icon-size:18px;color:var(--tx2);flex:none;display:inline-flex}
[data-mi]{cursor:pointer}[data-mi]:focus-visible,button:focus-visible{outline:2px solid var(--home);outline-offset:2px;border-radius:6px}
.scene svg{display:block;overflow:visible;width:100%;height:auto}
.scene text{fill:var(--tx);font-variant-numeric:tabular-nums}.big{font-size:22px;font-weight:600;letter-spacing:-.02em}.cap{font-size:13px;fill:var(--tx2)!important}.soc{font-size:16px;font-weight:700;paint-order:stroke;stroke:var(--node);stroke-width:3px}
.trk{fill:none;stroke:var(--trk);stroke-width:5;stroke-linecap:round}.none{fill:none;stroke:none}
.fl{fill:none;stroke-linecap:round;stroke-dasharray:1px var(--d);animation:fl 1s linear infinite}
.fl.rev{animation-direction:reverse}
@keyframes fl{from{stroke-dashoffset:var(--g)}to{stroke-dashoffset:0}}
.arc{fill:none;stroke:var(--line);stroke-width:1}.star{fill:var(--moon);animation:tw 4s ease-in-out infinite alternate}@keyframes tw{from{opacity:.25}to{opacity:.9}}
.house{fill:var(--node);stroke:var(--line);stroke-width:1.5}.roof{fill:var(--roof);stroke:var(--line);stroke-width:1.5;stroke-linejoin:round}
.cell{fill:var(--cell)}.lit{fill:var(--sun);transition:opacity .8s,fill .8s;pointer-events:none}
.node{fill:var(--node);stroke-width:2}.cap2{fill:var(--line)}.ico{fill:var(--tx)}
.cons{display:grid;gap:8px}.con{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px;border-radius:12px;background:var(--box);border:1px solid var(--bd);min-width:0}.con span{min-width:0}.con b{display:block;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}.con i{display:block;font-style:normal;font-size:12px;color:var(--tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.con.dim{opacity:.6}
.narrow .con{flex-direction:column;gap:2px;text-align:center;padding:8px 2px}.narrow .con span{width:100%}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.kpi{padding:12px 14px;border-radius:14px;background:var(--box);border:1px solid var(--bd)}.kpi>span{color:var(--tx2);font-size:13px}.kpi>b{display:block;font-size:28px;font-weight:500;letter-spacing:-.02em;line-height:1.25}small{font-size:.55em;font-weight:400;color:var(--tx2);margin-left:4px;letter-spacing:0}.kpi em{display:block;font-style:normal;font-size:12px;color:var(--tx2);margin-top:5px;min-height:1.35em}
.bar{height:6px;border-radius:3px;background:var(--trk);overflow:hidden;margin-top:4px}.bar i{display:block;height:100%;border-radius:3px;transition:width .6s}
.invs{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
.inv{display:flex;flex-direction:column;padding:12px 14px;border-radius:14px;background:var(--box);border:1px solid var(--bd);min-width:0}
.ih{display:flex;justify-content:space-between;align-items:center;font-weight:600}.tmp{display:inline-flex;align-items:center;gap:2px;font-weight:400;font-size:13px;color:var(--tx2)}.tmp ha-icon{--mdc-icon-size:16px}
.ip{font-size:26px;font-weight:500;letter-spacing:-.02em;margin:2px 0 6px}
.ln{display:grid;grid-template-columns:62px 1fr 52px;align-items:center;gap:8px;font-size:13px;padding:2px 0}.named .ln{grid-template-columns:86px 1fr 52px}.ln span{color:var(--tx2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ln .bar{margin:0}.ln b{text-align:right;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.sub{display:flex;justify-content:space-between;color:var(--tx2);font-size:13px;padding-top:2px}
.ctl{display:flex;gap:6px;margin-top:auto;padding-top:10px;flex-wrap:wrap}
button{font:inherit;color:var(--tx);background:none;border:0;cursor:pointer}
.pill{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 12px 0 9px;border-radius:99px;border:1px solid var(--line);font-size:13px}.pill ha-icon{--mdc-icon-size:17px}.pill.on ha-icon{color:var(--ok)}.pill.arm{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 18%,transparent)}.pill:disabled{opacity:.5;cursor:default}
.slide{display:flex;align-items:center;gap:10px;padding-top:10px}.slide input{flex:1;min-width:0;accent-color:var(--pvc);height:28px}.slide output{font-size:13px;min-width:52px;text-align:right}
.cols{display:grid;gap:8px}.wide .cols.a{grid-template-columns:2fr 1fr}.wide .cols.b{grid-template-columns:1fr 1fr}.cols>:only-child{grid-column:1/-1}
.box{padding:14px;border-radius:14px;background:var(--box);border:1px solid var(--bd);min-width:0;display:flex;flex-direction:column}
.ch{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap}.ch h3{margin:0}.un{font-size:12px}
.lg{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;color:var(--tx2)}.lg i,.tip i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}.lg b{color:var(--tx);font-weight:600}.lg.two{justify-content:space-between;margin:8px 0 6px;gap:4px 14px}
.chart{position:relative;touch-action:pan-y}.chart.none{padding:60px 0;text-align:center;color:var(--tx2)}.chart svg{display:block;max-width:100%}.chart text{font-size:11px;fill:var(--tx2)}
.gl{stroke:var(--trk)}.zero{stroke:var(--line)}.ser{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.cross{stroke:var(--tx2)}.dot{stroke:var(--srf);stroke-width:2}
.tip{position:absolute;top:6px;opacity:0;pointer-events:none;padding:8px 10px;border-radius:10px;background:var(--node);border:1px solid var(--line);font-size:13px;min-width:130px;transition:opacity .12s}.tip span{display:flex;align-items:center;color:var(--tx2)}.tip em{margin-left:auto;padding-left:12px;font-style:normal;color:var(--tx);font-weight:600}
.split{display:flex;gap:2px;height:14px}.split i{border-radius:4px;min-width:3px}
.rw{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--bd)}.rw span{flex:1;color:var(--tx2)}.rw b{font-weight:600;font-variant-numeric:tabular-nums}
.bars{display:flex;gap:6px;flex:1;min-height:150px}.bc{flex:1;display:flex;flex-direction:column;align-items:center;min-width:0;text-align:center}.bc b{font-size:12px;font-weight:500;font-variant-numeric:tabular-nums}.bc span{font-size:12px;color:var(--tx2);margin-top:4px;white-space:nowrap}.bc .now{color:var(--tx);font-weight:600}
.bt{position:relative;flex:1;width:100%;max-width:24px;margin-top:3px;border-bottom:1px solid var(--line)}.bt i{position:absolute;bottom:0;left:0;right:0;border-radius:4px 4px 0 0;min-height:2px;transition:height .6s}
.sv{display:flex;gap:8px 22px;flex-wrap:wrap;margin-bottom:12px}.sv span{display:block;font-size:12px;color:var(--tx2)}.sv b{font-size:18px;font-weight:600;white-space:nowrap}
.pay{margin-top:14px}.pay>div:first-child{display:flex;justify-content:space-between;gap:4px 10px;flex-wrap:wrap;font-size:13px;color:var(--tx2)}.pay b{color:var(--tx)}.pay .bar{height:8px;border-radius:4px}
.seg{display:flex;border:1px solid var(--line);border-radius:99px;padding:2px}.seg button{padding:4px 12px;border-radius:99px;font-size:13px;color:var(--tx2)}.seg [aria-pressed=true]{background:var(--trk);color:var(--tx)}
.empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:40px 16px;text-align:center;color:var(--tx2)}.empty b{color:var(--tx);font-size:18px}.empty ha-icon{--mdc-icon-size:44px;color:var(--sun)}
.narrow{padding:14px}.narrow .kpis,.narrow .invs{grid-template-columns:1fr 1fr}.narrow .kpi{padding:10px 12px}.narrow .kpi>b{font-size:24px}.narrow .inv{padding:10px}.narrow .invs .ln{grid-template-columns:1fr auto}.narrow .ln .bar{grid-column:1/-1;grid-row:2}.narrow .pill{padding:0 9px 0 6px;font-size:12px}
@media (prefers-reduced-motion:reduce){.fl,.star{animation:none}.fl{stroke-dasharray:none;opacity:.8}.bar i,.bt i,.lit{transition:none}}
`;

/* ---------------------------------------------------------------- editor */
const E = {
  de: {
    general: "Allgemein", live: "Live-Werte", inverters: "Erzeuger", consumers: "Verbraucher", consumers_help: "Bis zu 10 Verbraucher. Die Karte zeigt immer die drei mit der höchsten Leistung, der größte steht links. Alles andere steckt in „Übriges“.", roof: "Dachplan", roof_help: "Bau das Dach als Raster nach: Feld antippen und ein Modul zuweisen. Felder ohne Modul bleiben auf der Karte leer. Ist gar kein Modul zugewiesen, verteilt die Karte sie selbst.", roof_fill: "Module aus Erzeugern übernehmen", roof_columns: "Felder nebeneinander", roof_rows: "Reihen übereinander", roof_empty: "leer", roof_clear: "Feld leeren", roof_pos: "Reihe {y}, Feld {x}", m_left: "Nach links", m_right: "Nach rechts", m_up: "Nach oben", m_down: "Nach unten", roof_entity: "Modul (leer = Leerfeld)", invert_sun: "Sonne läuft von rechts nach links (Dach von Süden gesehen)", day: "Tageswerte und Ertrag", forecast: "Prognose", savings: "Ersparnis", extras: "Zusatzwerte oben rechts",
    title: "Titel", theme: "Aussehen", theme_dark: "Immer dunkel", theme_auto: "Wie Home Assistant (hell/dunkel)", show_kpis: "Kennzahlen", show_inverters: "Erzeuger", show_history: "Verlauf 24 h", show_balance: "Tagesbilanz", show_forecast: "Prognose", show_savings: "Ersparnis",
    pv_power: "PV-Leistung gesamt", pv_max: "Maximale PV-Leistung (W)", home_power: "Hausverbrauch", grid_power: "Netzleistung (positiv = Bezug)", invert_grid: "Netz-Vorzeichen umdrehen", battery_power: "Batterieleistung gesamt (positiv = entlädt)", invert_battery: "Batterie-Vorzeichen umdrehen", battery_soc: "Ladestand gesamt (leer = aus Erzeugern berechnet)", autarky: "Autarkie (leer = berechnet)", self_consumption: "Eigenverbrauch (leer = berechnet)",
    name: "Name", power: "Ausgangsleistung", temperature: "Temperatur Wechselrichter", strings: "Module / Strings", string_max: "Max. Leistung je Modul (W)", soc: "Batterie Ladestand", b_power: "Batterie Leistung", b_temp: "Batterie Temperatur", battery_capacity: "Batteriegröße (kWh)", switch: "Schalter", limit: "Ausgangsgrenze (Zahl)", entity: "Entität", icon: "Symbol",
    day_pv: "PV-Ertrag heute", day_home: "Hausverbrauch heute", day_import: "Netzbezug heute", day_export: "Einspeisung heute", day_charge: "Batterie geladen heute", day_discharge: "Batterie entladen heute", month_pv: "PV-Ertrag Monat", total_pv: "PV-Ertrag gesamt", forecast_list: "Prognose je Tag, heute zuerst (bis zu 7)",
    savings_rate: "Ersparnis pro Stunde", savings_day: "Ersparnis heute", savings_month: "Ersparnis Monat", savings_total: "Ersparnis gesamt (auch für die Balken)", savings_average: "Schnitt pro Tag", payback: "Amortisation (%)", payback_days: "Resttage", payback_date: "Amortisationsdatum",
    add: "Hinzufügen", remove: "Entfernen", up: "Nach oben", new: "Neu",
  },
  en: {
    general: "General", live: "Live values", inverters: "Producers", consumers: "Consumers", consumers_help: "Up to 10 consumers. The card always shows the three with the highest power, the largest on the left. Everything else is part of \"Other\".", roof: "Roof plan", roof_help: "Rebuild your roof as a grid: tap a field and assign a module. Fields without a module stay empty on the card. If no module is assigned at all, the card arranges them itself.", roof_fill: "Take modules from producers", roof_columns: "Fields side by side", roof_rows: "Rows", roof_empty: "empty", roof_clear: "Clear field", roof_pos: "Row {y}, field {x}", m_left: "Move left", m_right: "Move right", m_up: "Move up", m_down: "Move down", roof_entity: "Module (empty = empty field)", invert_sun: "Sun moves from right to left (roof seen from the south)", day: "Daily values and yield", forecast: "Forecast", savings: "Savings", extras: "Extra values top right",
    title: "Title", theme: "Appearance", theme_dark: "Always dark", theme_auto: "Follow Home Assistant", show_kpis: "Key figures", show_inverters: "Producers", show_history: "24 h history", show_balance: "Daily balance", show_forecast: "Forecast", show_savings: "Savings",
    pv_power: "Total PV power", pv_max: "Maximum PV power (W)", home_power: "Home consumption", grid_power: "Grid power (positive = import)", invert_grid: "Invert grid sign", battery_power: "Total battery power (positive = discharging)", invert_battery: "Invert battery sign", battery_soc: "Total state of charge (empty = computed from producers)", autarky: "Self-sufficiency (empty = computed)", self_consumption: "Self-consumption (empty = computed)",
    name: "Name", power: "Output power", temperature: "Inverter temperature", strings: "Panels / strings", string_max: "Max. power per panel (W)", soc: "Battery state of charge", b_power: "Battery power", b_temp: "Battery temperature", battery_capacity: "Battery size (kWh)", switch: "Switch", limit: "Output limit (number)", entity: "Entity", icon: "Icon",
    day_pv: "PV yield today", day_home: "Consumption today", day_import: "Import today", day_export: "Export today", day_charge: "Battery charged today", day_discharge: "Battery discharged today", month_pv: "PV yield this month", total_pv: "PV yield total", forecast_list: "Forecast per day, today first (up to 7)",
    savings_rate: "Savings per hour", savings_day: "Savings today", savings_month: "Savings this month", savings_total: "Savings total (also for the bars)", savings_average: "Daily average", payback: "Payback (%)", payback_days: "Days left", payback_date: "Payback date",
    add: "Add", remove: "Remove", up: "Move up", new: "New",
  },
};
const sensor = (name, device_class) => ({ name, selector: { entity: { filter: [{ domain: ["sensor", "input_number", "number"], ...(device_class && { device_class }) }] } } });
const watt = (name) => ({ name, selector: { number: { min: 0, max: 100000, step: 10, mode: "box", unit_of_measurement: "W" } } });
const pair = (...schema) => ({ type: "grid", name: "", schema });
const bool = (name) => ({ name, default: true, selector: { boolean: {} } });
const SHOW = ["kpis", "inverters", "history", "balance", "forecast", "savings"];
const LABEL_ALIAS = { battery_soc_i: "soc", forecast: "forecast_list" };

class PvFlowCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._openPanels = new Set(["general"]);
    // ha-form is lazy-loaded by the frontend; asking for a core card editor pulls it in.
    if (!customElements.get("ha-form")) window.loadCardHelpers?.().then((h) => h.createCardElement({ type: "entities", entities: [] })).then((c) => c.constructor.getConfigElement?.()).catch(() => {});
  }
  setConfig(config) { this._config = config; this._draw(); }
  set hass(h) { this._hass = h; if (!this._drawn) this._draw(); else this.shadowRoot.querySelectorAll("ha-form,ha-icon-button").forEach((f) => { f.hass = h; }); }

  _l(k) { const lang = (this._hass?.locale?.language || "en").split("-")[0]; return (E[lang] || E.en)[k] ?? k; }

  _sections() {
    return [
      { key: "general", icon: "mdi:cog", schema: [
        pair({ name: "title", selector: { text: {} } }, { name: "theme", default: "dark", selector: { select: { mode: "dropdown", options: [{ value: "dark", label: this._l("theme_dark") }, { value: "auto", label: this._l("theme_auto") }] } } }),
        { name: "invert_sun", selector: { boolean: {} } },
        pair(...SHOW.map((s) => bool(`show_${s}`))),
      ] },
      { key: "live", icon: "mdi:flash", schema: [sensor("pv_power", "power"), watt("pv_max"), sensor("home_power", "power"), sensor("grid_power", "power"), { name: "invert_grid", selector: { boolean: {} } }, sensor("battery_power", "power"), { name: "invert_battery", selector: { boolean: {} } }, sensor("battery_soc"), sensor("autarky"), sensor("self_consumption", "power")] },
      { key: "inverters", icon: "mdi:solar-panel", list: true, title: (i) => i.name, schema: [
        { name: "name", selector: { text: {} } }, sensor("power", "power"),
        { name: "strings", selector: { entity: { multiple: true, filter: [{ domain: "sensor", device_class: "power" }] } } }, watt("string_max"), sensor("temperature", "temperature"),
        sensor("battery_soc"), sensor("battery_power", "power"), sensor("battery_temperature", "temperature"), { name: "battery_capacity", selector: { number: { min: 0, max: 1000, step: 0.01, mode: "box", unit_of_measurement: "kWh" } } },
        { name: "switch", selector: { entity: { filter: [{ domain: ["switch", "input_boolean"] }] } } }, { name: "limit", selector: { entity: { filter: [{ domain: ["number", "input_number"] }] } } },
      ] },
      { key: "roof", icon: "mdi:view-grid-plus-outline", roof: true },
      { key: "consumers", icon: "mdi:power-plug", list: true, max: MAX_CONSUMERS, help: "consumers_help", title: (i) => i.name || i.entity, schema: [sensor("entity", "power"), pair({ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } })] },
      { key: "day", icon: "mdi:calendar-today", schema: ["day_pv", "day_home", "day_import", "day_export", "day_charge", "day_discharge", "month_pv", "total_pv"].map((n) => sensor(n)) },
      { key: "forecast", icon: "mdi:weather-partly-cloudy", schema: [{ name: "forecast", selector: { entity: { multiple: true, reorder: true, filter: [{ domain: "sensor" }] } } }] },
      { key: "savings", icon: "mdi:piggy-bank", schema: ["savings_total", "savings_day", "savings_month", "savings_rate", "savings_average", "payback", "payback_days", "payback_date"].map((n) => sensor(n)) },
      { key: "extras", icon: "mdi:information", list: true, title: (i) => i.name || i.entity, schema: [{ name: "entity", selector: { entity: {} } }, pair({ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } })] },
    ];
  }

  _form(schema, data, onChange, inInverter) {
    const f = document.createElement("ha-form");
    f.hass = this._hass; f.schema = schema; f.data = data;
    f.computeLabel = (s) => this._l((inInverter && { battery_soc: "soc", battery_power: "b_power", battery_temperature: "b_temp" }[s.name]) || LABEL_ALIAS[s.name] || s.name);
    f.addEventListener("value-changed", (e) => { e.stopPropagation(); onChange(e.detail.value); });
    return f;
  }

  _emit(config) {
    // Drop emptied fields and toggles that sit on their default, so the YAML stays short.
    const clean = Object.fromEntries(Object.entries(config).filter(([k, v]) => v !== undefined && v !== "" && v !== null && !(Array.isArray(v) && !v.length) && !(k.startsWith("show_") && v === true) && !(k.startsWith("invert_") && v === false)));
    this._config = clean;
    this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config: clean } }));
  }

  _shape() { return JSON.stringify(this._sections().filter((s) => s.list).map((s) => (this._config[s.key] || []).length)); }

  _draw(force) {
    if (!this._hass || !this._config) return;
    const shape = this._shape();
    if (this._drawn === shape && !force) { this._sync(); return; }
    this._drawn = shape;
    this._bind = [];
    const root = this.shadowRoot;
    root.innerHTML = `<style>
      :host{display:flex;flex-direction:column;gap:8px}ha-expansion-panel{--expansion-panel-summary-padding:0 12px;--expansion-panel-content-padding:0 12px;border-radius:12px}
      ha-icon{color:var(--secondary-text-color)}ha-expansion-panel>:last-child{margin-bottom:12px}.item{margin-top:8px}.row{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}
      button{font:inherit;font-weight:500;color:var(--primary-color);background:none;border:1px solid var(--divider-color);border-radius:99px;min-height:36px;padding:0 14px;cursor:pointer}button.del{color:var(--error-color)}.add{margin-top:12px}button:disabled{opacity:.35;cursor:default}[hidden]{display:none}.mv{min-width:44px}
      .roof{display:grid;gap:4px;margin:12px 0}.roof button{min-width:0;min-height:52px;padding:4px;border-radius:6px;border:1px dashed var(--divider-color);font-size:12px;font-weight:400;line-height:1.2;color:var(--secondary-text-color);overflow:hidden;overflow-wrap:anywhere}.roof .mod{border-style:solid;color:var(--primary-text-color);background:color-mix(in srgb,var(--warning-color,#ffa600) 28%,transparent)}.roof [aria-pressed=true]{outline:2px solid var(--primary-color)}
      p{margin:4px 0 0;color:var(--secondary-text-color);font-size:14px;line-height:1.4}</style>`;
    const panel = (key, title, icon) => {
      const p = document.createElement("ha-expansion-panel");
      p.outlined = true; p.header = title; p.expanded = this._openPanels.has(key);
      p.addEventListener("expanded-changed", (e) => { if (e.target === p) this._openPanels[e.detail.expanded ? "add" : "delete"](key); });
      if (icon) { const i = document.createElement("ha-icon"); i.slot = "leading-icon"; i.icon = icon; p.append(i); }
      return p;
    };
    const button = (label, cls, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = cls; b.addEventListener("click", fn); return b; };
    for (const s of this._sections()) {
      const p = panel(s.key, this._l(s.key), s.icon);
      if (s.roof) this._roof(p, button);
      else if (!s.list) {
        const f = this._form(s.schema, this._data(), (v) => this._emit({ ...this._config, ...v }));
        this._bind.push(() => { f.data = this._data(); });
        p.append(f);
      } else {
        const items = () => (this._config[s.key] || []).map((i) => (typeof i === "string" ? { entity: i } : i));
        const set = (l) => { this._emit({ ...this._config, [s.key]: l }); this._draw(true); };
        if (s.help) { const h = document.createElement("p"); h.textContent = this._l(s.help); p.append(h); }
        items().forEach((item, n) => {
          const name = (i) => (s.title(i) || `${this._l("new")} ${n + 1}`);
          const q = panel(`${s.key}.${n}`, name(item)); q.className = "item";
          const f = this._form(s.schema, item, (v) => { const l = items(); l[n] = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== "" && x !== null)); this._emit({ ...this._config, [s.key]: l }); q.header = name(l[n]); }, s.key === "inverters");
          this._bind.push(() => { const i = items()[n]; if (i) { f.data = i; q.header = name(i); } });
          const row = document.createElement("div"); row.className = "row";
          if (n && !s.max) row.append(button(this._l("up"), "", () => { const l = items(); [l[n - 1], l[n]] = [l[n], l[n - 1]]; set(l); }));
          row.append(button(this._l("remove"), "del", () => set(items().filter((_, j) => j !== n))));
          q.append(f, row); p.append(q);
        });
        if (items().length < (s.max || Infinity)) p.append(button(`+ ${this._l("add")}`, "add", () => { this._openPanels.add(`${s.key}.${items().length}`); set([...items(), {}]); }));
      }
      root.append(p);
    }
  }
  /* Roof plan: a grid of fields, each holding one module or staying empty. */
  _roof(p, button) {
    const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    const items = () => (this._config.roof || []).map((q) => ({ ...(typeof q === "string" ? { entity: q } : q), ...place(q) }));
    const at = (x, y) => items().find((q) => q.x === x && q.y === y);
    const used = (k) => Math.max(1, ...items().map((q) => q[k] + 1));
    const size = () => ({ roof_columns: Math.max(used("x"), +this._config.roof_columns || (items().length ? 1 : 3)), roof_rows: Math.max(used("y"), +this._config.roof_rows || (items().length ? 1 : 2)) });
    const save = (roof, more) => { this._emit({ ...this._config, ...size(), ...more, roof: roof.sort((a, b) => a.y - b.y || a.x - b.x) }); paint(); };
    const ids = () => (this._config.inverters || []).flatMap((i) => (i.strings?.length ? i.strings : [i.power])).filter(Boolean);
    this._field = this._field || { x: 0, y: 0 };
    const help = el("p"), field = el("div", "roof"), pos = el("p"), row = el("div", "row");
    help.textContent = this._l("roof_help");
    const fill = button(this._l("roof_fill"), "add", () => save(grid(ids()).map((q, i) => ({ entity: ids()[i], ...place({ x: q[0], y: q[1] }) }))));
    // The sliders cannot go below the outermost module, so none gets lost.
    const dims = () => [pair(...[["roof_columns", "x", 12], ["roof_rows", "y", 6]].map(([name, k, max]) => ({ name, selector: { number: { min: used(k), max: Math.max(max, used(k) + 1), step: 1, mode: "slider" } } })))];
    const sizes = this._form(dims(), size(), (v) => { this._emit({ ...this._config, roof_columns: v.roof_columns, roof_rows: v.roof_rows }); paint(); });
    const form = this._form([{ ...sensor("entity", "power") }, { name: "name", selector: { text: {} } }], {}, (v) => {
      const { x, y } = this._field, rest = items().filter((q) => !(q.x === x && q.y === y) && !(v.entity && q.entity === v.entity)); // a module exists once
      save(v.entity || v.name ? [...rest, { ...(v.entity && { entity: v.entity }), ...(v.name && { name: v.name }), x, y }] : rest);
    });
    const label = form.computeLabel; form.computeLabel = (s) => (s.name === "entity" ? this._l("roof_entity") : label(s));
    const move = (dx, dy) => {
      const a = this._field, b = { x: a.x + dx, y: a.y + dy };
      const l = items().map((q) => (q.x === a.x && q.y === a.y ? { ...q, ...b } : q.x === b.x && q.y === b.y ? { ...q, ...a } : q));
      this._field = b; save(l);
    };
    const moves = [["m_left", "←", -1, 0], ["m_right", "→", 1, 0], ["m_up", "↑", 0, -1], ["m_down", "↓", 0, 1]].map(([k, sign, dx, dy]) => {
      const b = button(sign, "mv", () => move(dx, dy)); b.title = this._l(k); b.setAttribute("aria-label", b.title); row.append(b); return [b, dx, dy];
    });
    const clear = button(this._l("roof_clear"), "del", () => save(items().filter((q) => !(q.x === this._field.x && q.y === this._field.y)))); row.append(clear);
    const paint = () => {
      const { roof_columns: nc, roof_rows: nr } = size(), f = (this._field = { x: Math.min(this._field.x, nc - 1), y: Math.min(this._field.y, nr - 1) });
      const where = (x, y) => this._l("roof_pos").replace("{y}", y + 1).replace("{x}", x + 1);
      if (field.childElementCount !== nc * nr) field.replaceChildren(...Array.from({ length: nc * nr }, (_, i) => button("", "", () => { const n = size().roof_columns; this._field = { x: i % n, y: Math.floor(i / n) }; paint(); })));
      field.style.gridTemplateColumns = `repeat(${nc},minmax(0,1fr))`;
      [...field.children].forEach((b, i) => {
        const x = i % nc, y = Math.floor(i / nc), q = at(x, y), sel = x === f.x && y === f.y;
        b.textContent = q ? q.name || this._hass.states[q.entity]?.attributes?.friendly_name || q.entity : this._l("roof_empty");
        b.title = b.textContent; b.className = q?.entity ? "mod" : ""; b.setAttribute("aria-pressed", sel); b.setAttribute("aria-label", `${where(x, y)}: ${b.textContent}`);
      });
      const cur = at(f.x, f.y), d = dims();
      if (JSON.stringify(d) !== JSON.stringify(sizes.schema)) sizes.schema = d;
      sizes.data = size(); form.data = { entity: cur?.entity, name: cur?.name };
      pos.textContent = where(f.x, f.y); fill.hidden = !!items().length || !ids().length; clear.disabled = !cur;
      moves.forEach(([b, dx, dy]) => { const x = f.x + dx, y = f.y + dy; b.disabled = !cur || x < 0 || y < 0 || x >= nc || y >= nr; });
    };
    p.append(help, fill, sizes, field, pos, form, row);
    this._bind.push(paint); paint();
  }
  _data() { return { theme: "dark", ...Object.fromEntries(SHOW.map((s) => [`show_${s}`, true])), ...this._config }; }
  _sync() { this._bind.forEach((f) => f()); }
}

if (!customElements.get("pv-flow-card")) {
  customElements.define("pv-flow-card", PvFlowCard);
  customElements.define("pv-flow-card-editor", PvFlowCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "pv-flow-card", name: "PV Flow Card", description: "Photovoltaik auf einen Blick: Fluss, Erzeuger, Speicher, Verlauf, Prognose und Ersparnis", preview: true, documentationURL: "https://github.com/pumabaer/ha-pv-flow-card" });
  console.info(`%c PV-FLOW-CARD %c ${VERSION} `, "background:#d18f00;color:#fff;border-radius:3px 0 0 3px", "background:#0e1526;color:#fff;border-radius:0 3px 3px 0");
}
