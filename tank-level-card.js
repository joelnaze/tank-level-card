/* tank-level-card : carte Lovelace pour le capteur de niveau de cuve à fuel (sans dépendance).
 *
 * Configuration minimale (les entités du capteur TANK-LEVEL-C6 sont trouvées automatiquement) :
 *   type: custom:tank-level-card
 *
 * Paramètres facultatifs : name, layout (full | compact : réservoir + batterie seulement), et pour forcer une entité : level, depth, low, high, battery ;
 * min / max : entités « number » des seuils, affichées comme repères sur le réservoir.
 */
class TankLevelCard extends HTMLElement {
  setConfig(config) {
    this._config = config;
    if (!this.shadowRoot) this.attachShadow({mode: "open"});
    const uid = "t" + Math.random().toString(36).slice(2, 8);
    this.shadowRoot.innerHTML = `
      <style>
        :host { --c1: #ffc247; --c2: #b36b00; --glow: transparent; }
        ha-card { padding: 16px; overflow: hidden; }
        .title { font-size: 1.05em; font-weight: 500; color: var(--secondary-text-color); margin-bottom: 4px; }
        .row { display: flex; align-items: center; gap: 18px; }
        svg.tank { width: 130px; flex: none; overflow: visible; }
        .shell { fill: var(--card-background-color, #fff); fill-opacity: .35; stroke: var(--primary-text-color); stroke-opacity: .55; stroke-width: 3; }
        .alarm .shell { stroke: var(--c2); filter: drop-shadow(0 0 6px var(--glow)); animation: pulse 1.6s ease-in-out infinite; }
        .water { transition: transform 1.2s cubic-bezier(.4,0,.2,1); }
        .wave1 { animation: slide 6s linear infinite; }
        .wave2 { animation: slide 9s linear infinite reverse; opacity: .5; }
        .glass { fill: #fff; fill-opacity: .16; }
        .tick { stroke: var(--secondary-text-color); stroke-width: 1.5; opacity: .7; }
        .ticklbl { fill: var(--secondary-text-color); font-size: 9px; }
        .mark { stroke-width: 1.6; stroke-dasharray: 4 3; }
        .info { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
        .pct { font-size: 2.6em; font-weight: 600; line-height: 1; color: var(--primary-text-color); }
        .pct small { font-size: .45em; font-weight: 500; color: var(--secondary-text-color); margin-left: 2px; }
        .badge { align-self: flex-start; padding: 3px 12px; border-radius: 14px; color: #fff; font-size: .85em; font-weight: 500; background: #43a047; }
        .meta { display: flex; flex-direction: column; gap: 4px; font-size: .92em; color: var(--secondary-text-color); }
        .meta b { color: var(--primary-text-color); font-weight: 500; }
        .batt { display: flex; align-items: center; gap: 6px; }
        .pcttext { display: none; font-size: 26px; font-weight: 700; fill: var(--primary-text-color); text-anchor: middle;
                   paint-order: stroke; stroke: var(--card-background-color, #000); stroke-width: 4px; stroke-linejoin: round; }
        .compact { padding: 12px 16px; text-align: center; }
        .compact .row { flex-direction: column; gap: 6px; }
        .compact svg.tank { width: 96px; }
        .compact .pcttext { display: block; }
        .compact .pct, .compact .badge, .compact #depth, .compact #ticks, .compact #marks { display: none; }
        .compact .info { align-items: center; }
        @keyframes slide { to { transform: translateX(-40px); } }
        @keyframes pulse { 50% { stroke-opacity: .25; } }
        @media (prefers-reduced-motion: reduce) { .wave1, .wave2, .alarm .shell { animation: none; } .water { transition: none; } }
      </style>
      <ha-card>
        <div class="title"></div>
        <div class="row">
          <svg class="tank" viewBox="0 0 150 200">
            <defs>
              <linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style="stop-color: var(--c1)"/><stop offset="1" style="stop-color: var(--c2)"/>
              </linearGradient>
              <clipPath id="${uid}c"><rect x="16" y="12" width="84" height="176" rx="16"/></clipPath>
            </defs>
            <rect class="shell" x="16" y="12" width="84" height="176" rx="16"/>
            <g clip-path="url(#${uid}c)">
              <g class="water" id="water" style="transform: translateY(176px)">
                <g class="wave2"><path d="M-40 12 Q-30 4 -20 12 T0 12 T20 12 T40 12 T60 12 T80 12 T100 12 T120 12 T140 12 V200 H-40Z" fill="url(#${uid}g)"/></g>
                <g class="wave1"><path d="M-40 10 Q-30 2 -20 10 T0 10 T20 10 T40 10 T60 10 T80 10 T100 10 T120 10 T140 10 V200 H-40Z" fill="url(#${uid}g)"/></g>
              </g>
              <rect class="glass" x="24" y="18" width="10" height="164" rx="5"/>
            </g>
            <text id="pctsvg" class="pcttext" x="58" y="108"></text>
            <g id="ticks"></g>
            <g id="marks"></g>
          </svg>
          <div class="info">
            <div class="pct"><span id="pct">—</span><small>%</small></div>
            <div class="badge" id="state">—</div>
            <div class="meta">
              <div id="depth"></div>
              <div class="batt" id="batt"></div>
            </div>
          </div>
        </div>
      </ha-card>`;
    const ticks = this.shadowRoot.getElementById("ticks");
    const NS = "http://www.w3.org/2000/svg";
    [0, 25, 50, 75, 100].forEach(v => {
      const y = 188 - 176 * v / 100;
      const l = document.createElementNS(NS, "line");
      l.setAttribute("class", "tick"); l.setAttribute("x1", 104); l.setAttribute("x2", 112);
      l.setAttribute("y1", y); l.setAttribute("y2", y); ticks.appendChild(l);
      const t = document.createElementNS(NS, "text");
      t.setAttribute("class", "ticklbl"); t.setAttribute("x", 116); t.setAttribute("y", y + 3);
      t.textContent = v; ticks.appendChild(t);
    });
  }

