/*
 * PV Flow Card – one card for a whole PV system in Home Assistant.
 * No build step, no dependencies. Configure it in the UI editor.
 */
const VERSION = "2027.1.1";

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
    // Battery time: "|" and "~" split it into two lines, or join it with a dot or a space.
    b_left: "noch ca. {0}|bis {1}", b_full: "voll in ca. {0}|um {1}", b_pct: "{2} in ca. {0}|um {1}", b_upto: "heute bis~ca. {2}", b_empty: "leer, wartet~auf Sonne", heat_pump: "Wärmepumpe", b_flip: "wechselt~gerade", b_left_long: "noch über~24 h", b_full_long: "voll erst in~über 24 h", b_pct_long: "{2} erst in~über 24 h",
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
    b_left: "about {0} left|until {1}", b_full: "full in about {0}|at {1}", b_pct: "{2} in about {0}|at {1}", b_upto: "today up to~about {2}", b_empty: "empty, waits~for sun", heat_pump: "Heat pump", b_flip: "changing~right now", b_left_long: "over 24 h~left", b_full_long: "full in~over 24 h", b_pct_long: "{2} in~over 24 h",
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

/* Windows for the mean battery power in ms: longer while charging, so one cloud does not decide the day. */
const AVG = 600000, AVG_CHARGE = 1800000;

/* Flow dots: the more power, the smaller the gap between them. All dots move at the same pace. */
const gapOf = (w, gaps) => gaps[w >= 1000 ? 0 : w >= 300 ? 1 : w >= 100 ? 2 : 3];
const dots = (w, gaps) => { const g = gapOf(w, gaps); return `--g:${g}px;--d:${g - 1}px;animation-duration:${(g / 18).toFixed(3)}s`; };
/* Dots in several colours: one path per colour, together they form one row of dots `gap` px apart.
   The colours repeat after `n` slots of `gap / step` px and are spread evenly, for every `step` that divides `n`.
   Lines with the same n and slot size show the same colour at the same spot, so shared stretches match. */
