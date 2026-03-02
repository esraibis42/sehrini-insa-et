/**
 * Şehrini İnşa Et – script.js
 *
 * Features:
 *  - Grid drawing system: click-drag to draw rectangles, snaps to grid
 *  - Random task generation each session
 *  - Task validation with custom rules per task type
 *  - Undo (Ctrl+Z or button): removes the last placed building
 *  - Select & Delete: click a placed building to select it, then use the Sil button
 *  - Hint system: auto-shows after 3 failed attempts, or on-demand via button
 *  - Custom confirm modal (no native browser alert/confirm usage)
 *  - Progress bar tracking 0-7 completed tasks
 *  - Building list with stats in the right panel
 */

/* =============================================
   CONSTANTS
   ============================================= */
const CELL_SIZE = 36;   // pixels per grid cell
const GRID_COLS = 22;   // grid width in cells
const GRID_ROWS = 17;   // grid height in cells

/* =============================================
   COLOUR PALETTE
   Order corresponds to building placement order
   ============================================= */
const PALETTE = [
  'rgba(233,69,96,0.58)',
  'rgba(245,166,35,0.58)',
  'rgba(0,212,170,0.52)',
  'rgba(123,97,255,0.58)',
  'rgba(0,180,80,0.58)',
  'rgba(83,195,255,0.55)',
  'rgba(255,102,196,0.55)',
  'rgba(255,165,0,0.52)',
];

/* =============================================
   BUILDING TYPES CATALOGUE
   Each type has a name, icon, and a factory
   function that returns a fully-defined task
   object when given a random seed.
   ============================================= */
const BUILDING_TYPES = [
  { name: 'Hastane', icon: '🏥' },
  { name: 'Eczane', icon: '💊' },
  { name: 'Okul', icon: '🏫' },
  { name: 'İtfaiye', icon: '🚒' },
  { name: 'Kütüphane', icon: '📚' },
  { name: 'Park', icon: '🌳' },
  { name: 'Belediye', icon: '🏛️' },
  { name: 'Spor Salonu', icon: '🏋️' },
  { name: 'Müze', icon: '🏺' },
  { name: 'Pazar', icon: '🏪' },
  { name: 'Karakol', icon: '🚔' },
  { name: 'Alışveriş Merkezi', icon: '🛍️' },
];

/**
 * Pick a random integer in [min, max] (inclusive).
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Return all factor pairs (w, h) where w*h === area and both fit in the grid.
 * @param {number} area
 * @returns {[number, number][]}
 */
function factorPairs(area) {
  const pairs = [];
  for (let w = 1; w <= Math.min(area, GRID_COLS); w++) {
    if (area % w === 0) {
      const h = area / w;
      if (h <= GRID_ROWS) pairs.push([w, h]);
    }
  }
  return pairs;
}

/**
 * Generate 7 random tasks for a new session.
 *
 * Task structure:
 *   name        {string}   – building name
 *   icon        {string}   – building emoji
 *   desc        {string}   – Turkish HTML description
 *   hint        {string}   – hint text (always available, shown on demand)
 *   validate    {function} – (w, h, buildings) → boolean
 *   color       {string}   – CSS fill colour (from palette)
 *
 * @returns {object[]} Array of 7 task objects
 */
