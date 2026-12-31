'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'sleep-cycle.language';
const STATE_KEY = 'sleep-cycle.state';
const SCHEMA_VERSION = 1;
const MIN_CYCLE = 80;
const MAX_CYCLE = 110;
const MODES = new Set(['wake', 'bed', 'now']);
const LATENCIES = new Set([10, 15, 20, 30]);
const LEADS = new Set([0, 15, 30]);
const CYCLE_LIST = [6, 5, 4, 3];
const PRESETS_WAKE = ['06:00', '06:30', '07:00', '07:30'];
const PRESETS_BED = ['22:30', '23:00', '23:30', '00:00'];

const DEFAULT_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  mode: 'wake',
  wakeTime: '07:00',
  bedTime: '23:00',
  latency: 15,
  cycleMin: 90,
  selectedCycles: 5,
  reminderLead: 15,
  repeatDaily: false,
  chimeEnabled: true,
  theme: 'auto',
  clockFmt: 'auto'
});

let state = loadState();
let currentLang = 'en';
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

let liveTimerId = 0;
let liveTargetMs = 0;
let liveFired = false;
let clockIntervalId = 0;
let toastTimer = 0;
let undoHandler = null;
let audioCtx = null;

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function isValidTimeStr(v) {
  return typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
}

function sanitizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    schemaVersion: SCHEMA_VERSION,
    mode: MODES.has(s.mode) ? s.mode : DEFAULT_STATE.mode,
    wakeTime: isValidTimeStr(s.wakeTime) ? s.wakeTime : DEFAULT_STATE.wakeTime,
    bedTime: isValidTimeStr(s.bedTime) ? s.bedTime : DEFAULT_STATE.bedTime,
    latency: LATENCIES.has(Number(s.latency)) ? Number(s.latency) : DEFAULT_STATE.latency,
    cycleMin: clampInt(s.cycleMin, MIN_CYCLE, MAX_CYCLE, DEFAULT_STATE.cycleMin),
    selectedCycles: CYCLE_LIST.includes(Number(s.selectedCycles)) ? Number(s.selectedCycles) : DEFAULT_STATE.selectedCycles,
    reminderLead: LEADS.has(Number(s.reminderLead)) ? Number(s.reminderLead) : DEFAULT_STATE.reminderLead,
    repeatDaily: Boolean(s.repeatDaily),
    chimeEnabled: s.chimeEnabled === undefined ? true : Boolean(s.chimeEnabled),
    theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto',
    clockFmt: ['auto', '24h', '12h'].includes(s.clockFmt) ? s.clockFmt : 'auto'
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return sanitizeState(parsed);
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function saveState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or quota full; keep running in memory.
  }
}

function applyHashParams() {
  const rawHash = location.hash ? location.hash.slice(1) : '';
  if (!rawHash) return;
  const params = new URLSearchParams(rawHash);
  const mode = params.get('mode');
  if (mode && MODES.has(mode)) state.mode = mode;
  const time = params.get('time');
  if (isValidTimeStr(time)) {
    if (state.mode === 'bed') state.bedTime = time;
    else state.wakeTime = time;
  }
  const lat = Number(params.get('latency'));
  if (LATENCIES.has(lat)) state.latency = lat;
  const cyc = Number(params.get('cycles'));
  if (CYCLE_LIST.includes(cyc)) state.selectedCycles = cyc;
}

function parseMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function modDay(mins) {
  return ((mins % 1440) + 1440) % 1440;
}

