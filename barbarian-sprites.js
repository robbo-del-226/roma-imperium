/**
 * barbarian-sprites.js
 * Zero-dependency 2x oversampled Canvas 2D sprite cache & unit renderer
 * Designed for ROMA CONDITA VII (128x128 chunk-cached 2.5D isometric engine)
 */

export const BARB_PALETTE = {
  thatchLight: '#6F644F',
  thatchMid:   '#5C5343',
  thatchSmoke: '#3B342B',
  daubLight:   '#C8B99E',
  daubShadow:  '#8D7F68',
  oakLight:    '#624A36',
  oakDark:     '#3C2C1F',
  earthLight:  '#6A5944',
  earthDark:   '#463A2B',
  woadBlue:    '#2B4C7E',
  ochre:       '#C28B32',
  crimson:     '#8C2D2D',
  iron:        '#585D63',
  goldLight:   'rgba(255, 210, 150, 0.24)', // Golden-hour top-left key light
  coolShadow:  'rgba(24, 34, 48, 0.34)'     // Ambient cool ground/side shadow
};

export const BARB_BUILDINGS = {
  halla:       { id: 'halla',       name: "Chieftain's Hall",   footprint: [3, 3], hp: 900, w: 192, h: 168, ax: 96, ay: 122 },
  roundhouse:  { id: 'roundhouse',  name: 'Wattle Roundhouse',  footprint: [2, 2], hp: 320, w: 128, h: 120, ax: 64, ay: 88  },
  palisade:    { id: 'palisade',    name: 'Timber Palisade',    footprint: [2, 2], hp: 480, w: 132, h: 132, ax: 66, ay: 94  },
  bloomery:    { id: 'bloomery',    name: 'Bloomery Smithy',    footprint: [2, 2], hp: 360, w: 128, h: 116, ax: 64, ay: 86  },
  muster_camp: { id: 'muster_camp', name: 'Raider Muster Camp', footprint: [3, 2], hp: 420, w: 176, h: 140, ax: 88, ay: 102 },
  nemeton:     { id: 'nemeton',     name: 'Sacred Grove',       footprint: [3, 3], hp: 400, w: 192, h: 164, ax: 96, ay: 120 },
  ruin_barb:   { id: 'ruin_barb',   name: 'Burned Timber Ruin', footprint: [2, 2], hp: 0,   w: 128, h: 96,  ax: 64, ay: 68  },
  ruin_roman:  { id: 'ruin_roman',  name: 'Crumbled Masonry',   footprint: [2, 2], hp: 0,   w: 128, h: 96,  ax: 64, ay: 68  }
};

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

// Helper: isometric diamond ground footprint / dirt pad
function drawIsoPad(ctx, cx, cy, rx, ry, fill, edge) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

// Helper: painterly reed thatch streaks with hearth smoke darkening
function strokeThatch(ctx, x, y, w, h, seed = 11) {
  const rand = seededRand(seed);
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const px = x + rand() * w;
    const py = y + rand() * h;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(42, 35, 28, 0.35)' : 'rgba(155, 140, 112, 0.28)';
    ctx.lineWidth = 1 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (rand() - 0.5) * 3, py + 7 + rand() * 8);
    ctx.stroke();
  }
  ctx.restore();
}