function generateTasks() {
  /* Shuffle building types and pick 7 */
  const shuffled = [...BUILDING_TYPES].sort(() => Math.random() - 0.5);
  const picked = shuffled.slice(0, 7);

  /* We deliberately craft 7 task templates with varying pedagogical goals */
  const tasks = [];

  /* ---- Task 0: Simple fixed-area ---- */
  {
    const area = pickArea([6, 8, 10, 12, 15, 16, 18, 20, 24]);
    const bt = picked[0];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan bir <strong>${bt.name}</strong> çiz.`,
      hint: `Alan = genişlik × yükseklik = ${area}. Böyle dikdörtgenler: ${factorPairs(area).map(([w, h]) => `${w}×${h}`).join(', ')}.`,
      color: PALETTE[0],
      validate: (w, h) => w * h === area,
    });
  }

  /* ---- Task 1: Same area, different dimensions ---- */
  {
    const area = tasks[0].area; // intentionally same area as task 0
    const bt = picked[1];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan fakat <strong>${tasks[0].name}</strong>'neden farklı kenar uzunluklarına sahip bir <strong>${bt.name}</strong> çiz.`,
      hint: `${tasks[0].name} ile aynı alan (${area}), ama farklı boyutlar. Mevcut seçenekler: ${factorPairs(area).map(([w, h]) => `${w}×${h}`).join(', ')}.`,
      color: PALETTE[1],
      validate: (w, h, buildings) => {
        if (w * h !== area) return false;
        const prev = buildings[buildings.length - 1];
        if (!prev) return true;
        return !((w === prev.w && h === prev.h) || (w === prev.h && h === prev.w));
      },
    });
  }

  /* ---- Task 2: Fixed area, smallest perimeter ---- */
  {
    const area = pickArea([16, 25, 36, 9, 4]);
    const pairs = factorPairs(area);
    const minPerim = Math.min(...pairs.map(([w, h]) => 2 * (w + h)));
    const bestPairs = pairs.filter(([w, h]) => 2 * (w + h) === minPerim);
    const bt = picked[2];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan <strong>çevresi en küçük</strong> binayı çiz.`,
      hint: `En küçük çevre kareye yakın şekilden gelir. Alan=${area} için en iyi seçenek: ${bestPairs.map(([w, h]) => `${w}×${h} (çevre=${2 * (w + h)})`).join(' veya ')}.`,
      color: PALETTE[2],
      validate: (w, h) => w * h === area && 2 * (w + h) === minPerim,
    });
  }

  /* ---- Task 3: Fixed area, largest perimeter ---- */
  {
    const area = tasks[2].area;
    const pairs = factorPairs(area);
    const maxPerim = Math.max(...pairs.map(([w, h]) => 2 * (w + h)));
    const bt = picked[3];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan <strong>çevresi en büyük</strong> binayı çiz.`,
      hint: `En büyük çevre ince ve uzun şekilden gelir. Alan=${area} için: ${factorPairs(area).filter(([w, h]) => 2 * (w + h) === maxPerim).map(([w, h]) => `${w}×${h} (çevre=${maxPerim})`).join(' veya ')}.`,
      color: PALETTE[3],
      validate: (w, h) => {
        if (w * h !== area) return false;
        // Accept if perimeter equals max possible
        const pairs = factorPairs(area);
        const maxP = Math.max(...pairs.map(([a, b]) => 2 * (a + b)));
        return 2 * (w + h) === maxP;
      },
    });
  }

  /* ---- Task 4: Area with perimeter upper bound ---- */
  {
    const area = pickArea([24, 30, 36, 20, 18]);
    const pairs = factorPairs(area);
    const perims = pairs.map(([w, h]) => 2 * (w + h)).sort((a, b) => a - b);
    // Pick a perimeter limit that allows at least 2 valid pairs
    const limit = perims[Math.min(2, perims.length - 1)]; // 3rd-smallest perim value
    const validPairs = pairs.filter(([w, h]) => 2 * (w + h) <= limit);
    const bt = picked[4];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan ve çevresi <strong>${limit} birimden büyük olmayan</strong> bir <strong>${bt.name}</strong> çiz.`,
      hint: `Bu koşulu sağlayan dikdörtgenler: ${validPairs.map(([w, h]) => `${w}×${h} (çevre=${2 * (w + h)})`).join(', ')}.`,
      color: PALETTE[4],
      validate: (w, h) => w * h === area && 2 * (w + h) <= limit,
    });
  }

  /* ---- Task 5: Maximize perimeter with fixed area ---- */
  {
    const area = pickArea([20, 12, 18, 30]);
    const pairs = factorPairs(area);
    const maxPerim = Math.max(...pairs.map(([w, h]) => 2 * (w + h)));
    // Require perimeter ≥ maxPerim-4 to give a bit of flexibility
    const minRequired = maxPerim - 4;
    const bt = picked[5];
    tasks.push({
      ...bt,
      area,
      desc: `Alanı <strong>${area} birimkare</strong> olan <strong>çevresini mümkün olduğunca büyük</strong> yap.`,
      hint: `Çevren en az ${minRequired} birim olmalı. En uzun: ${factorPairs(area).filter(([w, h]) => 2 * (w + h) === maxPerim).map(([w, h]) => `${w}×${h}`).join(' veya ')} (çevre=${maxPerim}).`,
      color: PALETTE[5],
      validate: (w, h) => w * h === area && 2 * (w + h) >= minRequired,
    });
  }

  /* ---- Task 6 (FINAL): Free-design – city cleared, place 5+ buildings, total area ≤ 100 ---- */
  /* Each building is accepted individually. Success fires when count ≥ 5 AND total ≤ 100.      */
  tasks.push({
    name: 'Mahalle',
    icon: '🏘️',
    isFinalTask: true,
    desc: `<strong>🏘️ Serbest Tasarım!</strong><br>Şehir temizlendi, sıfırdan başlıyorsun!<br>Toplam alanı <strong>100 birimkareyi geçmeyecek</strong> şekilde en az <strong>5 bina</strong> çiz.<br><em>Her bina ayrı ayrı kabul edilir — sadece çiz!</em>`,
    hint: `İstediğin boyutta bina çizebilirsin — her bina otomatik eklenir. 5. binayı ekleyince görev tamamlanır. Toplam alanı 100'ü geçmemeye dikkat et!`,
    color: PALETTE[6],
    /* Per-building validate: only reject if this building would push total area over 100 */
    validate: (w, h, buildings) => {
      const totalArea = buildings.reduce((s, b) => s + b.w * b.h, 0) + w * h;
      return totalArea <= 100;
    },
  });


  return tasks;
}

/**
 * Pick one value from an array of area choices.
 * @param {number[]} choices
 * @returns {number}
 */