function fmt2(n) {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

function formatClock(totalMins, lang) {
  const mins = modDay(Math.round(totalMins));
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  let use12 = false;
  if (state.clockFmt === '12h') use12 = true;
  else if (state.clockFmt === '24h') use12 = false;
  else use12 = /^en-US/i.test(navigator.languages?.[0] || navigator.language || '') || lang === 'en';

  if (!use12) return `${fmt2(h24)}:${fmt2(m)}`;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${fmt2(m)} ${period}`;
}

function formatPlain24(totalMins) {
  const mins = modDay(Math.round(totalMins));
  return `${fmt2(Math.floor(mins / 60))}:${fmt2(mins % 60)}`;
}

function fmtTemplate(str, vars) {
  return String(str || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    Object.hasOwn(vars, k) ? String(vars[k]) : `{${k}}`
  );
}

function setFormattedBold(node, text) {
  node.replaceChildren();
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.append(strong);
    } else if (part) {
      node.append(document.createTextNode(part));
    }
  }
}

function t(key, vars) {
  const dict = messages[currentLang] || messages.en;
  const raw = dict[key] ?? messages.en[key] ?? key;
  return vars ? fmtTemplate(raw, vars) : raw;
}

function applyTheme() {
  const root = document.documentElement;
  if (state.theme === 'dark') root.setAttribute('data-theme', 'dark');
  else if (state.theme === 'light') root.setAttribute('data-theme', 'light');
  else root.removeAttribute('data-theme');
}

function showToast(message, durationMs = 1800, onUndo = null) {
  const toast = el('toast');
  const toastText = el('toastText');
  const toastUndo = el('toastUndo');
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  undoHandler = onUndo;
  toastText.textContent = String(message ?? '');
  if (toastUndo) {
    toastUndo.hidden = !onUndo;
    toastUndo.textContent = t('undoLabel');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  const toast = el('toast');
  if (!toast) return;
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
  undoHandler = null;
}

function getNowMinutes() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function getAnchorMinutes() {
  if (state.mode === 'wake') return parseMinutes(state.wakeTime);
  if (state.mode === 'bed') return parseMinutes(state.bedTime);
  return getNowMinutes();
}

function computeOptions() {
  const anchor = getAnchorMinutes();
  const nowMin = getNowMinutes();
  return CYCLE_LIST.map(cycles => {
    const sleepMins = cycles * state.cycleMin;
    const totalMins = sleepMins + state.latency;
    const resultMins = state.mode === 'wake' ? modDay(anchor - totalMins) : modDay(anchor + totalMins);
    const hours = Math.floor(sleepMins / 60);
    const mins = sleepMins % 60;
    let deltaFromNow = modDay(resultMins - nowMin);
    if (deltaFromNow === 0) deltaFromNow = 1440;
    const relTag = resultMins >= nowMin ? t('tonight') : t('tomorrow');
    return {
      cycles,
      sleepMins,
      totalMins,
      resultMins,
      hours,
      mins,
      deltaFromNow,
      relTag
    };
  });
}

function tagForCycles(cycles) {
  if (cycles === 5) return { text: t('optimalTag'), optimal: true };
  if (cycles === 6) return { text: t('fullRestTag'), optimal: true };
  if (cycles === 4) return { text: t('shortTag'), optimal: false };
  return { text: t('minTag'), optimal: false };
}

function renderPresets() {
  const row = el('presetRow');
  const list = state.mode === 'bed' ? PRESETS_BED : PRESETS_WAKE;
  const active = state.mode === 'bed' ? state.bedTime : state.wakeTime;
  row.replaceChildren();
  for (const val of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn' + (val === active ? ' is-active' : '');
    btn.textContent = formatClock(parseMinutes(val), currentLang);
    btn.dataset.preset = val;
    btn.onclick = () => {
      if (state.mode === 'bed') state.bedTime = val;
      else state.wakeTime = val;
      el('timeInput').value = val;
      saveState();
      renderAll();
    };
    row.append(btn);
  }
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function renderTimeline(selected) {
  const svg = el('cycleSvg');
  if (!svg) return;
  svg.replaceChildren();

  const W = 600;
  const H = 96;
  const padX = 14;
  const innerW = W - padX * 2;
  const trackY = 58;
  const maxCycles = 6;
  const maxSpan = state.latency + maxCycles * state.cycleMin;
  const xAt = min => padX + (min / maxSpan) * innerW;

  const anchor = getAnchorMinutes();
  const startMin = state.mode === 'wake' ? selected.resultMins : anchor;
  const endMin = state.mode === 'wake' ? anchor : selected.resultMins;

  el('timelineTitle').textContent = fmtTemplate(
    state.mode === 'wake' ? t('timelineWakeTitle') : t('timelineBedTitle'),
    { c: selected.cycles, h: selected.hours, m: selected.mins }
  );
  el('timelineRange').textContent = `${formatClock(startMin, currentLang)} → ${formatClock(endMin, currentLang)}`;

  // Background baseline
  svg.append(svgEl('line', {
    x1: padX, y1: trackY, x2: W - padX, y2: trackY,
    stroke: 'var(--line)', 'stroke-width': 2
  }));

  // Wind-down / latency segment
  const latX2 = xAt(state.latency);
  svg.append(svgEl('rect', {
    x: padX, y: trackY - 12, width: Math.max(8, latX2 - padX), height: 12, rx: 4,
    fill: 'none', stroke: 'var(--ink-soft)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3'
  }));

  // 6 cycle wave blocks
  for (let i = 1; i <= maxCycles; i++) {
    const mStart = state.latency + (i - 1) * state.cycleMin;
    const mEnd = mStart + state.cycleMin;
    const x1 = xAt(mStart) + 1.5;
    const x2 = xAt(mEnd) - 1.5;
    const segW = x2 - x1;
    const active = i <= selected.cycles;
    const isEnd = i === selected.cycles;

    // Gentle arch representing light → deep → REM return
    const peakY = trackY - (active ? 32 : 24);
    const d = `M ${x1.toFixed(1)} ${trackY} Q ${(x1 + segW * 0.28).toFixed(1)} ${(peakY + 4).toFixed(1)} ${(x1 + segW * 0.5).toFixed(1)} ${peakY.toFixed(1)} Q ${(x1 + segW * 0.72).toFixed(1)} ${(peakY + 4).toFixed(1)} ${x2.toFixed(1)} ${trackY} Z`;
    svg.append(svgEl('path', {
      d,
      fill: active ? 'var(--accent)' : 'var(--line)',
      'fill-opacity': active ? (isEnd ? 0.42 : 0.28) : 0.45,
      stroke: active ? 'var(--accent)' : 'var(--ink-soft)',
      'stroke-opacity': active ? 0.85 : 0.32,
      'stroke-width': active ? 1.8 : 1
    }));

    // Cycle index label
    const lbl = svgEl('text', {
      x: (x1 + segW / 2).toFixed(1),
      y: trackY + 20,
      'text-anchor': 'middle',
      fill: active ? 'var(--ink)' : 'var(--ink-soft)',
      'font-size': 12,
      'font-weight': active ? 700 : 500
    });
    lbl.textContent = String(i);
    svg.append(lbl);

    // Highlight marker at optimal wake window end of selected cycle
    if (isEnd) {
      svg.append(svgEl('circle', {
        cx: x2.toFixed(1), cy: trackY, r: 5.5,
        fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 2
      }));
      const endTag = svgEl('text', {
        x: Math.min(W - padX - 4, Math.max(padX + 20, x2)).toFixed(1),
        y: 16,
        'text-anchor': i === 6 ? 'end' : 'middle',
        fill: 'var(--accent)',
        'font-size': 12,
        'font-weight': 700
      });
      endTag.textContent = formatClock(endMin, currentLang);
      svg.append(endTag);
    }
  }
}

function getAlertMinutes(selected) {
  return modDay(selected.resultMins - state.reminderLead);
}

function nextOccurrenceDate(totalMins) {
  const now = new Date();
  const target = new Date(now);
  const mins = modDay(totalMins);
  target.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  if (target.getTime() <= now.getTime() + 10000) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

function renderReminder(selected) {
  const isWakeMode = state.mode === 'wake';
  el('reminderKicker').textContent = isWakeMode ? t('reminderTitle') : t('reminderWakeTitle');
  el('reminderText').textContent = formatClock(selected.resultMins, currentLang);
  const alertMins = getAlertMinutes(selected);
  const alertStr = formatClock(alertMins, currentLang);
  el('reminderNote').textContent = state.reminderLead === 0
    ? t('reminderAlertNow', { t: alertStr })
    : t('reminderAlertAt', { t: alertStr });
  el('reminderLead').value = String(state.reminderLead);
  el('repeatDaily').checked = state.repeatDaily;
  el('chimeEnabled').checked = state.chimeEnabled;
  el('toggleTimer').textContent = liveTimerId ? t('timerStop') : t('timerStart');
  el('toggleTimer').classList.toggle('is-running', Boolean(liveTimerId));
}

function renderResults(options) {
  const grid = el('resultsGrid');
  grid.replaceChildren();
  el('resultsTitle').textContent = state.mode === 'wake' ? t('resultsWake') : t('resultsBed');

  for (const opt of options) {
    const isSelected = opt.cycles === state.selectedCycles;
    const tag = tagForCycles(opt.cycles);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'result-card' + (isSelected ? ' is-selected' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSelected));
    btn.dataset.cycles = String(opt.cycles);

    const top = document.createElement('div');
    top.className = 'result-card-top';
    const badge = document.createElement('span');
    badge.className = 'cycle-badge';
    badge.textContent = t('cyclesUnit', { n: opt.cycles });
    const q = document.createElement('span');
    q.className = 'quality-tag' + (tag.optimal ? ' is-optimal' : '');
    q.textContent = tag.text;
    top.append(badge, q);

    const timeEl = document.createElement('strong');
    timeEl.className = 'result-time';
    timeEl.setAttribute('dir', 'ltr');
    timeEl.textContent = formatClock(opt.resultMins, currentLang);

    const meta = document.createElement('span');
    meta.className = 'result-meta';
    const totalStr = t('sleepTotal', { h: opt.hours, m: opt.mins });
    if (state.mode === 'now') {
      meta.textContent = totalStr;
    } else if (state.mode === 'wake') {
      meta.textContent = `${totalStr} · ${opt.relTag}`;
    } else {
      meta.textContent = `${totalStr} · ${t('inLabel', { h: Math.floor(opt.totalMins / 60), m: opt.totalMins % 60 })}`;
    }

    btn.append(top, timeEl, meta);
    btn.onclick = () => {
      state.selectedCycles = opt.cycles;
      saveState();
      if (liveTimerId) stopLiveTimer();
      renderAll();
    };
    grid.append(btn);
  }
}

function renderModeControls() {
  for (const btn of document.querySelectorAll('.mode-btn')) {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  const isNow = state.mode === 'now';
  el('timePanel').hidden = isNow;
  el('nowPanel').hidden = !isNow;
  el('cycleHint').textContent = t('cycleHintFmt', { c: state.cycleMin });

  if (isNow) {
    el('nowClock').textContent = formatClock(getNowMinutes(), currentLang);
    el('nowSub').textContent = t('nowSub');
  } else {
    el('timeLabel').textContent = state.mode === 'wake' ? t('labelWake') : t('labelBed');
    el('timeInput').value = state.mode === 'wake' ? state.wakeTime : state.bedTime;
    renderPresets();
  }

  for (const pill of document.querySelectorAll('.pill-btn')) {
    pill.classList.toggle('is-active', Number(pill.dataset.latency) === state.latency);
  }
}

function renderAll() {
  applyTheme();
  renderModeControls();
  const options = computeOptions();
  const selected = options.find(o => o.cycles === state.selectedCycles) || options[1];
  renderResults(options);
  renderTimeline(selected);
  renderReminder(selected);
  el('themeSelect').value = state.theme;
  el('clockFmt').value = state.clockFmt;
  el('cycleMinInput').value = String(state.cycleMin);
}

// RFC 5545 .ics calendar export with VALARM (works 100% offline on iOS/Android/Desktop)
function toIcsUtc(date) {
  return date.getUTCFullYear() +
    fmt2(date.getUTCMonth() + 1) +
    fmt2(date.getUTCDate()) + 'T' +
    fmt2(date.getUTCHours()) +
    fmt2(date.getUTCMinutes()) +
    fmt2(date.getUTCSeconds()) + 'Z';
}

function toIcsLocal(date) {
  return date.getFullYear() +
    fmt2(date.getMonth() + 1) +
    fmt2(date.getDate()) + 'T' +
    fmt2(date.getHours()) +
    fmt2(date.getMinutes()) + '00';
}

function escapeIcsText(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function exportIcsFile() {
  const options = computeOptions();
  const selected = options.find(o => o.cycles === state.selectedCycles) || options[1];
  const start = nextOccurrenceDate(selected.resultMins);
  const end = new Date(start.getTime() + 15 * 60000);
  const stamp = toIcsUtc(new Date());
  const uid = `sleep-cycle-${start.getTime()}-${selected.cycles}@taione.local`;
  const title = state.mode === 'wake'
    ? t('icsTitleBed', { c: selected.cycles })
    : t('icsTitleWake', { c: selected.cycles });
  const desc = t('icsDesc', { c: selected.cycles, h: selected.hours, m: selected.mins, l: state.latency });
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TaiOne//Sleep Cycle Calc//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${toIcsLocal(start)}`,
    `DTEND:${toIcsLocal(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(desc)}`
  ];
  if (state.repeatDaily) lines.push('RRULE:FREQ=DAILY');
  lines.push(
    'BEGIN:VALARM',
    `TRIGGER:-PT${state.reminderLead}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );
  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  triggerBlobDownload(blob, `sleep-cycle-${formatPlain24(selected.resultMins).replace(':', '')}.ics`);
  showToast(t('icsDownloaded'));
}

// Gentle Web Audio chime (created on demand, closed cleanly)
function playSoftChime() {
  if (!state.chimeEnabled) return;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (audioCtx) {
      try { audioCtx.close(); } catch {}
    }
    audioCtx = new AudioCtor();
    const ctx = audioCtx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.28);
      gain.gain.setValueAtTime(0.0001, now + i * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.28 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.28 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.28);
      osc.stop(now + i * 0.28 + 0.95);
    });
    setTimeout(() => {
      if (audioCtx === ctx) {
        try { ctx.close(); } catch {}
        audioCtx = null;
      }
    }, 1500);
  } catch {
    // Ignore autoplay restriction errors.
  }
}

function stopLiveTimer() {
  if (liveTimerId) {
    clearInterval(liveTimerId);
    liveTimerId = 0;
  }
  liveTargetMs = 0;
  liveFired = false;
  if (audioCtx) {
    try { audioCtx.close(); } catch {}
    audioCtx = null;
  }
  el('liveBanner').hidden = true;
  el('toggleTimer').textContent = t('timerStart');
  el('toggleTimer').classList.remove('is-running');
}

function tickLiveTimer() {
  const remainingMs = liveTargetMs - Date.now();
  if (remainingMs <= 0) {
    el('liveCountdown').textContent = '00:00:00';
    el('liveStatusText').textContent = t('reminderLiveReached');
    if (!liveFired) {
      liveFired = true;
      playSoftChime();
      showToast(t('reminderLiveReached'), 4000);
    }
    return;
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  el('liveCountdown').textContent = `${fmt2(h)}:${fmt2(m)}:${fmt2(s)}`;
  el('liveStatusText').textContent = t('reminderLiveRunning');
}

function toggleLiveTimer() {
  if (liveTimerId) {
    stopLiveTimer();
    return;
  }
  const options = computeOptions();
  const selected = options.find(o => o.cycles === state.selectedCycles) || options[1];
  const alertDate = nextOccurrenceDate(getAlertMinutes(selected));
  liveTargetMs = alertDate.getTime();
  liveFired = false;
  el('liveBanner').hidden = false;
  el('toggleTimer').textContent = t('timerStop');
  el('toggleTimer').classList.add('is-running');
  tickLiveTimer();
  liveTimerId = setInterval(tickLiveTimer, 1000);
}

// Share schedule summary + deep link (R053 + R102)
function buildSharePayload() {
  const options = computeOptions();
  const selected = options.find(o => o.cycles === state.selectedCycles) || options[1];
  const targetStr = formatClock(getAnchorMinutes(), currentLang);
  const resStr = formatClock(selected.resultMins, currentLang);
  const summary = state.mode === 'wake'
    ? t('shareSummaryWake', { target: targetStr, t: resStr, c: selected.cycles, h: selected.hours, m: selected.mins, l: state.latency })
    : t('shareSummaryBed', { target: targetStr, t: resStr, c: selected.cycles, h: selected.hours, m: selected.mins, l: state.latency });
  const hash = new URLSearchParams({
    mode: state.mode,
    time: state.mode === 'bed' ? state.bedTime : state.wakeTime,
    latency: String(state.latency),
    cycles: String(selected.cycles)
  }).toString();
  const shareUrl = location.protocol === 'file:' ? '' : `${location.origin}${location.pathname}#${hash}`;
  return { summary, shareUrl, fullText: shareUrl ? `${summary}\n${shareUrl}` : summary };
}

async function copyFallback(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t('shareCopied'));
      return true;
    }
  } catch {
    // Fallback below.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) {
      showToast(t('shareCopied'));
      return true;
    }
  } catch {}
  showToast(text.slice(0, 80));
  return false;
}