  static getStubConfig() { return {name: "Cuve"}; }
  static getConfigElement() { return document.createElement("tank-level-card-editor"); }

  /* Trouve les entités de l'appareil TANK-LEVEL-C6 d'après leur nom (« … Level », « … Depth », etc.). */
  _auto(hass) {
    if (this._autoDone) return this._autoEnt;
    const ent = {};
    let ids = null;
    const devs = hass.devices || {};
    const devId = Object.keys(devs).find(id => {
      const d = devs[id];
      return d.model === "TANK-LEVEL-C6" || /tank-level-c6/i.test(d.name_by_user || d.name || "");
    });
    if (devId && hass.entities) {
      ids = Object.values(hass.entities).filter(e => e.device_id === devId).map(e => e.entity_id);
    } else {
      ids = Object.keys(hass.states).filter(id =>
        /tank-level-c6/i.test((hass.states[id].attributes.friendly_name || "") + id));
    }
    for (const id of ids) {
      const st = hass.states[id];
      if (!st) continue;
      const n = (st.attributes.friendly_name || id).toLowerCase();
      if (/low level$/.test(n)) ent.low = id;
      else if (/high level$/.test(n)) ent.high = id;
      else if (/depth$/.test(n)) ent.depth = id;
      else if (/level$/.test(n)) ent.level = id;
      else if (/batterie$|battery$/.test(n)) ent.battery = id;
    }
    if (ent.level) { this._autoDone = true; this._autoEnt = ent; }
    return ent;
  }