function pickArea(choices) {
  return choices[Math.floor(Math.random() * choices.length)];
}

/* =============================================
   CONSTANTS – resize handles
   ============================================= */
const HANDLE_SIZE = 9;   // px, visual size of handle square
const HANDLE_RADIUS = 13;  // px, detection radius
const HANDLE_CURSORS = {
  tl: 'nwse-resize', br: 'nwse-resize',
  tr: 'nesw-resize', bl: 'nesw-resize',
  t: 'ns-resize', b: 'ns-resize',
  l: 'ew-resize', r: 'ew-resize',
};

/* =============================================
   STATE
   ============================================= */
let TASKS = [];
let currentTaskIndex = 0;
let buildings = [];
let selectedIndex = -1;
let failureCount = 0;
let hintShown = false;

// Drawing
let isDrawing = false;
let startCell = null;
let currentRect = null;
let lastClickWasDrag = false;

// Resize
let isResizing = false;
let resizeHandleType = null;  // 'tl','tr','bl','br','t','b','l','r'
let resizeOrigBuilding = null;  // snapshot before resize
let resizePreview = null;  // { col,row,w,h } while dragging

/* =============================================
   DOM REFERENCES
   ============================================= */
const canvas = document.getElementById('grid-canvas');
const ctx = canvas.getContext('2d');
const labelOverlay = document.getElementById('label-overlay');
const taskDesc = document.getElementById('task-description');
const taskBadge = document.getElementById('task-badge');
const hintBox = document.getElementById('hint-box');
const hintText = document.getElementById('hint-text');
const feedbackEl = document.getElementById('feedback-message');
const attemptBadge = document.getElementById('attempt-badge');
const attemptCountEl = document.getElementById('attempt-count');
const liveWidth = document.getElementById('live-width');
const liveHeight = document.getElementById('live-height');
const liveArea = document.getElementById('live-area');
const livePerimeter = document.getElementById('live-perimeter');
const buildingList = document.getElementById('building-list');
const totalAreaEl = document.getElementById('total-area');
const buildingCountEl = document.getElementById('building-count');
const progressFill = document.getElementById('progress-bar-fill');
const progressText = document.getElementById('progress-text');
const successOverlay = document.getElementById('success-overlay');
const successMsg = document.getElementById('success-msg');
const nextTaskBtn = document.getElementById('next-task-btn');
const alldoneOverlay = document.getElementById('alldone-overlay');
const confirmOverlay = document.getElementById('confirm-overlay');
const confirmTitle = document.getElementById('confirm-title');
const confirmMsgEl = document.getElementById('confirm-msg');
const confirmYes = document.getElementById('confirm-yes');
const confirmNo = document.getElementById('confirm-no');

// Toolbar buttons
const undoBtn = document.getElementById('undo-btn');
const deleteBtn = document.getElementById('delete-btn');
const editBtn = document.getElementById('edit-btn');
const hintBtn = document.getElementById('hint-btn');
const resetBtn = document.getElementById('reset-btn');
const playAgainBtn = document.getElementById('play-again-btn');

/* =============================================
   CANVAS SETUP
   ============================================= */
function initCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = GRID_COLS * CELL_SIZE;
  const cssHeight = GRID_ROWS * CELL_SIZE;
  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  ctx.scale(dpr, dpr);
}

/* =============================================
   DRAWING
   ============================================= */
function drawGrid() {
  ctx.clearRect(0, 0, GRID_COLS * CELL_SIZE, GRID_ROWS * CELL_SIZE);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, GRID_ROWS * CELL_SIZE);
  grad.addColorStop(0, '#0d1b2a');
  grad.addColorStop(1, '#112233');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GRID_COLS * CELL_SIZE, GRID_ROWS * CELL_SIZE);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 0.5;
  for (let c = 0; c <= GRID_COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * CELL_SIZE, 0);
    ctx.lineTo(c * CELL_SIZE, GRID_ROWS * CELL_SIZE);
    ctx.stroke();
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * CELL_SIZE);
    ctx.lineTo(GRID_COLS * CELL_SIZE, r * CELL_SIZE);
    ctx.stroke();
  }

  // Bottom "ground" line
  ctx.strokeStyle = 'rgba(0,212,170,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GRID_ROWS * CELL_SIZE - 1);
  ctx.lineTo(GRID_COLS * CELL_SIZE, GRID_ROWS * CELL_SIZE - 1);
  ctx.stroke();
}

/* =============================================
   RESIZE HANDLE HELPERS
   ============================================= */
/** Return 8 handle descriptors {type,x,y} for building b (pixel coords). */
function getHandlePositions(b) {
  const x0 = b.col * CELL_SIZE, y0 = b.row * CELL_SIZE;
  const x1 = (b.col + b.w) * CELL_SIZE, y1 = (b.row + b.h) * CELL_SIZE;
  return [
    { type: 'tl', x: x0, y: y0 },
    { type: 'tr', x: x1, y: y0 },
    { type: 'bl', x: x0, y: y1 },
    { type: 'br', x: x1, y: y1 },
    { type: 't', x: (x0 + x1) / 2, y: y0 },
    { type: 'b', x: (x0 + x1) / 2, y: y1 },
    { type: 'l', x: x0, y: (y0 + y1) / 2 },
    { type: 'r', x: x1, y: (y0 + y1) / 2 },
  ];
}