async function shareSchedule() {
  const { summary, shareUrl, fullText } = buildSharePayload();
  if (typeof navigator.share === 'function' && shareUrl) {
    try {
      await navigator.share({ title: t('appTitle'), text: summary, url: shareUrl });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  await copyFallback(fullText);
}

// JSON backup / restore / reset with Undo
function exportJsonBackup() {
  const payload = JSON.stringify({ app: 'sleep-cycle', exportedAt: new Date().toISOString(), state }, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, 'sleep-cycle-backup.json');
  showToast(t('backupExported'));
}

function importJsonBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      const candidate = parsed?.state && typeof parsed.state === 'object' ? parsed.state : parsed;
      if (!candidate || typeof candidate !== 'object') throw Error('Invalid');
      state = sanitizeState(candidate);
      saveState();
      renderAll();
      showToast(t('backupImported'));
    } catch {
      showToast(t('backupInvalid'), 2800);
    }
  };
  reader.onerror = () => showToast(t('backupInvalid'), 2800);
  reader.readAsText(file, 'utf-8');
}

function resetDefaults() {
  const previous = { ...state };
  state = { ...DEFAULT_STATE };
  saveState();
  stopLiveTimer();
  renderAll();
  showToast(t('resetDone'), 4500, () => {
    state = sanitizeState(previous);
    saveState();
    renderAll();
  });
}