  set hass(hass) {
    if (!this._config || !this.shadowRoot) return;
    const c = Object.assign({}, this._auto(hass), this._config);
    if (!c.level) {
      this.shadowRoot.querySelector(".title").textContent =
        "Capteur TANK-LEVEL-C6 introuvable : renseigner « level: » dans la configuration";
      return;
    }
    const num = id => {
      const st = id && hass.states[id];
      const v = st ? parseFloat(st.state) : NaN;
      return isNaN(v) ? null : v;
    };
    const on = id => !!(id && hass.states[id] && hass.states[id].state === "on");
    const level = num(c.level), depth = num(c.depth), batt = num(c.battery);
    const low = on(c.low), high = on(c.high);
    const root = this.shadowRoot, q = x => root.querySelector(x);
    const [c1, c2, glow, label, bg] = low ? ["#ff8a80", "#c62828", "#ff5252", "Niveau bas", "#d32f2f"]
      : high ? ["#e1a8ee", "#7b1fa2", "#ba68c8", "Niveau haut", "#8e24aa"]
      : ["#ffc247", "#b36b00", "transparent", "Normal", "#43a047"];
    this.style.setProperty("--c1", c1); this.style.setProperty("--c2", c2); this.style.setProperty("--glow", glow);
    const compact = c.layout === "compact";
    q("ha-card").classList.toggle("alarm", low || high);
    q("ha-card").classList.toggle("compact", compact);
    q("svg.tank").setAttribute("viewBox", compact ? "0 0 116 200" : "0 0 150 200");
    q("#pctsvg").textContent = level === null ? "—" : Math.round(level) + " %";

    q(".title").textContent = c.name || "Cuve à fuel";
    const lv = level === null ? 0 : Math.max(0, Math.min(100, level));
    q("#water").style.transform = `translateY(${176 * (1 - lv / 100)}px)`;
    q("#pct").textContent = level === null ? "—" : Math.round(level);
    const badge = q("#state");
    badge.textContent = label; badge.style.background = bg;
    q("#depth").innerHTML = depth === null ? "" : `Profondeur <b>${Math.round(depth)} mm</b>`;
    q("#batt").innerHTML = batt === null ? "" :
      `<svg width="26" height="12" viewBox="0 0 26 12"><rect x="0.5" y="0.5" width="22" height="11" rx="2.5" fill="none" stroke="currentColor"/>`
      + `<rect x="23" y="3.5" width="2.5" height="5" rx="1" fill="currentColor"/>`
      + `<rect x="2" y="2" width="${(19 * Math.max(0, Math.min(100, batt))) / 100}" height="8" rx="1.5" fill="${batt <= 20 ? "#d32f2f" : "#43a047"}"/></svg><b>${Math.round(batt)} %</b>`;

    const marks = q("#marks");
    marks.innerHTML = "";
    const addMark = (id, color) => {
      const v = num(id);
      if (v === null) return;
      const y = 188 - 176 * Math.max(0, Math.min(100, v)) / 100;
      marks.innerHTML += `<line class="mark" x1="12" x2="104" y1="${y}" y2="${y}" stroke="${color}"/>`;
    };
    addMark(c.min, "#d32f2f"); addMark(c.max, "#8e24aa");
  }

  getCardSize() { return 3; }
}
/* Éditeur visuel (formulaire dans le sélecteur de cartes) : tout est facultatif, détection automatique. */
const TANK_SCHEMA = [
  {name: "name", selector: {text: {}}},
  {name: "layout", selector: {select: {mode: "dropdown", options: [
    {value: "full", label: "Complète"}, {value: "compact", label: "Résumée (réservoir + batterie)"}]}}},
  {name: "level", selector: {entity: {domain: "sensor"}}},
  {name: "depth", selector: {entity: {domain: "sensor"}}},
  {name: "low", selector: {entity: {domain: "binary_sensor"}}},
  {name: "high", selector: {entity: {domain: "binary_sensor"}}},
  {name: "battery", selector: {entity: {domain: "sensor"}}},
  {name: "min", selector: {entity: {domain: "number"}}},
  {name: "max", selector: {entity: {domain: "number"}}},
];
const TANK_LABELS = {
  name: "Nom (facultatif)",
  layout: "Affichage",
  level: "Niveau % (auto si vide)",
  depth: "Profondeur (auto si vide)",
  low: "Alarme niveau bas (auto si vide)",
  high: "Alarme niveau haut (auto si vide)",
  battery: "Batterie (auto si vide)",
  min: "Seuil bas, repère sur le réservoir (facultatif)",
  max: "Seuil haut, repère sur le réservoir (facultatif)",
};
class TankLevelCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this._render(); }
  set hass(hass) { this._hass = hass; if (this._form) this._form.hass = hass; }
  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = sch => TANK_LABELS[sch.name] || sch.name;
      this._form.addEventListener("value-changed", ev => {
        this.dispatchEvent(new CustomEvent("config-changed",
          {detail: {config: Object.assign({type: this._config.type}, ev.detail.value)}, bubbles: true, composed: true}));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = TANK_SCHEMA;
    this._form.data = this._config;
  }
}
customElements.define("tank-level-card-editor", TankLevelCardEditor);
customElements.define("tank-level-card", TankLevelCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tank-level-card", name: "Tank level card", preview: true,
  description: "Niveau de cuve à fuel : réservoir, alarmes, profondeur, batterie (entités détectées automatiquement)",
});