/** Return handle type string if pixel (px,py) is within HANDLE_RADIUS of any handle, else null. */
function getHandleAtPixel(px, py, b) {
  for (const h of getHandlePositions(b)) {
    if (Math.hypot(px - h.x, py - h.y) <= HANDLE_RADIUS) return h.type;
  }
  return null;
}

/** Draw orange square handles on selected building. */
function drawHandles(b) {
  const s = HANDLE_SIZE;
  for (const h of getHandlePositions(b)) {
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#f5a623';
    ctx.fillRect(h.x - s / 2, h.y - s / 2, s, s);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(h.x - s / 2, h.y - s / 2, s, s);
  }
}

/**
 * Compute a new { col,row,w,h } from dragging handle `type` to `dragCell`.
 * origB is a snapshot of the building before the drag started.
 */
function computeResizedRect(type, origB, dragCell) {
  let col = origB.col, row = origB.row, w = origB.w, h = origB.h;
  const right = origB.col + origB.w;  // exclusive right edge (in cells)
  const bottom = origB.row + origB.h; // exclusive bottom edge

  // X axis
  if (type.includes('r') && !type.includes('l')) {
    w = Math.max(1, dragCell.col - origB.col + 1);
  } else if (type.includes('l') && !type.includes('r')) {
    col = Math.max(0, Math.min(dragCell.col, right - 1));
    w = right - col;
  }
  // Y axis
  if (type.includes('b') && !type.includes('t')) {
    h = Math.max(1, dragCell.row - origB.row + 1);
  } else if (type.includes('t') && !type.includes('b')) {
    row = Math.max(0, Math.min(dragCell.row, bottom - 1));
    h = bottom - row;
  }
  // Clamp to grid
  col = Math.max(0, col); row = Math.max(0, row);
  w = Math.min(Math.max(1, w), GRID_COLS - col);
  h = Math.min(Math.max(1, h), GRID_ROWS - row);
  return { col, row, w, h };
}

/** Overlap check excluding a specific building index (for resize validation). */
function overlapsOthers(r, excludeIdx) {
  return buildings.some((b, i) => {
    if (i === excludeIdx) return false;
    return !(r.col + r.w <= b.col || b.col + b.w <= r.col ||
      r.row + r.h <= b.row || b.row + b.h <= r.row);
  });
}

/** Get raw pixel position of a pointer event relative to the canvas. */
function eventToPixel(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = e.touches ? e.touches[0].clientX : e.clientX;
  const cy = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: cx - rect.left, y: cy - rect.top };
}

/* =============================================
   DRAWING
   ============================================= */
function drawBuildings() {
  buildings.forEach((b, i) => {
    // When this building is being resized, draw at preview position
    const db = (i === selectedIndex && isResizing && resizePreview) ? resizePreview : b;
    const x = db.col * CELL_SIZE, y = db.row * CELL_SIZE;
    const w = db.w * CELL_SIZE, h = db.h * CELL_SIZE;
    const color = PALETTE[i % PALETTE.length];

    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (w > 16 && h > 16) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    }

    if (i === selectedIndex) {
      if (isResizing) {
        // Resize-mode: animated dashed orange border, no handles
        ctx.fillStyle = 'rgba(245,166,35,0.18)';
        ctx.fillRect(x, y, w, h);
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -(Date.now() / 55) % 20;
        ctx.strokeStyle = '#f5a623';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
        ctx.setLineDash([]);
      } else {
        // Selected: orange dashed border + resize handles
        ctx.setLineDash([7, 4]);
        ctx.lineDashOffset = -(Date.now() / 50) % 22;
        ctx.strokeStyle = '#f5a623';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
        ctx.setLineDash([]);
        drawHandles(db);
      }
    }
  });
}

function drawPreview(r) {
  const x = r.col * CELL_SIZE, y = r.row * CELL_SIZE;
  const w = r.w * CELL_SIZE, h = r.h * CELL_SIZE;
  ctx.fillStyle = 'rgba(245,166,35,0.2)';
  ctx.fillRect(x, y, w, h);
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -(Date.now() / 60) % 20;
  ctx.strokeStyle = 'rgba(245,166,35,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.setLineDash([]);
}

function redraw() {
  drawGrid();
  drawBuildings();
  if (currentRect) drawPreview(currentRect);
  updateLabels();
}

/* =============================================
   BUILDING HTML LABELS
   ============================================= */