// Localization wiring
const language = el('language');
const dialog = el('helpDialog');

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function translate() {
  currentLang = choice || detectLanguage(navigator.languages, navigator.language);
  const dict = messages[currentLang] || messages.en;
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appTitle;
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  el('language').setAttribute('aria-label', dict.language);
  el('help').setAttribute('aria-label', dict.help);
  el('close').setAttribute('aria-label', dict.close);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    const val = dict[key];
    if (typeof val !== 'string') continue;
    if (key === 'howBody1' || key === 'howBody2') setFormattedBold(node, val);
    else node.textContent = val;
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'sleep-cycle', v: ver, lang: currentLang });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  el('crashMessage').textContent = t('crashMsg');
  el('crashReset').textContent = t('crashBtn');
  renderAll();
}

// Global error escape hatch
function showCrashBanner() {
  const banner = el('crashBanner');
  if (!banner) return;
  el('crashMessage').textContent = t('crashMsg');
  el('crashReset').textContent = t('crashBtn');
  banner.hidden = false;
}

window.addEventListener('error', () => showCrashBanner());
window.addEventListener('unhandledrejection', () => showCrashBanner());

el('crashReset').onclick = () => {
  try { localStorage.removeItem(STATE_KEY); } catch {}
  state = { ...DEFAULT_STATE };
  el('crashBanner').hidden = true;
  renderAll();
};

