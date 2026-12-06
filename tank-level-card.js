/* tank-level-card v1.1.0 : carte Lovelace pour le capteur de niveau de cuve à fuel (sans dépendance).
 *
 * Configuration minimale (les entités du capteur TANK-LEVEL-C6 sont trouvées automatiquement) :
 *   type: custom:tank-level-card
 *
 * Paramètres facultatifs : name, layout (full | compact : réservoir + batterie seulement, un clic déplie la carte complète),
 * shape (rectangle | cylinder_vertical | cylinder_horizontal : sinon lue sur l'entité « Shape » de l'appareil),
 * stale_hours (au-delà, la mesure est jugée ancienne, 13 h par défaut),
 * maintenance (input_boolean ou switch du mode maintenance, input_boolean.cuve_maintenance par défaut : bouton sur la carte),
 * et pour forcer une entité : level, volume, depth, low, high, battery, fault ;
 * min / max : entités « number » des seuils, affichées comme repères sur le réservoir.
 *
 * Le niveau (level) est un niveau en VOLUME. Pour un cylindre couché, la hauteur du liquide
 * dessinée est déduite du volume (le niveau n'est pas proportionnel à la hauteur).
 */

/* ---------- Géométrie ---------- */
function tlNormShape(s) {
  s = String(s || "").toLowerCase();
  if (/horiz|couch|lying/.test(s)) return "cylinder_horizontal";
  if (/cyl|vert/.test(s)) return "cylinder_vertical";
  return "rectangle";
}

/* Fraction de l'aire d'un disque occupée sous la hauteur relative y (0 à 1). */
function tlArea(y) {
  const t = 1 - 2 * y;
  return (Math.acos(t) - t * Math.sqrt(Math.max(0, 1 - t * t))) / Math.PI;
}