function updateLabels() {
  labelOverlay.innerHTML = '';
  buildings.forEach((b, i) => {
    // Hide label for the building currently being resized (position is in flux)
    const db = (i === selectedIndex && isResizing && resizePreview) ? resizePreview : b;
    const div = document.createElement('div');
    div.className = 'building-label';
    div.style.left = (db.col * CELL_SIZE) + 'px';
    div.style.top = (db.row * CELL_SIZE) + 'px';
    div.style.width = (db.w * CELL_SIZE) + 'px';
    div.style.height = (db.h * CELL_SIZE) + 'px';
    div.innerHTML = `
      <span class="lbl-icon">${b.icon}</span>
      <span>${b.name}</span>
      <span style="opacity:0.65;font-size:0.55rem">${db.w}×${db.h}</span>
    `;
    labelOverlay.appendChild(div);
  });
}

/* =============================================
   SELECT BUILDING BY CLICKING ON CANVAS
   ============================================= */
canvas.addEventListener('click', (e) => {
  // Only register selection click (not after a drag)
  if (lastClickWasDrag) return;

  const cell = eventToCell(e);
  let found = -1;

  // Iterate in reverse so topmost building wins
  for (let i = buildings.length - 1; i >= 0; i--) {
    const b = buildings[i];
    if (
      cell.col >= b.col && cell.col < b.col + b.w &&
      cell.row >= b.row && cell.row < b.row + b.h
    ) {
      found = i;
      break;
    }
  }

  if (found === selectedIndex) {
    // Clicking same building deselects it
    setSelected(-1);
  } else {
    setSelected(found);
  }
});

/**
 * Set the selected building index, update UI accordingly.
 * @param {number} idx – -1 to deselect
 */
function setSelected(idx) {
  selectedIndex = idx;
  deleteBtn.disabled = idx === -1;
  editBtn.disabled = idx === -1;

  document.querySelectorAll('.building-item').forEach((li, i) => {
    li.classList.toggle('selected', i === idx);
  });

  if (idx !== -1) {
    const b = buildings[idx];
    const area = b.w * b.h, perim = 2 * (b.w + b.h);
    setFeedback('info', `📌 ${b.icon} ${b.name} seçildi — Alan: ${area}, Çevre: ${perim}. Sil veya Düzenle butonunu kullanabilirsin.`);
  } else {
    setFeedback('idle', 'Çizmek için ızgaraya tıkla ve sürükle.');
  }
  redraw();
}

/* =============================================
   MOUSE COORDINATE HELPERS
   ============================================= */
function eventToCell(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const col = Math.floor((clientX - rect.left) / CELL_SIZE);
  const row = Math.floor((clientY - rect.top) / CELL_SIZE);
  return {
    col: Math.max(0, Math.min(col, GRID_COLS - 1)),
    row: Math.max(0, Math.min(row, GRID_ROWS - 1)),
  };
}

function cornersToRect(a, b) {
  return {
    col: Math.min(a.col, b.col),
    row: Math.min(a.row, b.row),
    w: Math.abs(a.col - b.col) + 1,
    h: Math.abs(a.row - b.row) + 1,
  };
}

/* =============================================
   LIVE STATS
   ============================================= */
function updateLiveStats(r) {
  if (!r) {
    liveWidth.textContent = liveHeight.textContent =
      liveArea.textContent = livePerimeter.textContent = '–';
    return;
  }
  liveWidth.textContent = r.w;
  liveHeight.textContent = r.h;
  liveArea.textContent = r.w * r.h;
  livePerimeter.textContent = 2 * (r.w + r.h);
}

/* =============================================
   TASK MANAGEMENT
   ============================================= */
function loadTask(index) {
  currentTaskIndex = index;
  failureCount = 0;
  hintShown = false;

  hintBox.classList.add('hidden');
  attemptBadge.classList.add('hidden');

  const task = TASKS[index];
  taskDesc.innerHTML = task.desc;
  hintText.textContent = task.hint;
  taskBadge.textContent = `${index + 1}/7`;

  // FINAL TASK (Option 1): clear all buildings for a fresh free-design phase
  if (task.isFinalTask) {
    buildings = [];
    setSelected(-1);
    rebuildBuildingList();
    updateTotals();
    setFeedback('info', '🏘️ Şehir temizlendi! Serbest tasarım moduna geçildi — dilediğin binaları çiz.');
  } else {
    setFeedback('idle', 'Çizmek için ızgaraya tıkla ve sürükle.');
  }
  updateProgress();
}

function updateProgress() {
  const done = currentTaskIndex;
  const total = TASKS.length;
  progressFill.style.width = ((done / total) * 100) + '%';
  progressText.textContent = `${done} / ${total} görev tamamlandı`;
}

/* =============================================
   HINT SYSTEM
   ============================================= */
function showHint() {
  hintShown = true;
  hintBox.classList.remove('hidden');
}

function updateAttemptBadge() {
  if (failureCount > 0) {
    attemptBadge.classList.remove('hidden');
    attemptCountEl.textContent = failureCount;
  } else {
    attemptBadge.classList.add('hidden');
  }
}

/* =============================================
   FEEDBACK
   ============================================= */