// Event wiring
el('version').textContent = RELEASE;
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();
el('toastUndo').onclick = () => {
  const fn = undoHandler;
  hideToast();
  if (typeof fn === 'function') fn();
};

for (const btn of document.querySelectorAll('.mode-btn')) {
  btn.onclick = () => {
    state.mode = btn.dataset.mode;
    saveState();
    if (liveTimerId) stopLiveTimer();
    renderAll();
  };
}

el('timeInput').addEventListener('input', () => {
  const v = el('timeInput').value;
  if (!isValidTimeStr(v)) return;
  if (state.mode === 'bed') state.bedTime = v;
  else state.wakeTime = v;
  saveState();
  renderAll();
});

function nudgeTime(delta) {
  const key = state.mode === 'bed' ? 'bedTime' : 'wakeTime';
  const next = formatPlain24(parseMinutes(state[key]) + delta);
  state[key] = next;
  el('timeInput').value = next;
  saveState();
  renderAll();
}
el('stepDown').onclick = () => nudgeTime(-15);
el('stepUp').onclick = () => nudgeTime(15);

for (const pill of document.querySelectorAll('.pill-btn')) {
  pill.onclick = () => {
    const v = Number(pill.dataset.latency);
    if (!LATENCIES.has(v)) return;
    state.latency = v;
    saveState();
    renderAll();
  };
}