/* Hauteur relative (0 à 1) correspondant à un volume relatif p (0 à 1). */
function tlVolToHeight(p, horizontal) {
  p = Math.max(0, Math.min(1, p));
  if (!horizontal) return p;
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (tlArea(m) < p) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/* Zone de remplissage du dessin (coordonnées SVG) selon la forme. */
function tlGeom(shape, compact) {
  if (shape === "cylinder_horizontal") {
    return {shape, horiz: true, x0: 10, x1: 160, yT: 20, yB: 120, w: compact ? 170 : 200, h: 140, tickX: 164};
  }
  const vert = shape === "cylinder_vertical";
  return {shape, horiz: false, x0: 16, x1: 100, yT: vert ? 14 : 12, yB: vert ? 186 : 188,
          w: compact ? 116 : 150, h: 200, tickX: 104};
}

function tlFmtAge(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return m + " min";
  const h = Math.round(m / 60);
  if (h < 48) return h + " h";
  return Math.round(h / 24) + " j";
}

class TankLevelCard extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._key = null;
    if (!this.shadowRoot) this.attachShadow({mode: "open"});
    this._uid = "t" + Math.random().toString(36).slice(2, 8);
    this.shadowRoot.innerHTML = `
      <style>
        :host { --c1: #ffc247; --c2: #b36b00; --glow: transparent; }
        ha-card { padding: 16px; overflow: hidden; position: relative; container-type: inline-size; }
        .title { padding-right: 24px; font-size: 1.05em; font-weight: 500; color: var(--secondary-text-color); margin-bottom: 4px; }
        /* Étroit : réservoir centré, infos dessous et centrées. Large : côte à côte, infos à gauche. */
        .row { display: flex; flex-direction: column; align-items: center; gap: 12px; }
        svg.tank { width: 130px; max-width: 100%; flex: none; overflow: visible; }
        svg.tank.h { width: 190px; }
        .shell { fill: var(--card-background-color, #fff); fill-opacity: .35; stroke: var(--primary-text-color); stroke-opacity: .55; stroke-width: 3; }
        .cap { fill: none; stroke: var(--primary-text-color); stroke-opacity: .35; stroke-width: 2; }
        .alarm .shell { stroke: var(--c2); filter: drop-shadow(0 0 6px var(--glow)); animation: pulse 1.6s ease-in-out infinite; }
        .water { transition: transform 1.2s cubic-bezier(.4,0,.2,1); }
        .dim .water { opacity: .45; }
        .wave1 { animation: slide 6s linear infinite; }
        .wave2 { animation: slide 9s linear infinite reverse; opacity: .5; }
        .glass { fill: #fff; fill-opacity: .16; }
        .tick { stroke: var(--secondary-text-color); stroke-width: 1.5; opacity: .7; }
        .ticklbl { fill: var(--secondary-text-color); font-size: 9px; }
        .mark { stroke-width: 1.6; stroke-dasharray: 4 3; }
        .info { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; min-width: 0; }
        .badge { align-self: center; padding: 3px 12px; border-radius: 14px; color: #fff; font-size: .85em; font-weight: 500; background: #43a047; }
        .meta { display: flex; flex-direction: column; gap: 4px; font-size: .92em; color: var(--secondary-text-color); }
        .meta b { color: var(--primary-text-color); font-weight: 500; }
        .batt { display: flex; align-items: center; justify-content: center; gap: 6px; }
        @container (min-width: 380px) {
          ha-card:not(.compact) .row:not(.h) { flex-direction: row; gap: 18px; }
          ha-card:not(.compact) .row:not(.h) .info { align-items: flex-start; text-align: left; }
          ha-card:not(.compact) .row:not(.h) .badge { align-self: flex-start; }
          ha-card:not(.compact) .row:not(.h) .batt { justify-content: flex-start; }
        }
        @container (min-width: 460px) {
          ha-card:not(.compact) .row.h { flex-direction: row; gap: 18px; }
          ha-card:not(.compact) .row.h .info { align-items: flex-start; text-align: left; }
          ha-card:not(.compact) .row.h .badge { align-self: flex-start; }
          ha-card:not(.compact) .row.h .batt { justify-content: flex-start; }
        }
        .dim .pcttext { opacity: .75; }
        .pcttext { font-size: 28px; font-weight: 700; fill: var(--primary-text-color); text-anchor: middle;
                   paint-order: stroke; stroke: var(--card-background-color, #000); stroke-width: 4px; stroke-linejoin: round; }
        .maint { position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; padding: 0; border: none; border-radius: 50%;
                 display: inline-flex; align-items: center; justify-content: center; background: transparent;
                 color: var(--secondary-text-color); opacity: .4; cursor: pointer; }
        .maint:hover { opacity: 1; }
        .maint[hidden] { display: none; }
        .maint svg { width: 16px; height: 16px; fill: currentColor; }
        .maint.on { color: #ef6c00; opacity: 1; background: rgba(239, 108, 0, .14); }
        .clickable { cursor: pointer; }
        .compact { padding: 12px 16px; text-align: center; }
        .compact .row { flex-direction: column; gap: 6px; }
        .compact svg.tank { width: 96px; }
        .compact svg.tank.h { width: 150px; }
        .compact .badge, .compact #remain, .compact #age, .compact #ticks, .compact #marks { display: none; }
        .compact .badge.issue { display: block; align-self: center; }
        .compact .info { align-items: center; }
        @keyframes slide { to { transform: translateX(-40px); } }
        @keyframes pulse { 50% { stroke-opacity: .25; } }
        @media (prefers-reduced-motion: reduce) { .wave1, .wave2, .alarm .shell { animation: none; } .water { transition: none; } }
      </style>
      <ha-card>
        <button class="maint" id="maint" type="button" hidden><svg viewBox="0 0 24 24"><path d="M22.7 19L13.6 9.9C14.5 7.6 14 4.9 12.1 3C10.1 1 7.1 0.6 4.7 1.7L9 6L6 9L1.6 4.7C0.4 7.1 0.9 10.1 2.9 12.1C4.8 14 7.5 14.5 9.9 13.6L19 22.7C19.4 23.1 20 23.1 20.4 22.7L22.7 20.4C23.1 20 23.1 19.3 22.7 19Z"/></svg></button>
        <div class="title"></div>
        <div class="row">
          <svg class="tank" viewBox="0 0 150 200"></svg>
          <div class="info">
            <div class="badge" id="state">—</div>
            <div class="meta">
              <div id="remain"></div>
              <div id="age"></div>
              <div class="batt" id="batt"></div>
            </div>
          </div>
        </div>
      </ha-card>`;
    this._expanded = false;
    this.shadowRoot.querySelector("ha-card").addEventListener("click", () => {
      if (this._config.layout !== "compact") return;
      this._expanded = !this._expanded;
      if (this._hass) this.hass = this._hass;
    });
    this.shadowRoot.querySelector("#maint").addEventListener("click", ev => {
      ev.stopPropagation();
      if (this._hass && this._maintEnt) {
        this._hass.callService("homeassistant", "toggle", {entity_id: this._maintEnt});
      }
    });
  }

  static getStubConfig() { return {name: "Cuve"}; }
  static getConfigElement() { return document.createElement("tank-level-card-editor"); }

  /* Dessine le réservoir (corps, vagues, graduations) pour la forme et la disposition données. */
  _rebuild(g) {
    const uid = this._uid, NS = "http://www.w3.org/2000/svg";
    const wave = (base, amp) => {
      let d = `M-40 ${base} Q-30 ${base - amp} -20 ${base}`;
      for (let x = 0; x <= 260; x += 20) d += ` T${x} ${base}`;
      return d + " V300 H-40Z";
    };
    let shell, clip, glass, extra = "";
    if (g.shape === "cylinder_horizontal") {
      shell = `<rect class="shell" x="10" y="20" width="150" height="100" rx="30"/>`;
      clip = `<rect x="10" y="20" width="150" height="100" rx="30"/>`;
      glass = `<rect class="glass" x="32" y="28" width="106" height="9" rx="4.5"/>`;
    } else if (g.shape === "cylinder_vertical") {
      const d = "M16 24 A42 10 0 0 1 100 24 V176 A42 10 0 0 1 16 176 Z";
      shell = `<path class="shell" d="${d}"/>`;
      clip = `<path d="${d}"/>`;
      glass = `<rect class="glass" x="24" y="28" width="10" height="148" rx="5"/>`;
      extra = `<ellipse class="cap" cx="58" cy="24" rx="42" ry="10"/>`;
    } else {
      shell = `<rect class="shell" x="16" y="12" width="84" height="176" rx="16"/>`;
      clip = `<rect x="16" y="12" width="84" height="176" rx="16"/>`;
      glass = `<rect class="glass" x="24" y="18" width="10" height="164" rx="5"/>`;
    }
    const svg = this.shadowRoot.querySelector("svg.tank");
    svg.setAttribute("viewBox", `0 0 ${g.w} ${g.h}`);
    svg.classList.toggle("h", g.horiz);
    this.shadowRoot.querySelector(".row").classList.toggle("h", g.horiz);
    svg.innerHTML = `
      <defs>
        <linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style="stop-color: var(--c1)"/><stop offset="1" style="stop-color: var(--c2)"/>
        </linearGradient>
        <clipPath id="${uid}c">${clip}</clipPath>
      </defs>
      ${shell}
      <g clip-path="url(#${uid}c)">
        <g class="water" id="water" style="transform: translateY(${g.yB - 12}px)">
          <g class="wave2"><path d="${wave(12, 8)}" fill="url(#${uid}g)"/></g>
          <g class="wave1"><path d="${wave(10, 8)}" fill="url(#${uid}g)"/></g>
        </g>
        ${glass}
      </g>
      ${extra}
      <text id="pctsvg" class="pcttext" x="${(g.x0 + g.x1) / 2}" y="${(g.yT + g.yB) / 2 + 8}"></text>
      <g id="ticks"></g>
      <g id="marks"></g>`;
    const ticks = svg.querySelector("#ticks");
    [0, 25, 50, 75, 100].forEach(v => {
      const y = g.yB - (g.yB - g.yT) * tlVolToHeight(v / 100, g.horiz);
      const l = document.createElementNS(NS, "line");
      l.setAttribute("class", "tick"); l.setAttribute("x1", g.tickX); l.setAttribute("x2", g.tickX + 8);
      l.setAttribute("y1", y); l.setAttribute("y2", y); ticks.appendChild(l);
      const t = document.createElementNS(NS, "text");
      t.setAttribute("class", "ticklbl"); t.setAttribute("x", g.tickX + 12); t.setAttribute("y", y + 3);
      t.textContent = v; ticks.appendChild(t);
    });
  }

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
      else if (/volume( mazout| fuel)?$|litres?$|liters?$/.test(n)) ent.volume = id;
      else if (/shape$|forme$/.test(n)) ent.shape_entity = id;
      else if (/fault$|d[ée]faut$/.test(n)) ent.fault = id;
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
    this._hass = hass;
    const stateOf = id => (id ? hass.states[id] : undefined);
    const num = id => {
      const st = stateOf(id);
      const v = st ? parseFloat(st.state) : NaN;
      return isNaN(v) ? null : v;
    };
    const on = id => !!(stateOf(id) && stateOf(id).state === "on");
    const level = num(c.level), depth = num(c.depth), volume = num(c.volume), batt = num(c.battery);
    const low = on(c.low), high = on(c.high), fault = on(c.fault);
    const root = this.shadowRoot, q = x => root.querySelector(x);

    /* Ancienneté de la dernière mesure reçue (l'ESP dort entre deux réveils) */
    const lvSt = stateOf(c.level);
    const ts = lvSt && (lvSt.last_reported || lvSt.last_updated);
    const ageMs = ts ? Date.now() - Date.parse(ts) : null;
    const staleH = Number(c.stale_hours) > 0 ? Number(c.stale_hours) : 13;
    const stale = ageMs !== null && !isNaN(ageMs) && ageMs > staleH * 3600e3;
    const noData = level === null;

    /* Forme : configuration, sinon entité « Shape » de l'appareil */
    const shapeEnt = stateOf(c.shape_entity);
    const shape = tlNormShape(c.shape || (shapeEnt && shapeEnt.state));
    const compactCfg = c.layout === "compact";
    const compact = compactCfg && !this._expanded; /* en mode résumé, un clic déplie la carte complète */
    const key = shape + (compact ? "c" : "f");
    if (this._key !== key) {
      this._key = key;
      this._geom = tlGeom(shape, compact);
      this._rebuild(this._geom);
    }
    const g = this._geom;

    /* État affiché : l'ordre donne la priorité des messages */
    let c1, c2, glow, label, bg, dim = false, alarm = false, issue = true;
    if (noData) {
      [c1, c2, glow, label, bg, dim] = ["#cfd8dc", "#78909c", "transparent", fault ? "Capteur en défaut" : "Pas de mesure", "#757575", true];
    } else if (fault) {
      [c1, c2, glow, label, bg, dim] = ["#ffc247", "#b36b00", "transparent", "Capteur en défaut", "#ef6c00", true];
    } else if (stale) {
      [c1, c2, glow, label, bg, dim] = ["#ffc247", "#b36b00", "transparent", `Mesure ancienne (${tlFmtAge(ageMs)})`, "#ef6c00", true];
    } else if (low) {
      [c1, c2, glow, label, bg, alarm] = ["#ff8a80", "#c62828", "#ff5252", "Niveau bas", "#d32f2f", true];
    } else if (high) {
      [c1, c2, glow, label, bg, alarm] = ["#e1a8ee", "#7b1fa2", "#ba68c8", "Niveau haut", "#8e24aa", true];
    } else {
      [c1, c2, glow, label, bg, issue] = ["#ffc247", "#b36b00", "transparent", "Normal", "#43a047", false];
    }
    this.style.setProperty("--c1", c1); this.style.setProperty("--c2", c2); this.style.setProperty("--glow", glow);
    q("ha-card").classList.toggle("alarm", alarm);
    q("ha-card").classList.toggle("dim", dim);
    q("ha-card").classList.toggle("compact", compact);
    q("ha-card").classList.toggle("clickable", compactCfg);
    q("#pctsvg").textContent = noData ? "—" : Math.round(level) + " %";

    q(".title").textContent = c.name || "Cuve à fuel";
    /* Hauteur du liquide dessinée : le niveau est un volume, converti en hauteur selon la forme */
    const frac = noData ? 0 : tlVolToHeight(Math.max(0, Math.min(100, level)) / 100, g.horiz);
    q("#water").style.transform = `translateY(${g.yT - 12 + (g.yB - g.yT) * (1 - frac)}px)`;
    const badge = q("#state");
    badge.textContent = label; badge.style.background = bg;
    badge.classList.toggle("issue", issue);
    /* Litres restants ; à défaut d'entité volume, la profondeur */
    const vSt = stateOf(c.volume);
    const vUnit = (vSt && vSt.attributes.unit_of_measurement) || "L";
    q("#remain").innerHTML = volume !== null
      ? `Restant <b>${Math.round(volume).toLocaleString("fr-FR")} ${vUnit}</b>`
      : (depth === null ? "" : `Profondeur <b>${Math.round(depth)} mm</b>`);
    q("#age").innerHTML = ageMs === null || isNaN(ageMs) ? "" : `Mesure il y a <b>${tlFmtAge(ageMs)}</b>`;
    q("#batt").innerHTML = batt === null ? "" :
      `<svg width="26" height="12" viewBox="0 0 26 12"><rect x="0.5" y="0.5" width="22" height="11" rx="2.5" fill="none" stroke="currentColor"/>`
      + `<rect x="23" y="3.5" width="2.5" height="5" rx="1" fill="currentColor"/>`
      + `<rect x="2" y="2" width="${(19 * Math.max(0, Math.min(100, batt))) / 100}" height="8" rx="1.5" fill="${batt <= 20 ? "#d32f2f" : "#43a047"}"/></svg><b>${Math.round(batt)} %</b>`;

    /* Bouton de maintenance : l'ESP reste éveillé tant qu'elle est activée (mises à jour OTA, tests) */
    this._maintEnt = c.maintenance || (hass.states["input_boolean.cuve_maintenance"] ? "input_boolean.cuve_maintenance" : null);
    const mBtn = q("#maint"), mSt = stateOf(this._maintEnt), mOn = !!mSt && mSt.state === "on";
    mBtn.hidden = !mSt;
    mBtn.classList.toggle("on", mOn);
    mBtn.setAttribute("title", mOn
      ? "Maintenance activée : l'ESP reste éveillé. Cliquer pour désactiver"
      : "Maintenance : cliquer pour garder l'ESP éveillé (mises à jour, tests), la batterie se vide plus vite");

    const marks = q("#marks");
    marks.innerHTML = "";
    const addMark = (id, color) => {
      const v = num(id);
      if (v === null) return;
      const y = g.yB - (g.yB - g.yT) * tlVolToHeight(Math.max(0, Math.min(100, v)) / 100, g.horiz);
      marks.innerHTML += `<line class="mark" x1="${g.x0 - 4}" x2="${g.x1 + 4}" y1="${y}" y2="${y}" stroke="${color}"/>`;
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
  {name: "shape", selector: {select: {mode: "dropdown", options: [
    {value: "rectangle", label: "Rectangulaire"},
    {value: "cylinder_vertical", label: "Cylindrique vertical"},
    {value: "cylinder_horizontal", label: "Cylindrique couché (horizontal)"}]}}},
  {name: "stale_hours", selector: {number: {min: 1, max: 240, step: 1, mode: "box"}}},
  {name: "level", selector: {entity: {domain: "sensor"}}},
  {name: "volume", selector: {entity: {domain: "sensor"}}},
  {name: "depth", selector: {entity: {domain: "sensor"}}},
  {name: "low", selector: {entity: {domain: "binary_sensor"}}},
  {name: "high", selector: {entity: {domain: "binary_sensor"}}},
  {name: "fault", selector: {entity: {domain: "binary_sensor"}}},
  {name: "maintenance", selector: {entity: {domain: ["input_boolean", "switch"]}}},
  {name: "battery", selector: {entity: {domain: "sensor"}}},
  {name: "min", selector: {entity: {domain: "number"}}},
  {name: "max", selector: {entity: {domain: "number"}}},
];
const TANK_LABELS = {
  name: "Nom (facultatif)",
  layout: "Affichage",
  shape: "Forme de la cuve (auto si vide)",
  stale_hours: "Mesure jugée ancienne après (heures, 13 par défaut)",
  level: "Niveau % en volume (auto si vide)",
  volume: "Volume restant en litres (auto si vide)",
  depth: "Profondeur, si pas de volume (auto si vide)",
  low: "Alarme niveau bas (auto si vide)",
  high: "Alarme niveau haut (auto si vide)",
  fault: "Défaut capteur (auto si vide)",
  maintenance: "Bouton maintenance (input_boolean.cuve_maintenance si vide)",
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
  description: "Niveau de cuve à fuel : réservoir (rectangulaire ou cylindrique), alarmes, défaut capteur, litres restants, batterie (entités détectées automatiquement)",
});