function setFeedback(type, msg) {
  feedbackEl.className = `feedback-${type}`;
  feedbackEl.innerHTML = msg;
}

/* =============================================
   MOUSE / TOUCH EVENT HANDLERS
   ============================================= */
canvas.addEventListener('mousedown', onPointerDown);
canvas.addEventListener('mousemove', onPointerMove);
canvas.addEventListener('mouseup', onPointerUp);
canvas.addEventListener('mouseleave', onPointerLeave);

canvas.addEventListener('touchstart', e => { e.preventDefault(); onPointerDown(e); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); onPointerMove(e); }, { passive: false });
canvas.addEventListener('touchend', e => { e.preventDefault(); onPointerUp(e); }, { passive: false });

function onPointerDown(e) {
  if (currentTaskIndex >= TASKS.length) return;
  lastClickWasDrag = false;
  const pixel = eventToPixel(e);

  // Priority 1: Check if clicking a resize handle of the selected building
  if (selectedIndex !== -1) {
    const handle = getHandleAtPixel(pixel.x, pixel.y, buildings[selectedIndex]);
    if (handle) {
      isResizing = true;
      resizeHandleType = handle;
      resizeOrigBuilding = { ...buildings[selectedIndex] };
      resizePreview = { ...buildings[selectedIndex] };
      updateLiveStats(resizePreview);
      setFeedback('drawing', '↔️ Yeniden boyutlandırıyorsun… Fareyi bırak.');
      return;
    }
  }

  // Priority 2: Start drawing a new rectangle
  isDrawing = true;
  startCell = eventToCell(e);
  currentRect = { col: startCell.col, row: startCell.row, w: 1, h: 1 };
  setFeedback('drawing', '✏️ Çiziyorsun… Fareyi bıraktığında bina hesaplanacak.');
}

function onPointerMove(e) {
  const pixel = eventToPixel(e);
  const cell = eventToCell(e);

  if (isResizing) {
    resizePreview = computeResizedRect(resizeHandleType, resizeOrigBuilding, cell);
    updateLiveStats(resizePreview);
    return; // redraw handled by master RAF loop
  }

  if (isDrawing) {
    currentRect = cornersToRect(startCell, cell);
    if (cell.col !== startCell.col || cell.row !== startCell.row) lastClickWasDrag = true;
    updateLiveStats(currentRect);
    return;
  }

  // Update cursor based on hover (no drag active)
  if (selectedIndex !== -1) {
    const handle = getHandleAtPixel(pixel.x, pixel.y, buildings[selectedIndex]);
    if (handle) { canvas.style.cursor = HANDLE_CURSORS[handle]; return; }
  }
  const onBuilding = buildings.some(b =>
    cell.col >= b.col && cell.col < b.col + b.w &&
    cell.row >= b.row && cell.row < b.row + b.h
  );
  canvas.style.cursor = onBuilding ? 'pointer' : 'crosshair';
}

function onPointerUp(e) {
  if (isResizing) {
    isResizing = false;
    if (resizePreview) {
      if (overlapsOthers(resizePreview, selectedIndex)) {
        setFeedback('error', '⚠️ Bu boyut başka binayla çakışıyor. Değişiklik iptal edildi.');
      } else {
        // Apply the resize
        Object.assign(buildings[selectedIndex], resizePreview);
        rebuildBuildingList();
        updateTotals();
        const b = buildings[selectedIndex];
        setFeedback('success', `✓ ${b.icon} ${b.name} yeniden boyutlandırıldı — Alan: ${b.w * b.h}, Çevre: ${2 * (b.w + b.h)}`);
      }
    }
    resizePreview = null;
    updateLiveStats(null);
    canvas.style.cursor = 'crosshair';
    redraw();
    return;
  }

  if (isDrawing) {
    isDrawing = false;
    if (lastClickWasDrag && currentRect && currentRect.w > 0 && currentRect.h > 0) {
      validateAndAccept(currentRect);
    }
    currentRect = null;
    updateLiveStats(null);
    redraw();
  }
}

function onPointerLeave() {
  if (isResizing) {
    isResizing = false;
    resizePreview = null;
    updateLiveStats(null);
    canvas.style.cursor = 'crosshair';
    setFeedback('info', '⬅️ Yeniden boyutlandırma iptal edildi.');
    redraw();
  } else if (isDrawing) {
    isDrawing = false;
    currentRect = null;
    updateLiveStats(null);
    setFeedback('idle', '⬅️ Çizim iptal edildi. Izgara içinde dene.');
    redraw();
  }
}

/* =============================================
   MASTER ANIMATION LOOP
   Runs continuously; redraws only when animations are active.
   ============================================= */
function masterLoop() {
  if (isDrawing || isResizing || selectedIndex !== -1) redraw();
  requestAnimationFrame(masterLoop);
}

// Kept for backward compat (called from click handler)
function startSelectionAnimation() { /* no-op: masterLoop handles it */ }

/* =============================================
   VALIDATION & ACCEPTANCE
   ============================================= */