const mixed = (d, gap, n, step, mix, speed = 18) => {
  const slot = gap / step, len = n * slot, own = mix.map(() => []);
  for (let k = 0; k < n; k += step) {
    let u = (((33 * k + n / 20) % n) + 0.5) / n;
    const i = mix.findIndex(([, share]) => (u -= share) < 0);
    if (i >= 0) own[i].push(k * slot);
  }
  return mix.map(([col], i) => {
    const at = own[i], o = at[0] || 0;
    const dash = at.map((x, q) => `1px ${(at[q + 1] ?? o + len) - x - 1}px`).join(" ") || "none";
    return `<path d="${d}" class="fl" style="--g:${len}px;--o:${o}px;stroke-dasharray:${dash};stroke-dashoffset:${-o}px;animation-duration:${(len / speed).toFixed(3)}s;stroke:${at.length ? `var(--${col})` : "none"};stroke-width:4"/>`;
  }).join("");
};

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
    this._pw = {};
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
    const bats = inv.filter((i) => i.battery_soc || i.battery_power);
    return { inv, pv, grid, bat, home, soc, autarky, self, hasBat: soc != null || bat != null, bats: bats.length > 1 && bats.length <= 4 ? bats : [] }; // more than four are shown as one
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
    this._loadPower();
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
    // One clock for all lines, also for those added later: colours keep their distance and match where lines share a stretch.
    this._root.querySelectorAll(".fl").forEach((e) => e.getAnimations?.().forEach((a) => { if (a.startTime !== 0) a.startTime = 0; }));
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
    const c = this._config, narrow = this._w < 560, sun = this._sun(), hp = !!c.heat_pump;
    const W = narrow ? 400 : 900, nb = m.bats.length, H = Math.max(hp ? 462 : 392, nb ? 298 + nb * (nb > 2 ? 48 : 56) : 0), cx = W / 2, k = narrow ? 0.78 : 1, gx = narrow ? 54 : 130, bx = W - gx, y = 270;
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
    const right = sun.up && (sx <= cx) !== (low && !narrow), ly = Math.min(sun.up && !low ? 26 : 4, narrow ? 138 - sy : 99), lx = right ? sx + 40 : sx - 40, anchor = right ? "start" : "end";
    const stars = sun.up ? "" : [[0.08, 40], [0.17, 92], [0.26, 34], [0.36, 78], [0.45, 30], [0.56, 112], [0.79, 38], [0.86, 96], [0.94, 52]].map(([u, v], i) => `<circle cx="${r1(u * W)}" cy="${v}" r="${i % 3 ? 1.1 : 1.7}" class="star" style="animation-delay:${i * 0.4}s"/>`).join("");
    const chg = (m.bat || 0) < 0, soc = m.soc == null ? null : clamp(m.soc, 0, 100);
    const wall = 76 * k, bw = 58, bh = 88, by = y - bh / 2 + 4;
    const means = m.inv.filter((i) => i.battery_power).map((i) => this._mean(i.battery_power));
    const left = this._batTime(m.inv, m.bat, c.battery_power ? this._mean(c.battery_power) : means.length && !means.includes(null) ? means.reduce((a, v) => a + v, 0) : null)?.lines || [];
    const socCol = soc == null ? "mut" : soc <= 10 ? "bad" : "bat";
    const batCap = `${this._t("battery")} ${on(m.bat) ? this._t(chg ? "charging" : "discharging") : ""}`;
    const cons = this._consumers(m), n = cons.length, pct = (i) => ((i + 0.5) / n) * W;
    // Below the house the dots carry the colours of the sources. Idle lines keep running unseen, so dots coincide where lines share a stretch.
    const src = this._sources(m);
    const branch = (d, p, slow) => {
      const gap = slow ? 80 : gapOf(Math.abs(p || 0), [10, 20, 40, 80]);
      return `<path d="${d}" class="trk"/>${mixed(d, gap, 80, gap / 10, on(p) ? src.home : src.home.map(([col]) => [col, 0]), slow ? 9 : 18)}`;
    };
    const wire = `M${cx + wall + 4} ${y} H${bx - bw / 2 - 8}`;
    const batLine = chg && on(m.bat) && src.charge ? `<path d="${wire}" class="trk"/>${mixed(wire, gapOf(-m.bat, [10, 15, 25, 40]), 20, 1, src.charge)}` : flow(wire, m.bat, "bat", !chg);
    const branches = cons.map((q, i) => {
      const x = r1(pct(i)), mid = H - 24, rad = Math.min(10, Math.abs(x - cx) / 2), dir = Math.sign(x - cx);
      const d = Math.abs(x - cx) < 2 ? `M${cx} 345 V${H}` : `M${cx} 345 V${mid - rad} Q${cx} ${mid} ${cx + dir * rad} ${mid} H${x - dir * rad} Q${x} ${mid} ${x} ${mid + rad} V${H}`;
      return branch(d, q.p);
    }).join("");
    const pump = hp ? this._heatPump(narrow ? 22 : cx - 300, 354, narrow ? 1.5 : 1.7, cx, branch) : "";
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(this._t("sun"))} ${this._w2(m.pv, false)}, ${esc(this._t("home"))} ${this._w2(m.home, false)}, ${esc(this._t("grid"))} ${this._w2(m.grid, false)}${hp ? `, ${esc(this._t("heat_pump"))} ${this._w2(this._power(c.heat_pump), false)}` : ""}">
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
      ${nb ? this._batteries(m, narrow ? 346 : bx, cx + wall + 4, src, batCap, left) : m.hasBat ? `<g>${batLine}</g>` : ""}
      ${branches}${pump}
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
      ${m.hasBat && !nb ? `<g${this._mi(c.battery_soc || c.battery_power || m.inv.find((i) => i.battery_soc)?.battery_soc)}>
        <rect x="${bx - 11}" y="${by - 6}" width="22" height="8" rx="3" class="cap2"/>
        <rect x="${bx - bw / 2}" y="${by}" width="${bw}" height="${bh}" rx="12" class="node" style="stroke:var(--${on(m.bat) ? "bat" : "line"})"/>
        ${soc == null ? "" : `<g clip-path="url(#bc)"><rect x="${bx - bw / 2}" y="${r1(by + 5 + (bh - 10) * (1 - soc / 100))}" width="${bw}" height="${bh}" style="fill:var(--${socCol})"/></g>`}
        ${on(m.bat) ? `<path d="${P_BOLT}" transform="translate(${bx - 9} ${by + 12}) scale(.75)" class="ico"/>` : `<path d="M0 0"/>`}
        <text x="${bx}" y="${by + 58}" text-anchor="middle" class="soc">${soc == null ? "–" : this._num(soc, 0) + " %"}</text>
        <text x="${bx}" y="${y + 70}" text-anchor="middle" class="big">${this._w2(m.bat == null ? null : Math.abs(m.bat), false)}</text>
        <text x="${bx}" y="${y - 54 - left.length * 17}" text-anchor="middle" class="cap">${batCap}</text>
        ${left.map((s, i) => `<text x="${bx}" y="${y - 54 - (left.length - 1 - i) * 17}" text-anchor="middle" class="cap left">${s}</text>`).join("")}
      </g>` : ""}
    </svg>`;
    const row = n ? `<div class="cons" style="grid-template-columns:repeat(${n},1fr)">${cons.map((q) => `<div class="con ${on(q.p) ? "" : "dim"}"${this._mi(q.id)}><ha-icon icon="${esc(q.icon)}"></ha-icon><span><b>${this._w2(q.p, false)}</b><i>${q.name}</i></span></div>`).join("")}</div>` : "";
    return `<div class="scene">${svg}${row}</div>`;
  }

  /* ---- battery time ---- */
  /* The power swings by the minute, so the time is based on the mean of the last ten minutes. */
  async _loadPower() {
    const ids = [...new Set([this._config.battery_power, ...this._config.inverters.map((i) => i.battery_power)].filter(Boolean))];
    if (!ids.length) return;
    const now = Date.now();
    const hist = await this._hass.callWS({ type: "history/history_during_period", start_time: new Date(now - AVG_CHARGE).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }).catch(() => ({}));
    for (const id of ids) {
      const rows = (hist[id] || []).map((x) => [(x.lu ?? x.lc) * 1000, parseFloat(x.s)]), last = rows.length ? rows[rows.length - 1][0] : 0;
      if (rows.length) this._pw[id] = [...rows, ...(this._pw[id] || []).filter((x) => x[0] > last + 1)];
    }
    this._render();
  }
  /* Mean power over the window, weighted by how long each value stood. While charging the long window
     counts, unless it still holds so much discharging that it says otherwise. */
  _mean(id) {
    const s = this._st(id), t = Date.parse(s?.last_updated), now = Date.now(), from = now - AVG_CHARGE;
    if (!s || !t) return null;
    const l = (this._pw[id] ||= []);
    if (!l.length || t > l[l.length - 1][0] + 1) l.push([t, parseFloat(s.state)]);
    while (l.length > 1 && l[1][0] <= from) l.shift();
    const sign = ({ kW: 1000, MW: 1e6 }[this._unit(id)] || 1) * (this._config.invert_battery ? -1 : 1);
    const over = (win) => {
      let sum = 0, dur = 0;
      l.forEach(([a, v], i) => {
        const d = (l[i + 1]?.[0] ?? now) - Math.max(a, now - win);
        if (d > 0 && Number.isFinite(v)) { sum += v * d; dur += d; }
      });
      return dur < 60000 ? null : (sum / dur) * sign;
    };
    if (parseFloat(s.state) * sign < 0) {
      const long = over(AVG_CHARGE);
      if (long != null && long < 0) return long;
    }
    return over(AVG);
  }
  /* How long the given batteries last, or take to charge, at the current pace. Returns up to two lines. */
  _batTime(list, power, mean) {
    const c = this._config, bats = list.filter((i) => i.battery_soc);
    // Without size or state of charge of every battery the time would be wrong.
    if (!bats.length || power == null || bats.some((i) => i.soc == null || !(+i.battery_capacity > 0))) return null;
    const min = clamp(+(c.battery_min ?? 10) || 0, 0, 99), again = +c.battery_restart || 0;
    const cap = bats.reduce((a, i) => a + +i.battery_capacity, 0), soc = bats.reduce((a, i) => a + i.soc * i.battery_capacity, 0) / cap;
    const out = (key, ...a) => { const s = this._t(key, ...a); return { lines: s.split(/[|~]/), text: s.replace("|", " · ").replace("~", " ") }; };
    if (Math.abs(power) < 5) return soc <= min ? out("b_empty") : null;
    if (mean == null || (power > 0 && soc <= min) || (power < 0 && soc >= 100)) return null;
    if (Math.abs(mean) < 5 || mean > 0 !== power > 0) return out("b_flip");
    const goal = power > 0 ? min : soc < min ? min : soc < again ? again : 100;
    const kwh = bats.reduce((a, i) => a + Math.max(0, power > 0 ? i.soc - goal : goal - i.soc) * i.battery_capacity, 0) / 100;
    let h = (kwh * 1000) / Math.abs(mean), at = Date.now() + h * 36e5;
    const pct = `${this._num(goal, 0)} %`;
    const day = power < 0 && kwh > 0 ? this._sunLeft() : null;
    if (day) {
      const need = (kwh * 1000) / Math.abs(mean), t = day.time(need);
      // Not enough sun left: show how full it gets instead, in steps of 5 %.
      if (t == null) return out("b_upto", "", "", `${this._num(clamp(Math.round((soc + ((goal - soc) * day.hours) / need) / 5) * 5, Math.round(soc), goal - 1), 0)} %`);
      at = t;
      h = (at - Date.now()) / 36e5;
    }
    const key = power > 0 ? "b_left" : goal === 100 ? "b_full" : "b_pct";
    if (h > 24) return out(`${key}_long`, "", "", pct);
    const min5 = Math.max(5, Math.round(h * 12) * 5), half = Math.round(h * 2) / 2;
    return out(key, min5 < 60 ? `${min5} min` : `${this._num(half, half % 1 ? 1 : 0)} h`, this._time(Math.round(at / 3e5) * 3e5), pct);
  }

  /* The charge power follows the sun: a half sine from sunrise to sunset, equal to the present pace now
     (the middle of the long window). `hours` is what is left until sunset, counted in hours at that pace.
     `time(h)` is when h such hours have passed, or null if the day is too short. */
  _sunLeft() {
    const sun = this._sun(), set = Date.parse(this._st("sun.sun")?.attributes?.next_setting);
    if (!sun.up || !sun.rise || !set) return null;
    const rise = sun.rise > Date.now() ? sun.rise - 864e5 : sun.rise, len = set - rise;
    const x = clamp((Date.now() - rise) / len, 0, 1), mid = clamp(x - AVG_CHARGE / 2 / len, 0, 1);
    // Early in the day the sine is close to zero: never expect more than about twice the present pace.
    const ref = Math.max(Math.sin(Math.PI * mid), mid < 0.5 ? 0.5 : 0.2);
    const k = len / 36e5 / Math.PI / ref, hours = k * (Math.cos(Math.PI * x) + 1);
    return { hours, time: (h) => (h > hours ? null : rise + (Math.acos(clamp(Math.cos(Math.PI * x) - h / k, -1, 1)) / Math.PI) * len) };
  }

  /* Two to four batteries, one below the other, each with its own line to the house. */
  _batteries(m, bx, x0, src, cap, left) {
    const n = m.bats.length, tight = n > 2, h = tight ? 30 : 36, step = tight ? 48 : 56, top = 240, w = 88, x = bx - w / 2, on = (v) => Math.abs(v || 0) >= 5, narrow = bx < 400;
    const wires = m.bats.map((b, i) => {
      const y = top + h / 2 + i * step, from = Math.min(y, 325), x1 = x - 7, out = b.bp > 0;
      const a = out ? [x1, y] : [x0, from], z = out ? [x0, from] : [x1, y], xm = r1((x0 + x1) / 2), q = 7 * Math.sign(x1 - x0) * (out ? -1 : 1), v = 7 * Math.sign(z[1] - a[1]);
      const d = from === y ? `M${a[0]} ${y} H${z[0]}` : `M${a[0]} ${a[1]} H${xm - q} Q${xm} ${a[1]} ${xm} ${a[1] + v} V${z[1] - v} Q${xm} ${z[1]} ${xm + q} ${z[1]} H${z[0]}`;
      const mix = out ? [["sun", 0], ["bad", 0], ["bat", 1]] : src.charge || [["sun", 0], ["bad", 0], ["bat", 1]];
      return `<g><path d="${d}" class="trk"/>${mixed(d, gapOf(Math.abs(b.bp || 0), [10, 15, 25, 40]), 20, 1, on(b.bp) ? mix : mix.map(([col]) => [col, 0]))}</g>`;
    }).join("");
    const nodes = m.bats.map((b, i) => {
      const y = top + i * step, soc = b.soc == null ? null : clamp(b.soc, 0, 100), size = +b.battery_capacity;
      return `<g${this._mi(b.battery_soc || b.battery_power)}>
        <rect x="${bx + w / 2 - 2}" y="${y + h / 2 - 7}" width="7" height="14" rx="3" class="cap2"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" class="node" style="stroke:var(--${on(b.bp) ? "bat" : "line"})"/>
        <clipPath id="bc${i}"><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="5.5"/></clipPath>
        <rect clip-path="url(#bc${i})" x="${x + 4}" y="${y}" width="${r1(((w - 8) * (soc || 0)) / 100)}" height="${h}" style="fill:var(--${soc != null && soc <= 10 ? "bad" : "bat"})"/>
        <text x="${bx}" y="${y + h / 2 + 5.5}" text-anchor="middle" class="soc">${soc == null ? "–" : this._num(soc, 0) + " %"}</text>
        <text x="${bx}" y="${y + h + 13}" text-anchor="middle" class="cap bsub"><tspan class="left">${this._w2(b.bp == null ? null : Math.abs(b.bp), false)}</tspan>${size > 0 ? ` · ${this._num(size, size >= 10 || narrow ? 1 : 2)} kWh` : ""}</text>
      </g>`;
    }).join("");
    return `<g>${wires}</g><g>${nodes}
      <g${this._mi(this._config.battery_soc || this._config.battery_power)}>
        <text x="${bx}" y="${top + n * step + 18}" text-anchor="middle" class="big">${this._w2(m.bat == null ? null : Math.abs(m.bat), false)}</text>
        <text x="${bx}" y="${top - 12 - left.length * 17}" text-anchor="middle" class="cap">${cap}</text>
        ${left.map((t, i) => `<text x="${bx}" y="${top - 12 - (left.length - 1 - i) * 17}" text-anchor="middle" class="cap left">${t}</text>`).join("")}
      </g></g>`;
  }

  /* Where the power comes from, as shares of 1: for the house, and for the battery while it charges.
     PV counts for the battery first, then a battery that discharges at the same time, only the rest comes from the grid. */
  _sources(m) {
    const pos = (v) => Math.max(0, v || 0), pv = pos(m.pv), grid = pos(m.grid), sum1 = (sign) => m.bats.reduce((a, b) => a + pos(sign * (b.bp || 0)), 0);
    const both = sum1(1) >= 5 && sum1(-1) >= 5, give = both ? sum1(1) : pos(m.bat), charge = both ? sum1(-1) : pos(-(m.bat || 0));
    const pvBat = Math.min(charge, pv), swap = Math.min(charge - pvBat, both ? give : 0), out = give - swap, gridBat = Math.min(charge - pvBat - swap, grid), rest = grid - gridBat;
    const sun = Math.min(pv - pvBat, m.home == null ? Infinity : pos(m.home - rest - out));
    const share = (list) => {
      const sum = (l) => l.reduce((a, [, v]) => a + v, 0), all = sum(list);
      const big = list.map(([col, v]) => [col, v >= all * 0.05 ? v : 0]); // sensors never match exactly, so skip tiny shares
      return all > 0 ? big.map(([col, v]) => [col, v / sum(big)]) : null;
    };
    return { home: share([["grid", rest], ["sun", sun], ["bat", out]]) || [["home", 1], ["sun", 0], ["bat", 0]], charge: share([["sun", pvBat], ["bad", gridBat], ["bat", swap]]) };
  }

  /* Colour of the running heat pump by its heat output: yellow up to the first threshold, orange at the second, red from the third. */
  _heatColor() {
    const c = this._config, w = this._power(c.heat_pump_heat);
    if (w == null) return "";
    const num = (v, d) => (v == null || v === "" || !Number.isFinite(+v) ? d : +v);
    const lo = num(c.heat_pump_heat_low, 2), hi = Math.max(lo, num(c.heat_pump_heat_high, 10)), mid = clamp(num(c.heat_pump_heat_mid, (lo + hi) / 2), lo, hi), kw = w / 1000;
    const part = (a, b) => (b > a ? clamp((kw - a) / (b - a), 0, 1) : kw >= b ? 1 : 0), up = kw > mid || (kw === mid && mid === hi);
    return ` style="--hc:color-mix(in oklab,${up ? "#dc2626" : "#f97316"} ${Math.round((up ? part(mid, hi) : part(lo, mid)) * 100)}%,${up ? "#f97316" : "#facc15"})"`;
  }
  /* The heat pump as an outdoor unit next to the line below the house. Up to `heat_pump_min` it only draws standby power: the unit rests, a few slow dots remain. */
  _heatPump(x, y, k, cx, branch) {
    const c = this._config, p = this._power(c.heat_pump), run = p != null && p > (+(c.heat_pump_min ?? 100) || 0), right = x + 44 * k;
    const fan = [0, 120, 240].map((a) => `<path d="M0 0C-4.5 -4 -4 -9.5 0 -10.8C3.5 -9 3.5 -4 0 0Z" transform="rotate(${a})"/>`).join("");
    return `${branch(`M${cx} 345 V374 Q${cx} 384 ${cx - 10} 384 H${r1(right + 6)}`, p, !run)}<g class="hp ${run ? "" : "off"}"${run ? this._heatColor() : ""}${this._mi(c.heat_pump)}>
        <rect x="${x}" y="${y}" width="${r1(cx - x - 8)}" height="62" fill="transparent"/>
        <g transform="translate(${x} ${y}) scale(${k})"><path d="M5 34h6v3h-6zM33 34h6v3h-6z" class="ft"/><rect width="44" height="34" rx="4" class="bx"/><circle cx="17" cy="17" r="12.5" class="rg"/><g transform="translate(17 17)"><g class="fan" style="animation-duration:${p >= 2000 ? 0.8 : p >= 1000 ? 1.3 : 2}s">${fan}</g><circle r="2.2" class="hub"/></g><path d="M34 9h6M34 14h6M34 19h6M34 24h6" class="gr"/></g>
        <text x="${r1(right + 12)}" y="374" class="big">${this._w2(p, false)}</text>
        <text x="${r1(right + 12)}" y="404" class="cap">${this._t("heat_pump")}</text>
      </g>`;
  }

  /* The three largest consumers right now, highest first; everything else is part of the last tile. The heat pump has its own place. */
  _consumers(m) {
    const hp = this._config.heat_pump, list = this._config.consumers.filter((x) => x.entity && x.entity !== hp).slice(0, MAX_CONSUMERS).map((x) => ({ id: x.entity, p: this._power(x.entity), icon: x.icon || this._st(x.entity)?.attributes?.icon || "mdi:power-plug", name: this._name(x.entity, x.name) })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1)).slice(0, 3);
    if (list.length && m.home != null) list.push({ p: Math.max(0, m.home - (this._power(hp) || 0) - list.reduce((a, x) => a + (x.p || 0), 0)), icon: "mdi:dots-horizontal", name: this._t("rest") });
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
      const time = this._batTime([i], i.bp, this._mean(i.battery_power));
      const bat = i.soc == null ? "" : `<div class="ib">${line(this._t("battery"), i.soc, i.soc <= 10 ? "bad" : "bat", `${this._num(i.soc, 0)} %`, i.battery_soc)}<div class="sub"><span${this._mi(i.battery_power)}>${state}</span>${this._temp(i.bt, i.battery_temperature)}</div>${time ? `<div class="sub">${time.text}</div>` : ""}</div>`;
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
.scene text{fill:var(--tx);font-variant-numeric:tabular-nums}.big{font-size:22px;font-weight:600;letter-spacing:-.02em}.cap{font-size:13px;fill:var(--tx2)!important}.left{font-weight:600;fill:var(--tx)!important}.bsub{font-size:12px}.soc{font-size:16px;font-weight:700;paint-order:stroke;stroke:var(--node);stroke-width:3px}
.trk{fill:none;stroke:var(--trk);stroke-width:5;stroke-linecap:round}.none{fill:none;stroke:none}
.fl{fill:none;stroke-linecap:round;stroke-dasharray:1px var(--d);animation:fl 1s linear infinite}
.fl.rev{animation-direction:reverse}
@keyframes fl{from{stroke-dashoffset:calc(var(--g) - var(--o,0px))}to{stroke-dashoffset:calc(0px - var(--o,0px))}}
.arc{fill:none;stroke:var(--line);stroke-width:1}.star{fill:var(--moon);animation:tw 4s ease-in-out infinite alternate}@keyframes tw{from{opacity:.25}to{opacity:.9}}
.house{fill:var(--node);stroke:var(--line);stroke-width:1.5}.roof{fill:var(--roof);stroke:var(--line);stroke-width:1.5;stroke-linejoin:round}
.cell{fill:var(--cell)}.lit{fill:var(--sun);transition:opacity .8s,fill .8s;pointer-events:none}
.node{fill:var(--node);stroke-width:2}.cap2{fill:var(--line)}.ico{fill:var(--tx)}
.hp .bx{fill:var(--node);stroke:var(--hc,var(--home));stroke-width:1.8;transition:stroke .8s}.hp .rg{fill:none;stroke:var(--line);stroke-width:1.5}.hp .fan{fill:var(--hc,var(--home));transition:fill .8s;transform-origin:0 0;animation:hp 2s linear infinite}.hp .hub{fill:var(--tx)}.hp .ft{fill:var(--mut)}.hp .gr{fill:none;stroke:var(--mut);stroke-width:1.6;stroke-linecap:round}
.hp.off .bx{stroke:var(--line)}.hp.off .fan{fill:var(--mut);animation:none}.hp.off .big{fill:var(--tx2)}@keyframes hp{to{transform:rotate(360deg)}}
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
@media (prefers-reduced-motion:reduce){.fl,.star,.hp .fan{animation:none}.fl{stroke-dasharray:none;opacity:.8}.bar i,.bt i,.lit{transition:none}}
`;

/* ---------------------------------------------------------------- editor */
const E = {
  de: {
    general: "Allgemein", live: "Live-Werte", inverters: "Erzeuger", consumers: "Verbraucher", consumers_help: "Bis zu 10 Verbraucher. Die Karte zeigt immer die drei mit der höchsten Leistung, der größte steht links. Alles andere steckt in „Übriges“.", heat_pump_panel: "Wärmepumpe", heat_pump: "Leistung der Wärmepumpe (leer = nicht anzeigen)", heat_pump_min: "Läuft ab mehr als (leer = 100 W)", heat_pump_heat: "Heizleistung (Wärme) für die Farbe", heat_pump_heat_low: "Gelb bis (leer = 2 kW)", heat_pump_heat_mid: "Orange bei (leer = Mitte)", heat_pump_heat_high: "Rot ab (leer = 10 kW)", roof: "Dachplan", roof_help: "Bau das Dach als Raster nach: Feld antippen und ein Modul zuweisen. Felder ohne Modul bleiben auf der Karte leer. Ist gar kein Modul zugewiesen, verteilt die Karte sie selbst.", roof_fill: "Module aus Erzeugern übernehmen", roof_columns: "Felder nebeneinander", roof_rows: "Reihen übereinander", roof_empty: "leer", roof_clear: "Feld leeren", roof_pos: "Reihe {y}, Feld {x}", m_left: "Nach links", m_right: "Nach rechts", m_up: "Nach oben", m_down: "Nach unten", roof_entity: "Modul (leer = Leerfeld)", invert_sun: "Sonne läuft von rechts nach links (Dach von Süden gesehen)", day: "Tageswerte und Ertrag", forecast: "Prognose", savings: "Ersparnis", extras: "Zusatzwerte oben rechts",
    title: "Titel", theme: "Aussehen", theme_dark: "Immer dunkel", theme_auto: "Wie Home Assistant (hell/dunkel)", show_kpis: "Kennzahlen", show_inverters: "Erzeuger", show_history: "Verlauf 24 h", show_balance: "Tagesbilanz", show_forecast: "Prognose", show_savings: "Ersparnis",
    pv_power: "PV-Leistung gesamt", pv_max: "Maximale PV-Leistung (W)", home_power: "Hausverbrauch", grid_power: "Netzleistung (positiv = Bezug)", invert_grid: "Netz-Vorzeichen umdrehen", battery_power: "Batterieleistung gesamt (positiv = entlädt)", invert_battery: "Batterie-Vorzeichen umdrehen", battery_soc: "Ladestand gesamt (leer = aus Erzeugern berechnet)", battery_min: "Entlädt bis (leer = 10 %)", battery_restart: "Entlädt danach wieder ab", autarky: "Autarkie (leer = berechnet)", self_consumption: "Eigenverbrauch (leer = berechnet)",
    name: "Name", power: "Ausgangsleistung", temperature: "Temperatur Wechselrichter", strings: "Module / Strings", string_max: "Max. Leistung je Modul (W)", soc: "Batterie Ladestand", b_power: "Batterie Leistung", b_temp: "Batterie Temperatur", battery_capacity: "Batteriegröße (kWh)", switch: "Schalter", limit: "Ausgangsgrenze (Zahl)", entity: "Entität", icon: "Symbol",
    day_pv: "PV-Ertrag heute", day_home: "Hausverbrauch heute", day_import: "Netzbezug heute", day_export: "Einspeisung heute", day_charge: "Batterie geladen heute", day_discharge: "Batterie entladen heute", month_pv: "PV-Ertrag Monat", total_pv: "PV-Ertrag gesamt", forecast_list: "Prognose je Tag, heute zuerst (bis zu 7)",
    savings_rate: "Ersparnis pro Stunde", savings_day: "Ersparnis heute", savings_month: "Ersparnis Monat", savings_total: "Ersparnis gesamt (auch für die Balken)", savings_average: "Schnitt pro Tag", payback: "Amortisation (%)", payback_days: "Resttage", payback_date: "Amortisationsdatum",
    add: "Hinzufügen", remove: "Entfernen", up: "Nach oben", new: "Neu",
  },
  en: {
    general: "General", live: "Live values", inverters: "Producers", consumers: "Consumers", consumers_help: "Up to 10 consumers. The card always shows the three with the highest power, the largest on the left. Everything else is part of \"Other\".", heat_pump_panel: "Heat pump", heat_pump: "Heat pump power (empty = not shown)", heat_pump_min: "Running above (empty = 100 W)", heat_pump_heat: "Heat output for the colour", heat_pump_heat_low: "Yellow up to (empty = 2 kW)", heat_pump_heat_mid: "Orange at (empty = middle)", heat_pump_heat_high: "Red from (empty = 10 kW)", roof: "Roof plan", roof_help: "Rebuild your roof as a grid: tap a field and assign a module. Fields without a module stay empty on the card. If no module is assigned at all, the card arranges them itself.", roof_fill: "Take modules from producers", roof_columns: "Fields side by side", roof_rows: "Rows", roof_empty: "empty", roof_clear: "Clear field", roof_pos: "Row {y}, field {x}", m_left: "Move left", m_right: "Move right", m_up: "Move up", m_down: "Move down", roof_entity: "Module (empty = empty field)", invert_sun: "Sun moves from right to left (roof seen from the south)", day: "Daily values and yield", forecast: "Forecast", savings: "Savings", extras: "Extra values top right",
    title: "Title", theme: "Appearance", theme_dark: "Always dark", theme_auto: "Follow Home Assistant", show_kpis: "Key figures", show_inverters: "Producers", show_history: "24 h history", show_balance: "Daily balance", show_forecast: "Forecast", show_savings: "Savings",
    pv_power: "Total PV power", pv_max: "Maximum PV power (W)", home_power: "Home consumption", grid_power: "Grid power (positive = import)", invert_grid: "Invert grid sign", battery_power: "Total battery power (positive = discharging)", invert_battery: "Invert battery sign", battery_soc: "Total state of charge (empty = computed from producers)", battery_min: "Discharges down to (empty = 10 %)", battery_restart: "Discharges again from", autarky: "Self-sufficiency (empty = computed)", self_consumption: "Self-consumption (empty = computed)",
    name: "Name", power: "Output power", temperature: "Inverter temperature", strings: "Panels / strings", string_max: "Max. power per panel (W)", soc: "Battery state of charge", b_power: "Battery power", b_temp: "Battery temperature", battery_capacity: "Battery size (kWh)", switch: "Switch", limit: "Output limit (number)", entity: "Entity", icon: "Icon",
    day_pv: "PV yield today", day_home: "Consumption today", day_import: "Import today", day_export: "Export today", day_charge: "Battery charged today", day_discharge: "Battery discharged today", month_pv: "PV yield this month", total_pv: "PV yield total", forecast_list: "Forecast per day, today first (up to 7)",
    savings_rate: "Savings per hour", savings_day: "Savings today", savings_month: "Savings this month", savings_total: "Savings total (also for the bars)", savings_average: "Daily average", payback: "Payback (%)", payback_days: "Days left", payback_date: "Payback date",
    add: "Add", remove: "Remove", up: "Move up", new: "New",
  },
};
const sensor = (name, device_class) => ({ name, selector: { entity: { filter: [{ domain: ["sensor", "input_number", "number"], ...(device_class && { device_class }) }] } } });
const kw = (name) => ({ name, selector: { number: { min: 0, max: 100, step: 0.1, mode: "box", unit_of_measurement: "kW" } } });
const watt = (name) => ({ name, selector: { number: { min: 0, max: 100000, step: 10, mode: "box", unit_of_measurement: "W" } } });
const percent = (name) => ({ name, selector: { number: { min: 0, max: 100, step: 1, mode: "box", unit_of_measurement: "%" } } });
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
      { key: "live", icon: "mdi:flash", schema: [sensor("pv_power", "power"), watt("pv_max"), sensor("home_power", "power"), sensor("grid_power", "power"), { name: "invert_grid", selector: { boolean: {} } }, sensor("battery_power", "power"), { name: "invert_battery", selector: { boolean: {} } }, sensor("battery_soc"), pair(percent("battery_min"), percent("battery_restart")), sensor("autarky"), sensor("self_consumption", "power")] },
      { key: "inverters", icon: "mdi:solar-panel", list: true, title: (i) => i.name, schema: [
        { name: "name", selector: { text: {} } }, sensor("power", "power"),
        { name: "strings", selector: { entity: { multiple: true, filter: [{ domain: "sensor", device_class: "power" }] } } }, watt("string_max"), sensor("temperature", "temperature"),
        sensor("battery_soc"), sensor("battery_power", "power"), sensor("battery_temperature", "temperature"), { name: "battery_capacity", selector: { number: { min: 0, max: 1000, step: 0.01, mode: "box", unit_of_measurement: "kWh" } } },
        { name: "switch", selector: { entity: { filter: [{ domain: ["switch", "input_boolean"] }] } } }, { name: "limit", selector: { entity: { filter: [{ domain: ["number", "input_number"] }] } } },
      ] },
      { key: "roof", icon: "mdi:view-grid-plus-outline", roof: true },
      { key: "heat_pump_panel", icon: "mdi:heat-pump", schema: [sensor("heat_pump", "power"), watt("heat_pump_min"), sensor("heat_pump_heat", "power"), kw("heat_pump_heat_low"), kw("heat_pump_heat_mid"), kw("heat_pump_heat_high")] },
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

/* ====================================================================
 * PV Detail Card – every module, inverter and battery with its losses.
 * Second card in this file. It only borrows helpers from the card above.
 * ==================================================================== */
const D_I18N = {
  de: {
    modules: "Module", module: "Modul {0}", to_bat: "In die Speicher", from_bat: "Aus den Speichern", to_house: "Ins Haus", from_house: "Aus dem Netz", loss: "Verlust", eff: "Wirkungsgrad", battery: "Speicher",
    charging: "lädt {0}", discharging: "gibt {0} ab", idle: "ruht", cells: "Zellen {0} V", plug: "Messdose", on: "an", off: "aus", into: "ins Haus", surplus: "PV-Überschuss", from_grid: "aus dem Netz", from_home: "aus dem Hausnetz",
    house: "Hausnetz", rest: "{0} bleiben fürs Haus", draw: "{0} ziehen die Speicher", nothing: "gerade kein PV-Strom", meter_in: "Hauszähler: {0} Bezug", meter_out: "Hauszähler: {0} Einspeisung", details: "Details", close: "Schließen",
    today: "Heute", month: "Monat", year: "Jahr", total: "Gesamt", balance: "Energiebilanz", b_pv: "Module", b_in: "+ über AC geladen", b_out: "− ins Haus", b_store: "− im Speicher geblieben", b_unstore: "+ aus dem Speicherstand", b_loss: "= Verlust und Eigenverbrauch", b_share: "{0} vom Eingang",
    monthly: "Verlust je Monat (kWh)", temps: "Temperaturen", values: "Weitere Werte", t_inv: "Wechselrichter", t_min: "Speicher, kälteste Zelle", t_max: "Speicher, wärmste Zelle", t_plug: "Messdose", v_own: "Wechselrichter meldet", v_health: "Batterie-Gesundheit", v_spread: "Zellen auseinander", loading: "Lade Statistik …", no_data: "Noch keine Statistik vorhanden", no_soc: "Ohne den Speicherstand gerechnet.", problem: "Meldung: {0}", setup: "Öffne den Editor und lege deine Geräte an.",
  },
  en: {
    modules: "Panels", module: "Panel {0}", to_bat: "Into batteries", from_bat: "From batteries", to_house: "To the home", from_house: "From the grid", loss: "Loss", eff: "Efficiency", battery: "Battery",
    charging: "charging {0}", discharging: "giving {0}", idle: "idle", cells: "Cells {0} V", plug: "Metering plug", on: "on", off: "off", into: "to the home", surplus: "PV surplus", from_grid: "from the grid", from_home: "from the home",
    house: "Home circuit", rest: "{0} left for the home", draw: "Batteries draw {0}", nothing: "no PV power right now", meter_in: "House meter: {0} import", meter_out: "House meter: {0} export", details: "Details", close: "Close",
    today: "Today", month: "Month", year: "Year", total: "Total", balance: "Energy balance", b_pv: "Panels", b_in: "+ charged via AC", b_out: "− to the home", b_store: "− kept in the battery", b_unstore: "+ taken from the battery level", b_loss: "= Loss and own use", b_share: "{0} of the input",
    monthly: "Loss per month (kWh)", temps: "Temperatures", values: "More values", t_inv: "Inverter", t_min: "Battery, coldest cell", t_max: "Battery, warmest cell", t_plug: "Metering plug", v_own: "Inverter reports", v_health: "Battery health", v_spread: "Cell difference", loading: "Loading statistics …", no_data: "No statistics yet", no_soc: "Calculated without the battery level.", problem: "Notice: {0}", setup: "Open the editor and add your devices.",
  },
};
const D_RANGES = ["today", "month", "year", "total"];
const D_IDLE = 5; // W: below this nothing really flows

/* Counters that briefly report 0 make Home Assistant count their whole reading again.
 * If a large counter carries on where it was, trust the reading instead of the jump. */
const counterChange = (row, prev) => {
  const c = row.change ?? 0, d = prev?.state == null || row.state == null ? null : row.state - prev.state;
  return d != null && d >= 0 && prev.state >= 100 && c - d >= 0.9 * prev.state ? d : c;
};

class PvDetailCard extends PvFlowCard {
  static getConfigElement() { return document.createElement("pv-detail-card-editor"); }
  static getStubConfig() { return { title: "PV Übersicht", theme: "dark", devices: [] }; }

  constructor() {
    super();
    this.shadowRoot.querySelector("style").textContent = CSS + D_CSS;
    this._root.classList.add("det");
    this._cache = {};
    this._range = "today";
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const list = (v) => (Array.isArray(v) ? v : []);
    const obj = (k) => (i) => (typeof i === "string" ? { [k]: i } : i);
    this._config = {
      ...config,
      devices: list(config.devices).filter(Boolean).map((d) => ({ ...d, modules: list(d.modules).filter(Boolean).map(obj("power")), extras: list(d.extras).filter(Boolean).map(obj("entity")), problems: list(d.problems).filter(Boolean) })),
    };
    this._ids = [...collectEntities(this._config)];
    this._last = null;
    this._cache = {};
    if (this._open >= this._config.devices.length) this._open = null;
    if (this._hass) this._render();
  }

  getCardSize() { return 10; }
  _t(key, ...a) {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").split("-")[0];
    return a.reduce((s, v, i) => s.replace(`{${i}}`, v), (D_I18N[lang] || D_I18N.en)[key]);
  }
  _onHover() {}
  _hideTip() {}
  _onSlide() {}
  _loadStats() { if (this._open != null && this._config?.devices[this._open]) this._load(this._open); }

  _onClick(e) {
    const el = e.target.closest("[data-mi],[data-open],[data-range]");
    if (!el) return;
    if (el.dataset.mi) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: el.dataset.mi } })); return; }
    if (el.dataset.range) this._range = el.dataset.range;
    else { const n = +el.dataset.open; this._open = this._open === n ? null : n; this._loadStats(); }
    this._render();
  }

  /* ---- live values ---- */
  _model() {
    const c = this._config;
    const devs = c.devices.map((d, n) => {
      const mods = d.modules.map((m, i) => ({ ...m, name: m.name || this._t("module", i + 1), w: this._power(m.power), v: this._raw(m.voltage), a: this._raw(m.current) }));
      const pv = mods.some((m) => m.w != null) ? mods.reduce((a, m) => a + (m.w || 0), 0) : null;
      const sign = c.invert_battery ? -1 : 1;
      const bat = d.battery_power ? this._power(d.battery_power) : null;
      const b = bat == null ? null : bat * sign; // positive = discharging
      const p = this._power(d.power), ac = p == null ? null : p * (d.invert_power ? -1 : 1); // negative = drawing
      const hasBat = !!(d.battery_soc || d.battery_power);
      const known = pv != null && ac != null && (b != null || !d.battery_power);
      const inn = known ? pv + Math.max(b || 0, 0) + Math.max(-ac, 0) : null;
      let loss = known ? pv + (b || 0) - ac : null;
      // Sensors report at different moments; a small minus is noise, a large one means the values do not fit together.
      if (loss != null && loss < 0) loss = -loss <= Math.max(5, inn * 0.05) ? 0 : null;
      return { ...d, n, name: d.name || `${n + 1}`, mods, pv, b, ac, hasBat, inn, loss, eff: loss != null && inn >= 2 * D_IDLE ? (1 - loss / inn) * 100 : null, soc: this._raw(d.battery_soc), alarms: d.problems.filter((id) => this._st(id)?.state === "on") };
    });
    const sum = (k, l = devs) => (l.some((d) => d[k] != null) ? l.reduce((a, d) => a + (d[k] || 0), 0) : null);
    const pv = sum("pv"), bat = sum("b"), ac = sum("ac");
    const ok = devs.filter((d) => d.loss != null), loss = sum("loss", ok);
    const inn = ok.length ? sum("pv", ok) + Math.max(sum("b", ok) || 0, 0) + Math.max(-sum("ac", ok), 0) : null;
    let grid = this._power(c.grid_power);
    if (grid != null && c.invert_grid) grid = -grid;
    return { devs, pv, bat, ac, loss, inn, grid };
  }

  /* Where does the power come from that a battery inverter draws? */
  _source(d, m) {
    const others = m.devs.reduce((a, o) => a + (o === d ? 0 : Math.max(o.ac || 0, 0)), 0), need = -d.ac;
    if (m.grid == null) return this._t(others >= need ? "surplus" : "from_home");
    return this._t(m.grid < need * 0.25 && others > 0 ? "surplus" : m.grid >= need * 0.75 ? "from_grid" : "from_home");
  }

  /* ---- statistics, only for the opened device ---- */
  _dayKey(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: this._hass.config?.time_zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms); }
  async _load(n) {
    const old = this._cache[n];
    if (old && (old.busy || Date.now() - old.at < 290000)) return;
    const d = this._config.devices[n], cache = this._cache;
    const ids = { pv: d.pv_energy, out: d.export_energy, in: d.import_energy };
    const wanted = Object.values(ids).filter(Boolean);
    const entry = { at: Date.now(), busy: true, data: old?.data };
    cache[n] = entry;
    if (!ids.pv || !ids.out) { entry.busy = false; return; }
    const ws = (start, period, statistic_ids, types, end) => this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(start).toISOString(), ...(end && { end_time: new Date(end).toISOString() }), statistic_ids, period, types, units: { energy: "kWh" } });
    try {
      const days = await ws(new Date(2000, 0, 1), "day", wanted, ["change", "state"]);
      const today = this._dayKey(Date.now()), slot = {}, starts = {};
      // Counters rarely start on the same day. Only compare from the first full day that all of them have.
      const since = Math.max(...wanted.map((id) => days[id]?.[0]?.start ?? Infinity));
      const add = (key, kind, v) => { (slot[key] = slot[key] || { pv: 0, in: 0, out: 0 })[kind] += v; };
      for (const [kind, id] of Object.entries(ids)) {
        if (!id) continue;
        let prev;
        for (const r of days[id] || []) {
          if (r.start <= since) { prev = r; continue; }
          const k = this._dayKey(r.start), v = Math.max(0, counterChange(r, prev)); prev = r;
          for (const key of [k === today && "today", k.slice(0, 4) === today.slice(0, 4) && "year", k.slice(0, 7), "total"]) if (key) { add(key, kind, v); starts[key] = Math.min(starts[key] ?? Infinity, r.start); }
        }
        // The statistics lag up to an hour behind; add what the counter gained since.
        const live = this._energy(id), more = live != null && prev?.state != null ? live - prev.state : 0;
        const extra = more > 0 && more < 50 ? more : 0;
        if (Number.isFinite(since)) for (const key of ["today", "year", today.slice(0, 7), "total"]) add(key, kind, extra);
      }
      // How much of it is simply still in the battery? Compare the level at both ends.
      const cap = +d.battery_capacity || 0, soc = this._raw(d.battery_soc), needSoc = !!(d.battery_soc && cap);
      if (needSoc) {
        const keys = Object.keys(starts).sort(), at = {};
        await Promise.all(keys.map(async (k) => {
          const r = await ws(starts[k], "hour", [d.battery_soc], ["mean"], starts[k] + 3 * 36e5).catch(() => ({}));
          at[k] = r[d.battery_soc]?.[0]?.mean ?? null;
        }));
        const ms = keys.filter((k) => /^\d{4}-/.test(k));
        keys.forEach((k) => { const next = ms[ms.indexOf(k) + 1], end = ms.includes(k) && next ? at[next] : soc; slot[k].store = at[k] == null || end == null ? null : (end - at[k]) / 100 * cap; });
      }
      for (const s of Object.values(slot)) { s.input = s.pv + s.in; s.loss = Math.max(0, s.input - s.out - (s.store || 0)); s.noSoc = needSoc && s.store == null; }
      entry.data = { slot, months: Object.keys(slot).filter((k) => /^\d{4}-/.test(k) && slot[k].input >= 0.5).sort().slice(-6), month: today.slice(0, 7) };
    } catch (_) { /* no recorder or no access: the panel says so */ }
    entry.busy = false;
    if (cache === this._cache) this._render();
  }

  /* ---- view ---- */
  _flow(color, w, up, cls = "") {
    const idle = w == null || Math.abs(w) < D_IDLE;
    return `<i class="fw ${cls}${idle ? " idle" : ""}${up ? " up" : ""}" style="--c:var(--${color});--w:${idle ? 2 : r1(clamp(2 + Math.abs(w) / 160, 2, 10))}px"></i>`;
  }
  _btn(id, cls, html, label) { return id ? `<button type="button" class="${cls}" data-mi="${esc(id)}"${label ? ` aria-label="${esc(label)}"` : ""}>${html}</button>` : `<div class="${cls}">${html}</div>`; }
  _pct(v) { return v == null ? "–" : `${this._num(v, 0)} %`; }
  _pair(a, b, d) { return a == null && b == null ? "" : a == null || b == null || a === b ? this._num(a ?? b, d) : `${this._num(a, d)} – ${this._num(b, d)}`; }

  _units(d) { return Math.max(1, d.mods.length, d.hasBat ? 2 : 1); }

  _device(d, m) {
    const mods = d.mods.map((q) => `<div class="mc">${this._btn(q.power, `mod${q.w == null || q.w < D_IDLE ? " dark" : ""}`, `<span>${esc(q.name)}</span><b>${this._w2(q.w, false)}</b><span>${[q.v != null && `${this._num(q.v, 1)} V`, q.a != null && `${this._num(q.a, 1)} A`].filter(Boolean).join(m.mini ? "<br>" : " · ") || "&nbsp;"}</span>`)}${this._flow("pvc", q.w)}</div>`).join("");
    const temp = this._raw(d.temperature), open = this._open === d.n;
    const inv = `<button type="button" class="ivt${open ? " open" : ""}" data-open="${d.n}" aria-expanded="${open}"><span class="r"><b>${esc(d.name)}</b><span>${temp == null ? "" : `${this._num(temp, 1)} °C`}</span></span><span class="r"><b class="xl">${this._pct(d.eff)}</b><b class="mid">${this._w2(d.loss, false)}</b></span><span class="r s"><span>${this._t("eff")}</span><span><u></u>${this._t("loss")}</span></span>${d.alarms.map((id) => `<span class="al">${this._t("problem", this._name(id))}</span>`).join("")}<span class="more">${this._t(open ? "close" : "details")}<ha-icon icon="mdi:chevron-${open ? "up" : "down"}"></ha-icon></span></button>`;
    const up = d.ac != null && d.ac < 0;
    const lane = `<div class="lane">${this._flow("home", d.ac, up, "full")}${this._btn(d.power, "ll", `<b>${this._w2(d.ac == null ? null : Math.abs(d.ac), false)}</b><span>${d.ac == null || Math.abs(d.ac) < D_IDLE ? this._t("idle") : up ? this._source(d, m) : this._t("into")}</span>`)}</div>`;
    let low;
    if (d.hasBat) {
      const t = this._pair(this._raw(d.battery_temp_min), this._raw(d.battery_temp_max), 1), z = this._pair(this._raw(d.cell_min), this._raw(d.cell_max), 3);
      const state = d.b == null ? "" : Math.abs(d.b) < D_IDLE ? this._t("idle") : this._t(d.b > 0 ? "discharging" : "charging", this._w2(Math.abs(d.b), false));
      low = `<div class="low two"><div class="col">${this._flow("bat", d.b, d.b > 0)}${this._btn(d.battery_soc || d.battery_power, "sto", `<span class="cel"><i style="height:${clamp(d.soc ?? 0, 0, 100)}%"></i></span><span class="tx"><span>${this._t("battery")}${d.battery_capacity ? ` ${this._num(+d.battery_capacity, 2)} kWh` : ""}</span><b class="xl">${this._pct(d.soc)}</b><span class="hi">${state.replace(/ (?=k?W)/, "\u00a0")}</span>${t ? `<span>${t} °C</span>` : ""}${z ? `<span>${this._t("cells", z)}</span>` : ""}</span>`)}</div>${lane}</div>`;
    } else if (d.switch || d.plug_temperature) {
      const t = this._raw(d.plug_temperature), s = this._st(d.switch)?.state;
      low = `<div class="low col">${this._flow("home", d.ac, up)}${this._btn(d.power, "plg", `<span>${esc(d.plug_name || this._t("plug"))}</span><b class="xl">${this._w2(d.ac, false)}</b><span class="hi">${[s === "on" || s === "off" ? this._t(s) : "", t == null ? "" : `${this._num(t, 1)} °C`].filter(Boolean).join(" · ")}</span>`)}${this._flow("home", d.ac, up)}</div>`;
    } else low = `<div class="low">${lane}</div>`;
    return `<div class="dev" data-k="d${d.n}" style="--n:${this._units(d)}"><div class="mods">${mods}</div>${inv}${low}</div>`;
  }

  _detail(d) {
    const s = this._cache[d.n], data = s?.data, now = data?.slot[this._range === "month" ? data.month : this._range];
    const kwh = (v) => `${this._num(v, Math.abs(v) >= 100 ? 0 : 2)} kWh`;
    const row = (k, v, cls = "") => `<tr class="${cls}"><td>${this._t(k)}</td><td>${kwh(v)}</td></tr>`;
    let bal = "", bars = "";
    if (d.pv_energy && d.export_energy) {
      bal = `<div class="bx"><h3>${this._t("balance")}</h3><div class="tabs">${D_RANGES.map((r) => `<button type="button" data-range="${r}" aria-pressed="${r === this._range}">${this._t(r)}</button>`).join("")}</div>${now ? `<table>${row("b_pv", now.pv)}${d.import_energy ? row("b_in", now.in) : ""}${row("b_out", now.out)}${now.store ? row(now.store > 0 ? "b_store" : "b_unstore", Math.abs(now.store)) : ""}${row("b_loss", now.loss, "sum")}</table><p>${now.input >= 0.05 ? this._t("b_share", this._pct(now.loss / now.input * 100)) : ""}${now.noSoc ? ` ${this._t("no_soc")}` : ""}</p>` : `<p>${this._t(!s || s.busy ? "loading" : "no_data")}</p>`}</div>`;
      if (data?.months.length) {
        const pct = data.months.map((k) => data.slot[k].loss / data.slot[k].input * 100), max = Math.max(20, ...pct);
        const label = (k) => new Intl.DateTimeFormat(this._lang(), { month: "short", timeZone: "UTC" }).format(Date.parse(`${k}-15`));
        bars = `<div class="bx"><h3>${this._t("monthly")}</h3><div class="mb">${data.months.map((k, i) => `<div title="${esc(`${label(k)}: ${kwh(data.slot[k].loss)} / ${kwh(data.slot[k].input)}`)}"><b>${this._pct(pct[i])}</b><span class="bh"><i style="height:${r1(pct[i] / max * 100)}%"></i></span><span>${label(k)}</span><span>${this._num(data.slot[k].loss, 1)}</span></div>`).join("")}</div></div>`;
      }
    }
    const isT = (id) => this._unit(id) === "°C" || this._unit(id) === "°F";
    const temps = [["t_inv", d.temperature], ["t_min", d.battery_temp_min], ["t_max", d.battery_temp_max], ["t_plug", d.plug_temperature]].filter(([, id]) => id).map(([k, id]) => [k === "t_plug" && d.plug_name ? esc(d.plug_name) : this._t(k), id])
      .concat(d.extras.filter((x) => isT(x.entity)).map((x) => [this._name(x.entity, x.name), x.entity])).map(([l, id]) => ({ l, id, v: this._raw(id), u: this._unit(id) || "°C" })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
    const tb = temps.length ? `<div class="bx"><h3>${this._t("temps")}</h3>${temps.map((x) => `<button type="button" class="tr" data-mi="${esc(x.id)}"><span>${x.l}</span><span class="tb"><i style="width:${r1(clamp(x.v / (x.u === "°F" ? 158 : 70) * 100, 1, 100))}%"></i></span><b>${this._num(x.v, 1)} ${x.u}</b></button>`).join("")}</div>` : "";
    const show = (id) => { const st = this._st(id); return st ? esc(this._hass.formatEntityState ? this._hass.formatEntityState(st) : `${st.state} ${this._unit(id)}`) : "–"; };
    const vals = [];
    if (d.inverter_power) vals.push([this._t("v_own"), show(d.inverter_power), d.inverter_power]);
    if (d.battery_health) vals.push([this._t("v_health"), show(d.battery_health), d.battery_health]);
    const lo = this._raw(d.cell_min), hi = this._raw(d.cell_max);
    if (lo != null && hi != null) vals.push([this._t("v_spread"), `${this._num((hi - lo) * 1000, 0)} mV`, d.cell_max]);
    d.extras.filter((x) => x.entity && !isT(x.entity)).forEach((x) => vals.push([this._name(x.entity, x.name), show(x.entity), x.entity]));
    const vb = vals.length ? `<div class="bx"><h3>${this._t("values")}</h3>${vals.map(([l, v, id]) => `<button type="button" class="vr" data-mi="${esc(id)}"><span>${l}</span><b>${v}</b></button>`).join("")}</div>` : "";
    return `<div class="dtl" data-k="t${d.n}"><div class="dh"><h2>${esc(d.name)}</h2><button type="button" data-open="${d.n}">${this._t("close")}</button></div><div class="dg">${bal}${bars}${tb}${vb}</div></div>`;
  }

  _render() {
    if (!this._hass || !this._config || !this._root) return;
    this._last = true;
    const c = this._config, m = this._model(), light = c.theme === "auto" && !this._hass.themes?.darkMode;
    this._root.className = `pv det${c.theme === "auto" ? " auto" : ""}${light ? " light" : ""}`;
    const title = c.title ? `<div class="hd"><h2>${esc(c.title)}</h2></div>` : "";
    let html;
    if (!m.devs.length) html = `${title}<p class="empty">${this._t("setup")}</p>`;
    else {
      const kp = [["modules", m.pv, "pvc"]];
      if (m.devs.some((d) => d.hasBat)) kp.push([m.bat > 0 ? "from_bat" : "to_bat", m.bat == null ? null : Math.abs(m.bat), "bat"]);
      const draws = m.ac != null && m.ac <= -D_IDLE;
      kp.push([draws ? "from_house" : "to_house", m.ac == null ? null : Math.abs(m.ac), "home"], ["loss", m.loss, "bad", m.loss != null && m.inn >= 2 * D_IDLE ? this._pct(m.loss / m.inn * 100) : ""]);
      const kpis = c.show_kpis === false ? "" : `<div class="kp">${kp.map(([k, v, col, x]) => `<div style="--c:var(--${col})"><span>${this._t(k)}</span><b>${this._w2(v, false)}${x ? ` · ${x}` : ""}</b></div>`).join("")}</div>`;
      const w = this._w2(m.ac == null ? null : Math.abs(m.ac), false);
      const meter = m.grid == null ? "" : this._btn(c.grid_power, "mt", this._t(m.grid < 0 ? "meter_out" : "meter_in", this._w2(Math.abs(m.grid), false)));
      const house = `<div class="hs"><span><b>${this._t("house")}</b>${meter}</span><b class="mid">${m.ac == null || Math.abs(m.ac) < D_IDLE ? this._t("nothing") : this._t(draws ? "draw" : "rest", w)}</b></div>`;
      const open = m.devs[this._open];
      // One row if every module gets 150 px, otherwise an even number per row so the devices line up.
      // On a phone they still share one row, just smaller, as long as each gets about 45 px.
      const units = m.devs.reduce((a, d) => a + this._units(d), 0), w0 = this._w || 1200, fit = Math.floor((w0 - 24) / 162);
      m.mini = fit < units && units > 2 && w0 < 620 && (w0 - 12) / units >= 48;
      const cols = fit >= units || m.mini ? units : Math.max(2, fit - fit % 2);
      html = `${title}${kpis}<div class="devs${m.mini ? " mini" : ""}" style="--cols:${cols}">${m.devs.map((d) => this._device(d, m)).join("")}</div>${house}${open ? this._detail(open) : ""}`;
    }
    const next = document.createElement("div");
    next.innerHTML = html;
    morph(this._root, next);
  }
}

const D_CSS = `
.det{display:flex;flex-direction:column;gap:14px;font-variant-numeric:tabular-nums}
.det button{font:inherit;color:inherit;text-align:inherit;letter-spacing:inherit;margin:0;cursor:pointer}.det b{font-weight:600}.det .xl{font-size:24px;line-height:1.2}.det .mid{font-size:18px}
.kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.kp div{padding:10px 14px;border-radius:12px;background:var(--box);border:1px solid var(--bd);border-left:4px solid var(--c)}.kp span{display:block;color:var(--tx2);font-size:13px}.kp b{font-size:22px;white-space:nowrap}
.devs{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:0}
.dev{--gap:12px;flex:var(--n) 1 min(100%,calc((100% + var(--gap))*var(--n)/var(--cols) - var(--gap) - .5px));min-width:0;display:flex;flex-direction:column}
.mods{display:flex;gap:var(--gap)}.mc{flex:1;min-width:0;display:flex;flex-direction:column}
.mod{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:108px;padding:4px;border-radius:8px;border:1.5px solid var(--pvc)!important;color:#e8edf6!important;font-size:13px;text-align:center!important;box-sizing:border-box;width:100%;
 background:linear-gradient(#22386a 1px,transparent 1px) 0 -1px/100% 25%,linear-gradient(90deg,#22386a 1px,transparent 1px) -1px 0/16.667% 100%,#14264a;transition:opacity .6s}.mod b{font-size:24px;line-height:1.2;white-space:nowrap}.mod span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mod.dark{opacity:.65}
.fw{position:relative;display:block;align-self:center;width:var(--w);height:44px;margin:3px 0;background:var(--c);flex:none}.fw.full{height:auto;flex:none;align-self:stretch}
.fw::after{content:"";position:absolute;left:50%;bottom:-1px;width:18px;height:12px;transform:translateX(-50%);background:var(--c);clip-path:polygon(0 0,100% 0,50% 100%)}.fw.up::after{bottom:auto;top:-1px;clip-path:polygon(50% 0,100% 100%,0 100%)}
.fw::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(180deg,rgba(255,255,255,.6) 0 5px,transparent 5px 20px);background-size:100% 20px;animation:dfl 1.1s linear infinite}.fw.up::before{animation-direction:reverse}
.fw.idle{background:var(--line)}.fw.idle::before,.fw.idle::after{display:none}@keyframes dfl{to{background-position:0 20px}}
.ivt,.sto,.plg{box-sizing:border-box;width:100%;border-radius:12px;background:var(--box);border:1.5px solid var(--bd);padding:10px 14px}.ivt{display:flex;flex-direction:column;gap:2px;border-color:var(--line)}.ivt.open{border-color:var(--tx2)}
.r{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.r.s,.more{font-size:12px;color:var(--tx2)}.r.s{gap:4px}.r b,.r>span{white-space:nowrap}.r u{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--bad);margin-right:3px}.more{display:flex;align-items:center;justify-content:center;margin-top:4px}.more ha-icon{--mdc-icon-size:16px}.al{font-size:13px;overflow-wrap:anywhere;border-left:3px solid var(--bad);padding-left:8px;margin-top:4px}
.low{flex:1;display:flex}.col{display:flex;flex-direction:column;flex:1;min-width:0}.low.two .col{flex:1.9;padding-bottom:50px}.sto,.plg{flex:1;min-height:134px}.sto{display:flex;gap:12px;align-items:center;border-color:var(--bat)}.plg{display:flex;flex-direction:column;justify-content:center;gap:4px;border-color:var(--home)}.sto span,.plg span{font-size:13px;color:var(--tx2)}.det .hi,.sto .xl,.plg .xl{color:var(--tx)!important}
.tx{display:flex;flex-direction:column;min-width:0}.cel{position:relative;flex:none;width:34px;height:84px;border:1.5px solid var(--tx2);border-radius:6px;padding:2px;box-sizing:border-box;display:flex;align-items:flex-end}.cel::before{content:"";position:absolute;top:-6px;left:9px;width:13px;height:4px;border-radius:2px 2px 0 0;background:var(--tx2)}.cel i{display:block;width:100%;border-radius:3px;background:var(--bat);transition:height .6s}
.lane{flex:1;display:flex;justify-content:center;gap:10px;min-width:0}.ll{align-self:center;background:none;border:0;padding:4px 0;min-width:0}.ll b,.ll span{display:block}.ll b{white-space:nowrap}.ll span{font-size:12px;color:var(--tx2)}
.hs{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 18px;border-radius:12px;border:1.5px solid var(--home);background:var(--box);margin-top:-14px}.hs>span{display:flex;flex-direction:column;gap:2px}.mt{background:none;border:0;padding:0;font-size:13px!important;color:var(--tx2)!important}
.dtl{border-top:1px solid var(--line);padding-top:14px}.dh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.dh button,.tabs button{background:none;border:1px solid var(--line);border-radius:99px;padding:6px 12px;min-height:34px}
.dg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px}.bx{padding:14px;border-radius:12px;background:var(--box);border:1px solid var(--bd);min-width:0}.bx p{margin:8px 0 0;color:var(--tx2);font-size:13px}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.tabs [aria-pressed=true]{background:var(--trk);border-color:var(--tx2)}.bx table{width:100%;border-collapse:collapse}.bx td{padding:7px 0;border-top:1px solid var(--line)}.bx td:last-child{text-align:right;white-space:nowrap}.bx tr:first-child td{border:0}.bx .sum td{font-weight:600}
.mb{display:flex;gap:8px;text-align:center}.mb>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.mb b{font-size:13px;white-space:nowrap}.mb span{font-size:12px;color:var(--tx2)}.bh{height:110px;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid var(--line)}.bh i{display:block;width:min(28px,80%);min-height:2px;background:var(--bad);border-radius:4px 4px 0 0}
.tr,.vr{display:grid;align-items:center;gap:10px;width:100%;background:none;border:0;padding:7px 0}.tr{grid-template-columns:minmax(0,1.9fr) 1fr 62px}.vr{grid-template-columns:1fr auto}.vr+.vr{border-top:1px solid var(--line)}.tr>span:first-child,.vr>span{color:var(--tx2);overflow-wrap:anywhere}.tr b,.vr b{text-align:right}.tb{height:8px;border-radius:4px;background:var(--trk);overflow:hidden}.tb i{display:block;height:100%;border-radius:4px;background:var(--mut)}.empty{margin:0;color:var(--tx2)}
@container (max-width:560px){.pv.det{padding:12px}.det .kp{grid-template-columns:1fr 1fr}.det .kp b{font-size:18px}.det .kp div{padding:8px 10px}.det .sto{padding:10px;gap:8px}.det .cel{width:28px}.det .cel::before{left:6px}.det .low.two .col{flex:2.2}.det .lane{gap:6px}.det .ivt{padding:10px}.det .r.s{font-size:11px;gap:4px}.det .r u{margin-right:3px}}
/* phone: the same picture as on a wide screen, reduced to what fits; the rest is in the details */
.pv.det:has(.mini){padding:10px 6px}.det .mini{gap:4px}.mini .dev{--gap:4px}.mini .fw{width:min(var(--w),6px);margin:2px 0}.mini .fw:not(.full){height:24px}.mini .fw::after{width:14px;height:9px}
.mini .mod{height:96px;padding:2px;gap:2px;font-size:10px;line-height:1.2}.mini .mod span{white-space:normal;overflow-wrap:anywhere}.mini .mod b{font-size:14px}
.det .mini .ivt{padding:6px 2px;gap:1px;align-items:center;text-align:center}.mini .r{flex-direction:column;align-items:center;gap:0}.mini .r b,.mini .r>span{white-space:normal}.mini .r:first-child{font-size:11px;line-height:1.25}.mini .r.s>span:first-child{display:none}.det .mini .r.s{font-size:10px}.det .mini .xl{font-size:16px}.det .mini .mid{font-size:13px}.mini .more{font-size:10px;margin-top:2px}.mini .more ha-icon{--mdc-icon-size:12px}.mini .al{font-size:10px;padding-left:4px}
.det .mini .low.two .col{flex:1;padding-bottom:26px}.det .mini .sto,.mini .plg{padding:6px 2px;min-height:112px;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center}.det .mini .cel{width:20px;height:36px}.det .mini .cel::before{top:-5px;left:4px;width:9px;height:3px}.mini .tx{align-items:center}.mini .sto span,.mini .plg span{font-size:10px;line-height:1.25}.mini .tx>span:not(.hi){display:none}.mini .plg .xl{white-space:nowrap}
.det .mini .lane{position:relative;flex:1}.mini .ll{position:absolute;top:50%;left:0;right:0;transform:translateY(-50%);padding:3px 0;text-align:center!important;background:var(--srf)}.auto .mini .ll{background:var(--ha-card-background,var(--card-background-color))}.mini .ll b{font-size:12px}.mini .ll span{font-size:10px;line-height:1.15}
@container (max-width:350px){.mini .mod b,.det .mini .plg .xl{font-size:13px}.mini .ll span{font-size:8.5px}}
@media (prefers-reduced-motion:reduce){.fw::before{animation:none}}
`;

/* ---- editor ---- */
const D_E = {
  de: {
    general: "Allgemein", devices: "Geräte (Wechselrichter)", modules: "Module", extras: "Weitere Werte", d_main: "Leistung und Temperatur", d_bat: "Speicher", d_plug: "Messdose", d_energy: "Energiezähler (für Verluste)", d_more: "Meldungen",
    title: "Titel", theme: "Aussehen", theme_dark: "Immer dunkel", theme_auto: "Wie Home Assistant", show_kpis: "Kennzahlen oben", grid_power: "Netzleistung am Hauszähler (positiv = Bezug)", invert_grid: "Vorzeichen Netz umdrehen", invert_battery: "Vorzeichen Speicher umdrehen (normal: positiv = entlädt)",
    name: "Name", power: "Leistung", voltage: "Spannung", current: "Strom", ac: "Ausgang AC (negativ = zieht Strom)", invert_power: "Vorzeichen Ausgang umdrehen", inverter_power: "Ausgang laut Wechselrichter (nur zum Vergleich)", temperature: "Temperatur Wechselrichter",
    battery_soc: "Ladestand", battery_power: "Leistung Speicher", battery_capacity: "Speichergröße (kWh)", battery_temp_min: "Kälteste Zelle", battery_temp_max: "Wärmste Zelle", cell_min: "Kleinste Zellspannung", cell_max: "Größte Zellspannung", battery_health: "Gesundheit",
    switch: "Schalter der Dose (nur Anzeige)", plug_temperature: "Temperatur der Dose", plug_name: "Name der Dose", pv_energy: "Ertrag der Module gesamt", export_energy: "Ins Haus abgegeben gesamt", import_energy: "Aus dem Haus bezogen gesamt", problems: "Warnmelder (an = Problem)", entity: "Entität",
    add: "Hinzufügen", remove: "Entfernen", up: "Nach oben", new: "Neu",
  },
  en: {
    general: "General", devices: "Devices (inverters)", modules: "Panels", extras: "More values", d_main: "Power and temperature", d_bat: "Battery", d_plug: "Metering plug", d_energy: "Energy counters (for losses)", d_more: "Notices",
    title: "Title", theme: "Appearance", theme_dark: "Always dark", theme_auto: "Follow Home Assistant", show_kpis: "Key figures on top", grid_power: "Grid power at the house meter (positive = import)", invert_grid: "Invert grid sign", invert_battery: "Invert battery sign (normal: positive = discharging)",
    name: "Name", power: "Power", voltage: "Voltage", current: "Current", ac: "AC output (negative = drawing power)", invert_power: "Invert output sign", inverter_power: "Output reported by the inverter (for comparison only)", temperature: "Inverter temperature",
    battery_soc: "State of charge", battery_power: "Battery power", battery_capacity: "Battery size (kWh)", battery_temp_min: "Coldest cell", battery_temp_max: "Warmest cell", cell_min: "Lowest cell voltage", cell_max: "Highest cell voltage", battery_health: "Health",
    switch: "Plug switch (display only)", plug_temperature: "Plug temperature", plug_name: "Plug name", pv_energy: "Total panel yield", export_energy: "Total delivered to the home", import_energy: "Total drawn from the home", problems: "Warning sensors (on = problem)", entity: "Entity",
    add: "Add", remove: "Remove", up: "Move up", new: "New",
  },
};
const txt = (name) => ({ name, selector: { text: {} } });
const flag = (name) => ({ name, selector: { boolean: {} } });
const fold = (name, icon, ...schema) => ({ type: "expandable", name: "", title: name, icon, flatten: true, schema });

class PvDetailCardEditor extends PvFlowCardEditor {
  _l(k) { const lang = (this._hass?.locale?.language || "en").split("-")[0]; return (D_E[lang] || D_E.en)[k] ?? k; }
  _data() { return { theme: "dark", show_kpis: true, ...this._config }; }
  _list(v, key) { return (Array.isArray(v) ? v : []).map((i) => (typeof i === "string" ? { [key]: i } : i || {})); }
  _devs() { return this._list(this._config.devices, "name"); }
  _shape() { return JSON.stringify(this._devs().map((d) => [(d.modules || []).length, (d.extras || []).length])); }
  _schemas() {
    const f = (t, icon, ...s) => fold(this._l(t), icon, ...s);
    return {
      general: [pair(txt("title"), { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "dark", label: this._l("theme_dark") }, { value: "auto", label: this._l("theme_auto") }] } } }), sensor("grid_power", "power"), flag("invert_grid"), flag("invert_battery"), flag("show_kpis")],
      device: [
        txt("name"),
        f("d_main", "mdi:flash", { ...sensor("power", "power"), ac: true }, flag("invert_power"), sensor("inverter_power", "power"), sensor("temperature", "temperature")),
        f("d_bat", "mdi:battery", sensor("battery_soc"), sensor("battery_power", "power"), { name: "battery_capacity", selector: { number: { min: 0, max: 1000, step: 0.01, mode: "box", unit_of_measurement: "kWh" } } }, sensor("battery_temp_min", "temperature"), sensor("battery_temp_max", "temperature"), sensor("cell_min", "voltage"), sensor("cell_max", "voltage"), sensor("battery_health")),
        f("d_plug", "mdi:power-socket-de", txt("plug_name"), { name: "switch", selector: { entity: { filter: [{ domain: ["switch", "input_boolean"] }] } } }, sensor("plug_temperature", "temperature")),
        f("d_energy", "mdi:counter", sensor("pv_energy", "energy"), sensor("export_energy", "energy"), sensor("import_energy", "energy")),
        f("d_more", "mdi:alert", { name: "problems", selector: { entity: { multiple: true, filter: [{ domain: "binary_sensor" }] } } }),
      ],
      modules: [txt("name"), sensor("power", "power"), pair(sensor("voltage", "voltage"), sensor("current", "current"))],
      extras: [{ name: "entity", selector: { entity: {} } }, txt("name")],
    };
  }
  _draw(force) {
    if (!this._hass || !this._config) return;
    const shape = this._shape();
    if (this._drawn === shape && !force) { this._sync(); return; }
    this._drawn = shape;
    this._bind = [];
    const root = this.shadowRoot, S = this._schemas(), el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    root.innerHTML = `<style>:host{display:flex;flex-direction:column;gap:8px}ha-expansion-panel{--expansion-panel-summary-padding:0 12px;--expansion-panel-content-padding:0 12px;border-radius:12px}ha-icon{color:var(--secondary-text-color)}ha-expansion-panel>:last-child{margin-bottom:12px}.item{margin-top:8px}.row{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}button{font:inherit;font-weight:500;color:var(--primary-color);background:none;border:1px solid var(--divider-color);border-radius:99px;min-height:36px;padding:0 14px;cursor:pointer}button.del{color:var(--error-color)}.add{margin-top:12px}</style>`;
    const button = (label, cls, fn) => { const b = el("button", cls); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); return b; };
    const panel = (key, title, icon) => {
      const p = el("ha-expansion-panel"); p.outlined = true; p.header = title; p.expanded = this._openPanels.has(key);
      p.addEventListener("expanded-changed", (e) => { if (e.target === p) this._openPanels[e.detail.expanded ? "add" : "delete"](key); });
      if (icon) { const i = el("ha-icon"); i.slot = "leading-icon"; i.icon = icon; p.append(i); }
      return p;
    };
    const tidy = (v) => Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== "" && x !== null && x !== false && !(Array.isArray(x) && !x.length)));
    /* One editable list; devices hold two more of them. */
    const list = (host, key, schema, get, set, title, inner) => {
      get().forEach((item, n) => {
        const id = `${key}.${n}`, name = (i) => title(i) || `${this._l("new")} ${n + 1}`;
        const q = panel(id, name(item)); q.className = "item";
        const f = this._form(schema, item, (v) => { const l = get(); l[n] = tidy(v); set(l); q.header = name(l[n]); });
        if (key === "devices") { const label = f.computeLabel; f.computeLabel = (s) => (s.ac ? this._l("ac") : s.title || label(s)); }
        this._bind.push(() => { const i = get()[n]; if (i) { f.data = i; q.header = name(i); } });
        q.append(f);
        inner?.(q, n, id);
        const row = el("div", "row"), redo = (l) => { set(l); this._draw(true); };
        if (n) row.append(button(this._l("up"), "", () => { const l = get(); [l[n - 1], l[n]] = [l[n], l[n - 1]]; redo(l); }));
        row.append(button(this._l("remove"), "del", () => redo(get().filter((_, j) => j !== n))));
        q.append(row); host.append(q);
      });
      host.append(button(`+ ${this._l("add")}`, "add", () => { this._openPanels.add(`${key}.${get().length}`); set([...get(), {}]); this._draw(true); }));
    };
    const g = panel("general", this._l("general"), "mdi:cog"), form = this._form(S.general, this._data(), (v) => this._emit({ ...this._config, ...v }));
    this._bind.push(() => { form.data = this._data(); });
    g.append(form);
    const p = panel("devices", this._l("devices"), "mdi:solar-power");
    const setDevs = (l) => this._emit({ ...this._config, devices: l });
    const label = (i) => i.name || this._hass.states[i.power || i.entity]?.attributes?.friendly_name;
    list(p, "devices", S.device, () => this._devs(), setDevs, (i) => i.name, (q, n, id) => {
      for (const [k, icon, main] of [["modules", "mdi:solar-panel", "power"], ["extras", "mdi:information", "entity"]]) {
        const sub = panel(`${id}.${k}`, this._l(k), icon); sub.className = "item";
        list(sub, `${id}.${k}`, S[k], () => this._list(this._devs()[n]?.[k], main), (l) => { const a = this._devs(); a[n] = { ...a[n], [k]: l }; setDevs(a); }, label);
        q.append(sub);
      }
    });
    root.append(g, p);
  }
}

if (!customElements.get("pv-detail-card")) {
  customElements.define("pv-detail-card", PvDetailCard);
  customElements.define("pv-detail-card-editor", PvDetailCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "pv-detail-card", name: "PV Detail Card", description: "Jedes Modul, jeder Wechselrichter und Speicher einzeln, mit Verlusten, Zellen und Temperaturen", preview: true, documentationURL: "https://github.com/pumabaer/ha-pv-flow-card" });
}