// Helper: painted Celtic/Germanic oval shield prop with iron boss
function drawOvalShield(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = BARB_PALETTE.oakDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.65, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iron shield boss
  ctx.fillStyle = BARB_PALETTE.iron;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildSpriteCanvas(spec, drawFn) {
  const scale = 2; // 2x oversampling for crisp high-DPI mobile Canvas rendering
  const canvas = document.createElement('canvas');
  canvas.width = spec.w * scale;
  canvas.height = spec.h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  drawFn(ctx, spec.ax, spec.ay);
  return { canvas, spec };
}

/**
 * Call once during startup to pre-render all barbarian buildings and ruins.
 */
export function createBarbarianSpriteCache() {
  const cache = {};

  // 1. CHIEFTAIN'S HALL (Halla)
  cache.halla = buildSpriteCanvas(BARB_BUILDINGS.halla, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 80, 40, BARB_PALETTE.earthLight, BARB_PALETTE.earthDark);

    // Cast golden-hour shadow to bottom-right
    ctx.fillStyle = BARB_PALETTE.coolShadow;
    ctx.beginPath();
    ctx.ellipse(cx + 16, cy + 4, 68, 28, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Bowed oak timber walls (lit left face, shaded right face)
    ctx.fillStyle = BARB_PALETTE.oakLight;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 6);
    ctx.quadraticCurveTo(cx - 28, cy + 16, cx + 6, cy + 20);
    ctx.lineTo(cx + 6, cy - 16);
    ctx.lineTo(cx - 56, cy - 38);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = BARB_PALETTE.oakDark;
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy + 20);
    ctx.lineTo(cx + 56, cy - 6);
    ctx.lineTo(cx + 56, cy - 38);
    ctx.lineTo(cx + 6, cy - 16);
    ctx.closePath();
    ctx.fill();

    // Steep smoked-thatch boat roof
    const roofGrad = ctx.createLinearGradient(cx - 60, cy - 92, cx + 60, cy - 12);
    roofGrad.addColorStop(0, BARB_PALETTE.thatchSmoke);
    roofGrad.addColorStop(0.35, BARB_PALETTE.thatchLight);
    roofGrad.addColorStop(1, BARB_PALETTE.thatchMid);
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 64, cy - 32);
    ctx.quadraticCurveTo(cx - 20, cy - 88, cx - 2, cy - 94);
    ctx.lineTo(cx + 54, cy - 68);
    ctx.quadraticCurveTo(cx + 62, cy - 42, cx + 64, cy - 30);
    ctx.lineTo(cx + 6, cy - 8);
    ctx.closePath();
    ctx.fill();
    strokeThatch(ctx, cx - 54, cy - 86, 108, 66, 101);

    // Golden-hour rim highlight on top-left thatch slope
    ctx.fillStyle = BARB_PALETTE.goldLight;
    ctx.beginPath();
    ctx.moveTo(cx - 60, cy - 34);
    ctx.quadraticCurveTo(cx - 20, cy - 84, cx - 2, cy - 90);
    ctx.lineTo(cx + 8, cy - 76);
    ctx.lineTo(cx - 42, cy - 28);
    ctx.closePath();
    ctx.fill();

    // Crossed horse-head gable finials
    ctx.strokeStyle = BARB_PALETTE.oakLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 82); ctx.lineTo(cx + 6, cy - 106);
    ctx.moveTo(cx + 4, cy - 82);  ctx.lineTo(cx - 12, cy - 104);
    ctx.stroke();

    // Painted oval shields hung under eaves
    const shieldColors = [BARB_PALETTE.woadBlue, BARB_PALETTE.crimson, BARB_PALETTE.ochre, BARB_PALETTE.woadBlue];
    shieldColors.forEach((col, i) => {
      drawOvalShield(ctx, cx - 42 + i * 14, cy - 12 + i * 6, 5.5, col);
    });
  });

  // 2. WATTLE ROUNDHOUSE
  cache.roundhouse = buildSpriteCanvas(BARB_BUILDINGS.roundhouse, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 48, 24, BARB_PALETTE.earthLight);

    ctx.fillStyle = BARB_PALETTE.coolShadow;
    ctx.beginPath();
    ctx.ellipse(cx + 10, cy + 3, 36, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cylindrical wattle-and-daub wall
    const wallGrad = ctx.createLinearGradient(cx - 28, cy, cx + 28, cy);
    wallGrad.addColorStop(0, BARB_PALETTE.daubLight);
    wallGrad.addColorStop(0.55, '#B2A388');
    wallGrad.addColorStop(1, BARB_PALETTE.daubShadow);
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 28, 13, 0, 0, Math.PI);
    ctx.lineTo(cx - 28, cy - 22);
    ctx.ellipse(cx, cy - 22, 28, 13, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Mud splash base gradient
    ctx.fillStyle = 'rgba(70, 58, 43, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 28, 13, 0, 0, Math.PI);
    ctx.lineTo(cx - 28, cy - 2);
    ctx.ellipse(cx, cy - 2, 28, 10, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Dark timber doorway
    ctx.fillStyle = '#251C14';
    ctx.fillRect(cx - 14, cy - 14, 10, 17);

    // Conical reed-thatch roof
    const coneGrad = ctx.createLinearGradient(cx - 36, cy - 68, cx + 36, cy - 14);
    coneGrad.addColorStop(0, BARB_PALETTE.thatchLight);
    coneGrad.addColorStop(0.65, BARB_PALETTE.thatchMid);
    coneGrad.addColorStop(1, BARB_PALETTE.thatchSmoke);
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 72);
    ctx.lineTo(cx + 38, cy - 20);
    ctx.ellipse(cx, cy - 20, 38, 17, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    strokeThatch(ctx, cx - 28, cy - 62, 56, 42, 202);
  });

  // 3. TIMBER PALISADE & WATCH-SCAFFOLD
  cache.palisade = buildSpriteCanvas(BARB_BUILDINGS.palisade, (ctx, cx, cy) => {
    const rand = seededRand(303);
    drawIsoPad(ctx, cx, cy, 52, 26, BARB_PALETTE.earthDark);

    // Earth rampart bank
    ctx.fillStyle = BARB_PALETTE.earthLight;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sharpened oak log stakes with natural height jitter
    for (let i = -5; i <= 5; i++) {
      const sx = cx + i * 7.5;
      const sy = cy + Math.abs(i) * 2.2 - 6;
      const h = 28 + rand() * 8;
      ctx.fillStyle = i < 1 ? BARB_PALETTE.oakLight : BARB_PALETTE.oakDark;
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy);
      ctx.lineTo(sx - 3, sy - h);
      ctx.lineTo(sx, sy - h - 6);
      ctx.lineTo(sx + 3, sy - h);
      ctx.lineTo(sx + 3, sy);
      ctx.closePath();
      ctx.fill();
    }

    // Raised watch-scaffold platform
    ctx.strokeStyle = BARB_PALETTE.oakDark;
    ctx.lineWidth = 3.5;
    [[-16, -6], [16, -6], [-12, 8], [12, 8]].forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy);
      ctx.lineTo(cx + ox, cy + oy - 54);
      ctx.stroke();
    });
    drawIsoPad(ctx, cx, cy - 54, 24, 12, BARB_PALETTE.oakLight, BARB_PALETTE.oakDark);
    drawOvalShield(ctx, cx - 10, cy - 48, 5, BARB_PALETTE.crimson);
    drawOvalShield(ctx, cx + 10, cy - 48, 5, BARB_PALETTE.woadBlue);

    // Corner pitch brazier bowl
    ctx.fillStyle = '#2B2B2D';
    ctx.fillRect(cx + 12, cy - 62, 6, 5);
  });

  // 4. BLOOMERY & WAR-SMITHY
  cache.bloomery = buildSpriteCanvas(BARB_BUILDINGS.bloomery, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 48, 24, BARB_PALETTE.earthDark);

    // Charcoal heap
    ctx.fillStyle = '#1E1D1C';
    ctx.beginPath();
    ctx.arc(cx - 22, cy + 4, 11, Math.PI, 0);
    ctx.fill();

    // Open-sided 4-post lean-to
    ctx.strokeStyle = BARB_PALETTE.oakDark;
    ctx.lineWidth = 3;
    [[-24, -4], [22, -4], [-18, 12], [18, 12]].forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy);
      ctx.lineTo(cx + ox, cy + oy - 36);
      ctx.stroke();
    });

    // Tapered clay shaft bloomery furnace + glowing slag slit
    ctx.fillStyle = '#7D5C49';
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 6);
    ctx.lineTo(cx + 7, cy - 26);
    ctx.lineTo(cx + 17, cy - 26);
    ctx.lineTo(cx + 22, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FF6A1A';
    ctx.fillRect(cx + 10, cy - 6, 5, 8);

    // Oak stump + hammered iron anvil
    ctx.fillStyle = BARB_PALETTE.oakLight;
    ctx.fillRect(cx - 10, cy - 4, 8, 10);
    ctx.fillStyle = BARB_PALETTE.iron;
    ctx.fillRect(cx - 12, cy - 8, 12, 4);

    // Lean-to thatched roof
    ctx.fillStyle = BARB_PALETTE.thatchMid;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 30);
    ctx.lineTo(cx + 26, cy - 46);
    ctx.lineTo(cx + 30, cy - 22);
    ctx.lineTo(cx - 24, cy - 14);
    ctx.closePath();
    ctx.fill();
    strokeThatch(ctx, cx - 26, cy - 42, 50, 24, 404);
  });

  // 5. RAIDER MUSTER CAMP (signal bonfire flames drawn dynamically on top)
  cache.muster_camp = buildSpriteCanvas(BARB_BUILDINGS.muster_camp, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 74, 36, BARB_PALETTE.earthLight, BARB_PALETTE.earthDark);

    // Three pitched animal-hide tents
    const tents = [[-36, -10, '#8A7356'], [34, -12, '#786146'], [-4, -26, '#947B5B']];
    tents.forEach(([ox, oy, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx + ox - 18, cy + oy + 8);
      ctx.lineTo(cx + ox, cy + oy - 24);
      ctx.lineTo(cx + ox + 18, cy + oy + 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#241B14';
      ctx.beginPath();
      ctx.moveTo(cx + ox - 5, cy + oy + 8);
      ctx.lineTo(cx + ox, cy + oy - 8);
      ctx.lineTo(cx + ox + 5, cy + oy + 8);
      ctx.closePath();
      ctx.fill();
    });

    // Central stone firepit ring (anchor: cx, cy + 6)
    ctx.fillStyle = '#332C26';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6D6861';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // 6. SACRED GROVE (Nemeton)
  cache.nemeton = buildSpriteCanvas(BARB_BUILDINGS.nemeton, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 76, 38, '#3B4D32');

    // Moss-draped standing stones
    [[-22, 6, 28], [24, 4, 24], [0, -10, 32]].forEach(([ox, oy, h]) => {
      ctx.fillStyle = '#737670';
      ctx.beginPath();
      ctx.moveTo(cx + ox - 7, cy + oy);
      ctx.lineTo(cx + ox - 4, cy + oy - h);
      ctx.lineTo(cx + ox + 5, cy + oy - h + 3);
      ctx.lineTo(cx + ox + 7, cy + oy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(74, 114, 58, 0.55)';
      ctx.fillRect(cx + ox - 5, cy + oy - h * 0.65, 8, h * 0.4);
    });

    // Ring of gnarled oaks
    [[-46, -16], [46, -14], [-34, -36], [34, -34], [0, -48]].forEach(([ox, oy]) => {
      ctx.fillStyle = BARB_PALETTE.oakDark;
      ctx.fillRect(cx + ox - 4, cy + oy, 8, 22);
      ctx.fillStyle = '#2A4224';
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy - 6, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3F5E30';
      ctx.beginPath();
      ctx.arc(cx + ox - 4, cy + oy - 11, 13, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // 7. BURNED BARBARIAN RUIN
  cache.ruin_barb = buildSpriteCanvas(BARB_BUILDINGS.ruin_barb, (ctx, cx, cy) => {
    ctx.fillStyle = 'rgba(26, 23, 21, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1E1A18';
    ctx.lineWidth = 4;
    [[-24, 6, 18, -14], [-14, -12, 22, 8], [-6, 10, 26, -4]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(cx + x1, cy + y1);
      ctx.lineTo(cx + x2, cy + y2);
      ctx.stroke();
    });
  });

  // 8. CRUMBLED ROMAN RUIN
  cache.ruin_roman = buildSpriteCanvas(BARB_BUILDINGS.ruin_roman, (ctx, cx, cy) => {
    drawIsoPad(ctx, cx, cy, 44, 22, '#9E9484');

    // Broken travertine masonry blocks & shattered terracotta tiles
    [[-20, -4, 16, 12], [6, -10, 18, 10], [-6, 4, 14, 9]].forEach(([ox, oy, w, h]) => {
      ctx.fillStyle = '#D8CFC2';
      ctx.fillRect(cx + ox, cy + oy, w, h);
      ctx.strokeStyle = '#8F8677';
      ctx.strokeRect(cx + ox, cy + oy, w, h);
    });
    ctx.fillStyle = '#B8523A';
    [[-12, 8], [16, 4], [2, -12], [-22, 6]].forEach(([ox, oy]) => {
      ctx.fillRect(cx + ox, cy + oy, 6, 4);
    });
  });

  return cache;
}

/**
 * Runtime building draw call + lightweight animated fire/smoke overlays.
 */
export function drawBarbarianBuilding(ctx, cache, building, screenX, screenY, timeSec) {
  const entry = cache[building.type];
  if (!entry) return;
  const { canvas, spec } = entry;

  ctx.drawImage(canvas, screenX - spec.ax, screenY - spec.ay, spec.w, spec.h);

  // Animated Muster Camp Signal Bonfire (flares brightly during 25s raid telegraph)
  if (building.type === 'muster_camp') {
    const flaring = Boolean(building.bonfireFlaring);
    const flicker = Math.sin(timeSec * 14 + (building.id || 0)) * 2.5;
    const h = flaring ? 26 + flicker : 7 + flicker * 0.4;
    const r = flaring ? 11 : 5;

    ctx.save();
    ctx.fillStyle = flaring ? 'rgba(255, 110, 20, 0.85)' : 'rgba(220, 90, 20, 0.45)';
    ctx.beginPath();
    ctx.moveTo(screenX - r, screenY + 4);
    ctx.quadraticCurveTo(screenX, screenY + 4 - h, screenX + r, screenY + 4);
    ctx.fill();

    if (flaring) {
      ctx.fillStyle = 'rgba(255, 225, 110, 0.9)';
      ctx.beginPath();
      ctx.moveTo(screenX - r * 0.5, screenY + 4);
      ctx.quadraticCurveTo(screenX, screenY + 4 - h * 0.65, screenX + r * 0.5, screenY + 4);
      ctx.fill();
    }
    ctx.restore();
  }

  // Animated Palisade lookout brazier flame
  if (building.type === 'palisade') {
    const flick = Math.sin(timeSec * 12 + (building.id || 0)) * 1.5;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 140, 30, 0.85)';
    ctx.beginPath();
    ctx.arc(screenX + 15, screenY - 64 - flick * 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rising smoke wisps for Halla, Bloomery, or freshly burned barbarian ruins (< 60s)
  if (
    building.type === 'halla' ||
    building.type === 'bloomery' ||
    (building.type === 'ruin_barb' && (building.age || 0) < 60)
  ) {
    const puffY = (timeSec * 14 + ((building.id || 0) * 7)) % 28;
    const baseOffsetY = building.type === 'halla' ? -84 : building.type === 'bloomery' ? -30 : -4;
    ctx.save();
    ctx.fillStyle = `rgba(95, 92, 88, ${0.42 * (1 - puffY / 28)})`;
    ctx.beginPath();
    ctx.arc(
      screenX + Math.sin(timeSec * 2 + (building.id || 0)) * 4,
      screenY + baseOffsetY - puffY,
      4 + puffY * 0.22,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Readable 2.5D isometric warrior renderer for all 5 historical barbarian archetypes.
 */
export function drawBarbarianUnit(ctx, unit, sx, sy, timeSec) {
  const bob = unit.moving ? Math.abs(Math.sin(timeSec * 11 + (unit.id || 0))) * 2.2 : 0;
  const y = sy - bob;
  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs / braccae trousers
  ctx.strokeStyle = unit.archetype === 'levy' ? '#705A43' : '#3E332A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 2, y - 5); ctx.lineTo(sx - 2, y + 1);
  ctx.moveTo(sx + 2, y - 5); ctx.lineTo(sx + 2, y + 1);
  ctx.stroke();

  // Torso by archetype
  if (unit.archetype === 'fanatic') {
    ctx.fillStyle = '#D5A98A'; // Bare chest
    ctx.fillRect(sx - 3.5, y - 13, 7, 8);
    ctx.strokeStyle = BARB_PALETTE.woadBlue; // Woad war-paint spiral
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, y - 9, 2.2, 0, Math.PI * 1.7);
    ctx.stroke();
  } else if (unit.archetype === 'oathsworn') {
    ctx.fillStyle = '#757B82'; // Celtic iron chainmail
    ctx.fillRect(sx - 4, y - 14, 8, 9);
  } else if (unit.archetype === 'chieftain') {
    ctx.fillStyle = '#4B3E36'; // Wolf-pelt cloak
    ctx.fillRect(sx - 5, y - 15, 10, 10);
    ctx.fillStyle = BARB_PALETTE.crimson;
    ctx.fillRect(sx - 3, y - 14, 6, 8);
  } else {
    ctx.fillStyle = unit.archetype === 'skirmisher' ? '#6D6249' : '#586952';
    ctx.fillRect(sx - 3.5, y - 13, 7, 8);
  }

  // Head & headgear (no fantasy horns)
  ctx.fillStyle = '#DDB292';
  ctx.beginPath();
  ctx.arc(sx, y - 16.5, 3, 0, Math.PI * 2);
  ctx.fill();

  if (unit.archetype === 'oathsworn' || unit.archetype === 'chieftain') {
    ctx.fillStyle = unit.archetype === 'chieftain' ? '#969DA6' : '#A8824B';
    ctx.beginPath();
    ctx.arc(sx, y - 17.5, 3.3, Math.PI, 0);
    ctx.fill();
    if (unit.archetype === 'chieftain') {
      ctx.strokeStyle = BARB_PALETTE.crimson; // Crest plume
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, y - 21); ctx.lineTo(sx - 4, y - 24);
      ctx.stroke();
    }
  } else if (unit.archetype === 'levy') {
    // Lime-washed spiked hair
    ctx.fillStyle = '#E6DEC8';
    ctx.fillRect(sx - 2.5, y - 20.5, 5, 2.5);
  }

  // Weapons & shields
  if (unit.archetype === 'levy' || unit.archetype === 'oathsworn') {
    drawOvalShield(
      ctx,
      sx + 4.5,
      y - 9,
      4.5,
      unit.archetype === 'oathsworn' ? BARB_PALETTE.crimson : BARB_PALETTE.woadBlue
    );
  }

  if (unit.archetype === 'skirmisher') {
    // Javelin bundle (frameae)
    ctx.strokeStyle = BARB_PALETTE.oakLight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx + 4, y - 4); ctx.lineTo(sx + 6, y - 20);
    ctx.stroke();
  } else if (unit.archetype === 'fanatic') {
    // Two-handed axe
    ctx.strokeStyle = BARB_PALETTE.oakLight;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - 5, y - 4); ctx.lineTo(sx + 6, y - 20);
    ctx.stroke();
    ctx.fillStyle = BARB_PALETTE.iron;
    ctx.fillRect(sx + 4, y - 22, 4, 5);
  } else if (unit.archetype === 'chieftain') {
    // Tall bronze boar-headed Carnyx horn silhouette
    ctx.strokeStyle = '#C59A45';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx - 6, y - 10);
    ctx.lineTo(sx - 6, y - 28);
    ctx.lineTo(sx - 10, y - 30);
    ctx.stroke();
  }

  // Carried plunder crate indicator
  if (unit.lootCount > 0) {
    ctx.fillStyle = BARB_PALETTE.ochre;
    ctx.fillRect(sx - 6, y - 12, 4, 4);
  }

  // Compact HP bar when damaged
  if (unit.hp < unit.maxHp && unit.hp > 0) {
    const ratio = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(sx - 7, y - 27, 14, 2.5);
    ctx.fillStyle = ratio > 0.4 ? '#D9483B' : '#FF8A2B';
    ctx.fillRect(sx - 7, y - 27, 14 * ratio, 2.5);
  }

  ctx.restore();
}