function validateAndAccept(r) {
  if (r.w < 1 || r.h < 1) return;

  // Overlap check
  if (overlapsAny(r)) {
    failureCount++;
    updateAttemptBadge();
    if (failureCount >= 3) showHint();
    setFeedback('error', '⚠️ Bu alan başka bir binayla çakışıyor! Farklı bir yer dene.');
    return;
  }

  // Task validation
  const task = TASKS[currentTaskIndex];
  const pass = task.validate(r.w, r.h, buildings);

  if (!pass) {
    failureCount++;
    updateAttemptBadge();
    if (failureCount >= 3) showHint();
    const area = r.w * r.h;
    const perim = 2 * (r.w + r.h);
    setFeedback('error',
      `✗ Olmadı! Alan=${area} birimkare, Çevre=${perim} birim — Koşullar sağlanmadı. Tekrar dene.`
    );
    return;
  }

  // Accept the building!
  const building = {
    name: task.name,
    icon: task.icon,
    col: r.col, row: r.row,
    w: r.w, h: r.h,
  };
  buildings.push(building);
  setSelected(-1);
  addBuildingToList(building);
  updateTotals();
  redraw();

  const area = r.w * r.h;
  const perim = 2 * (r.w + r.h);

  // FINAL TASK: buildings are accepted one-by-one; success only when 5+ placed
  if (task.isFinalTask) {
    const totalArea = buildings.reduce((s, b) => s + b.w * b.h, 0);
    const remaining = Math.max(0, 5 - buildings.length);
    const areaLeft = 100 - totalArea;
    if (buildings.length >= 5) {
      // Condition met — show the completion overlay
      successMsg.textContent =
        `🏘️ Mahalle tamamlandı! ${buildings.length} bina · Toplam alan: ${totalArea}/100 birimkare`;
      successOverlay.classList.remove('hidden');
    } else {
      // Progress feedback — no overlay yet
      failureCount = 0; // reset error count on success
      updateAttemptBadge();
      setFeedback('success',
        `✓ Bina eklendi! (${area} birimkare, çevre ${perim}) — ${remaining} bina daha çiz. Kalan alan: ${areaLeft}/100`
      );
    }
    return;
  }

  // Normal tasks: show overlay immediately
  successMsg.textContent =
    `${task.icon} ${task.name} çizildi! Alan: ${area} birimkare · Çevre: ${perim} birim`;
  successOverlay.classList.remove('hidden');
}

function overlapsAny(r) {
  return buildings.some(b =>
    !(r.col + r.w <= b.col || b.col + b.w <= r.col ||
      r.row + r.h <= b.row || b.row + b.h <= r.row)
  );
}

/* =============================================
   BUILDING LIST
   ============================================= */
function addBuildingToList(b) {
  const empty = buildingList.querySelector('.empty-list-msg');
  if (empty) empty.remove();

  const area = b.w * b.h;
  const perim = 2 * (b.w + b.h);
  const idx = buildings.length - 1; // index of just-added building

  const li = document.createElement('li');
  li.className = 'building-item';
  li.dataset.idx = idx;
  li.innerHTML = `
    <div class="building-item-header">
      <span class="building-item-icon">${b.icon}</span>
      <span class="building-item-name">${b.name}</span>
    </div>
    <div class="building-item-stats">
      <span class="bstat bstat-dim">${b.w}×${b.h}</span>
      <span class="bstat bstat-area">Alan: ${area}</span>
      <span class="bstat bstat-perim">Çevre: ${perim}</span>
    </div>
  `;

  // Click list item to select the building
  li.addEventListener('click', () => {
    const i = parseInt(li.dataset.idx, 10);
    setSelected(selectedIndex === i ? -1 : i);
    startSelectionAnimation();
  });

  buildingList.appendChild(li);
}

function rebuildBuildingList() {
  buildingList.innerHTML = '';
  if (buildings.length === 0) {
    buildingList.innerHTML = '<li class="empty-list-msg">Henüz bina yok.</li>';
  } else {
    buildings.forEach(b => addBuildingToList(b));
  }
}

function updateTotals() {
  const total = buildings.reduce((s, b) => s + b.w * b.h, 0);
  totalAreaEl.textContent = total;
  buildingCountEl.textContent = buildings.length;
}

/* =============================================
   UNDO (remove last building)
   ============================================= */
function undoLast() {
  if (buildings.length === 0) return;
  buildings.pop();
  setSelected(-1);

  // Roll back task index only when NOT in the final free-design task
  const isFinal = TASKS[currentTaskIndex] && TASKS[currentTaskIndex].isFinalTask;
  if (!isFinal && currentTaskIndex > 0) {
    currentTaskIndex--;
    loadTask(currentTaskIndex);
  }

  rebuildBuildingList();
  updateTotals();
  redraw();
  setFeedback('info', '↩ Son bina geri alındı. Görevi tekrar dene.');
}

/* =============================================
   DELETE SELECTED BUILDING
   ============================================= */