el('reminderLead').onchange = () => {
  const v = Number(el('reminderLead').value);
  if (!LEADS.has(v)) return;
  state.reminderLead = v;
  saveState();
  if (liveTimerId) stopLiveTimer();
  renderAll();
};

el('repeatDaily').onchange = () => {
  state.repeatDaily = el('repeatDaily').checked;
  saveState();
};

el('chimeEnabled').onchange = () => {
  state.chimeEnabled = el('chimeEnabled').checked;
  saveState();
};

el('exportIcs').onclick = exportIcsFile;
el('toggleTimer').onclick = toggleLiveTimer;
el('shareBtn').onclick = shareSchedule;

el('themeSelect').onchange = () => {
  state.theme = el('themeSelect').value;
  saveState();
  applyTheme();
};

el('clockFmt').onchange = () => {
  state.clockFmt = el('clockFmt').value;
  saveState();
  renderAll();
};

el('cycleMinInput').onchange = () => {
  state.cycleMin = clampInt(el('cycleMinInput').value, MIN_CYCLE, MAX_CYCLE, 90);
  el('cycleMinInput').value = String(state.cycleMin);
  saveState();
  renderAll();
};

el('exportJson').onclick = exportJsonBackup;
el('importJson').onchange = e => {
  importJsonBackup(e.target.files?.[0]);
  e.target.value = '';
};
el('resetPrefs').onclick = resetDefaults;

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (event.key === '?' && !dialog.open) {
    event.preventDefault();
    dialog.showModal();
  }
});

// Keep "Sleep now" clock fresh every 30s with proper cleanup
clockIntervalId = setInterval(() => {
  if (state.mode === 'now') renderAll();
}, 30000);

window.addEventListener('pagehide', () => {
  if (clockIntervalId) { clearInterval(clockIntervalId); clockIntervalId = 0; }
  if (liveTimerId) { clearInterval(liveTimerId); liveTimerId = 0; }
  if (audioCtx) {
    try { audioCtx.close(); } catch {}
    audioCtx = null;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (state.mode === 'now') renderAll();
    if (liveTimerId) tickLiveTimer();
  }
});

window.addEventListener('hashchange', () => {
  if (!location.hash) return;
  applyHashParams();
  if (liveTimerId) stopLiveTimer();
  renderAll();
});

// Initial boot
applyHashParams();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