function deleteSelected() {
  if (selectedIndex === -1) return;
  const idx = selectedIndex;

  // Find which task this building corresponds to
  // We need to roll back the task index if this building was completing a task
  const taskForBuilding = idx; // building i corresponds to task i (in order)
  if (currentTaskIndex > taskForBuilding) {
    currentTaskIndex = taskForBuilding;
    loadTask(currentTaskIndex);
  }

  buildings.splice(idx, 1);
  setSelected(-1);
  rebuildBuildingList();
  updateTotals();
  redraw();
  setFeedback('info', '🗑 Bina silindi. Görevi tekrar çizebilirsin.');
}

/* =============================================
   CUSTOM CONFIRM MODAL
   Replaces native window.confirm() to avoid
   the bug where it dismisses instantly.
   ============================================= */
function showConfirm(title, msg, onYes) {
  confirmTitle.textContent = title;
  confirmMsgEl.textContent = msg;
  confirmOverlay.classList.remove('hidden');

  const yes = () => {
    confirmOverlay.classList.add('hidden');
    confirmYes.removeEventListener('click', yes);
    confirmNo.removeEventListener('click', no);
    onYes();
  };
  const no = () => {
    confirmOverlay.classList.add('hidden');
    confirmYes.removeEventListener('click', yes);
    confirmNo.removeEventListener('click', no);
  };

  confirmYes.addEventListener('click', yes);
  confirmNo.addEventListener('click', no);
}

/* =============================================
   RESET
   ============================================= */
function resetApp() {
  TASKS = generateTasks();
  buildings = [];
  currentTaskIndex = 0;
  selectedIndex = -1;
  failureCount = 0;
  hintShown = false;
  isDrawing = false;
  isResizing = false;
  startCell = null;
  currentRect = null;
  resizePreview = null;
  resizeOrigBuilding = null;
  resizeHandleType = null;
  lastClickWasDrag = false;

  canvas.style.cursor = 'crosshair';
  totalAreaEl.textContent = '0';
  buildingCountEl.textContent = '0';
  deleteBtn.disabled = true;
  editBtn.disabled = true;
  successOverlay.classList.add('hidden');
  alldoneOverlay.classList.add('hidden');

  rebuildBuildingList();
  updateLiveStats(null);
  loadTask(0);
  redraw();
}

/* =============================================
   TOOLBAR BUTTON HANDLERS
   ============================================= */
resetBtn.addEventListener('click', () => {
  showConfirm(
    'Yeniden Başla?',
    'Tüm binalar ve görevler sıfırlanacak. Emin misin?',
    resetApp
  );
});

undoBtn.addEventListener('click', undoLast);

deleteBtn.addEventListener('click', () => {
  if (selectedIndex === -1) return;
  const name = buildings[selectedIndex].name;
  showConfirm(
    'Binayı Sil?',
    `${name} silinecek ve ilgili görev sıfırlanacak. Devam et?`,
    deleteSelected
  );
});

editBtn.addEventListener('click', () => {
  if (selectedIndex === -1) return;
  setFeedback('info', '↔️ Binanın köşe veya kenarlarındaki turuncu noktaları sürükleyerek yeniden boyutlandır.');
  showHint(); // also reveal the hint for this task (context-relevant)
});

hintBtn.addEventListener('click', () => {
  if (currentTaskIndex < TASKS.length) {
    showHint();
    setFeedback('info', '💡 İpucu gösterildi!');
  }
});

/* =============================================
   NEXT TASK BUTTON
   ============================================= */
nextTaskBtn.addEventListener('click', () => {
  successOverlay.classList.add('hidden');
  const next = currentTaskIndex + 1;
  if (next >= TASKS.length) {
    progressFill.style.width = '100%';
    progressText.textContent = '7 / 7 görev tamamlandı 🎉';
    alldoneOverlay.classList.remove('hidden');
  } else {
    loadTask(next);
  }
});

/* =============================================
   PLAY AGAIN
   ============================================= */
document.getElementById('play-again-btn').addEventListener('click', () => {
  alldoneOverlay.classList.add('hidden');
  resetApp();
});

/* =============================================
   KEYBOARD SHORTCUTS
   ============================================= */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (isResizing) {
      isResizing = false;
      resizePreview = null;
      canvas.style.cursor = 'crosshair';
      updateLiveStats(null);
      setFeedback('info', '⬅️ Yeniden boyutlandırma iptal edildi (Esc).');
      redraw();
    } else if (isDrawing) {
      isDrawing = false;
      currentRect = null;
      updateLiveStats(null);
      setFeedback('idle', '⬅️ Çizim iptal edildi (Esc).');
      redraw();
    } else if (selectedIndex !== -1) {
      setSelected(-1);
      redraw();
    }
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    undoLast();
  }
  if (e.key === 'Delete' && selectedIndex !== -1) {
    deleteSelected();
  }
});

/* =============================================
   INITIALISE
   ============================================= */
initCanvas();
resetApp();       // generates first random task set and renders
masterLoop();     // start the unified animation loop
