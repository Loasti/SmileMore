/**
 * Smile More — game groundwork
 *
 * The room, character head, and character body are authored on the same
 * 3000 x 2000 canvas. Gameplay is therefore positioned in "scene pixels",
 * and the whole scene is scaled down to fit the browser window with black
 * letterboxing around it.
 *
 * Current pass: the room, the perspective floor, a draggable character,
 * depth-based scaling, autonomous walking, and five drag-to-use targets
 * with hover outlines, Use animations, and a placeholder timer.
 * Needs and need meters come in a later pass.
 */

const SCENE_W = 3000;
const SCENE_H = 2000;

// Character layers: tight artwork bounds inside the full-scene images.
// The head crop starts at x=1440 to exclude a stray pixel in the source art.
const SPRITE_W = 220;
const HEAD_DX = 10;
const BODY_DX = 0;
const BODY_DY = 170;

const HEAD_IDLE = { sx: 1440, sy: 840, sw: 190, sh: 170 };
const BODY_IDLE = { sx: 1430, sy: 1010, sw: 220, sh: 120 };
const IDLE_H = 290;

// Walk frame sizes inside the cropped walk sheets.
const HEAD_WALK = { sw: 190, sh: 180 };
const BODY_WALK = { sw: 220, sh: 130 };
const WALK_H = 300;

// The walk sheets are cropped from the supplied GIFs: 8 frames, 200 ms each.
const WALK_FRAME_COUNT = 8;
const WALK_FRAME_MS = 200;

// Placeholder duration for a completed use action.
const USE_DURATION_MS = 5000;
const USE_FRAME_MS = 200;

// The room's diagonal floor lines meet here. The floor sides point at this
// point, and character size follows distance from it.
const FLOOR_VP = { x: 1610, y: 218 };

// The open floor is a trapezoid whose sides follow the room's actual
// diagonals. The back edge sits just below the bathroom step, and the front
// edge stays above the table.
const FLOOR = {
  backY: 880,
  frontY: 1580,
  backLeft: 1080,
  backRight: 2020,
  frontLeft: 520,
  frontRight: 2454,
};

// Feet position in the middle of the room (the Socializing spot).
const HOME_FEET = { x: 1540, y: 1130 };

// Draggable drop targets. Each polygon is also the outline shown on hover.
// The crop rectangles point into the cropped use-animation sheets.
const ZONES = [
  {
    id: "tub",
    label: "Bathing",
    poly: [
      { x: 1120, y: 530 },
      { x: 1380, y: 545 },
      { x: 1400, y: 790 },
      { x: 1100, y: 780 },
    ],
    use: {
      path: "Assets/Background/UseSheets/TubUseSheet.png",
      sx: 1190,
      sy: 520,
      w: 140,
      h: 130,
      frames: 2,
      image: null,
    },
  },
  {
    id: "toilet",
    label: "Using the toilet",
    poly: [
      { x: 1640, y: 445 },
      { x: 1880, y: 460 },
      { x: 1890, y: 700 },
      { x: 1680, y: 710 },
    ],
    use: {
      path: "Assets/Background/UseSheets/ToiletUseSheet.png",
      sx: 1660,
      sy: 450,
      w: 210,
      h: 240,
      frames: 2,
      image: null,
    },
  },
  {
    id: "kitchen",
    label: "Cooking",
    poly: [
      { x: 20, y: 620 },
      { x: 880, y: 630 },
      { x: 880, y: 1020 },
      { x: 20, y: 1020 },
    ],
    use: {
      path: "Assets/Background/UseSheets/KitchenUseSheet.png",
      sx: 30,
      sy: 710,
      w: 240,
      h: 300,
      frames: 1,
      image: null,
    },
  },
  {
    id: "couch",
    label: "Having fun",
    poly: [
      { x: 2450, y: 1030 },
      { x: 2990, y: 1030 },
      { x: 2990, y: 1680 },
      { x: 2470, y: 1680 },
    ],
    use: {
      path: "Assets/Background/UseSheets/CouchUseSheet.png",
      sx: 2450,
      sy: 1030,
      w: 550,
      h: 510,
      frames: 2,
      image: null,
    },
  },
  {
    id: "bed",
    label: "Sleeping",
    poly: [
      { x: 880, y: 1600 },
      { x: 2150, y: 1600 },
      { x: 2170, y: 1990 },
      { x: 900, y: 1990 },
    ],
    use: {
      path: "Assets/Background/UseSheets/BedUseSheet.png",
      sx: 1010,
      sy: 1760,
      w: 170,
      h: 190,
      frames: 2,
      image: null,
    },
  },
];

for (const zone of ZONES) {
  const bounds = polygonBounds(zone.poly);
  zone.bounds = bounds;
  zone.center = {
    x: (bounds.left + bounds.right) / 2,
    y: (bounds.top + bounds.bottom) / 2,
  };
}

const WALK_SPEED = 235; // scene px/sec at the home depth
const IDLE_MIN_MS = 900;
const IDLE_MAX_MS = 2600;

// Minimum on-screen grab area, so the character stays easy to pick up on
// a phone even though the scene is scaled way down.
const MIN_TARGET_W = 64;
const MIN_TARGET_H = 80;

let backgroundImg;
let idleHeadImg;
let idleBodyImg;
let walkHeadImg;
let walkBodyImg;

const character = {
  x: HOME_FEET.x,
  y: HOME_FEET.y,
  walking: false,
  target: null,
  nextDecisionAt: 0,
  walkFrame: 0,
  walkTime: 0,
};

const view = { scale: 1, x: 0, y: 0 };
let dragging = false;
let grabOffset = { x: 0, y: 0 };
let hoveredZone = null;
let useAction = null;

let loadState = "loading"; // "loading" | "ready" | "error"
let loadError = "";

// Distance from the vanishing point at the character's starting depth.
const HOME_DEPTH = HOME_FEET.y - FLOOR_VP.y;

async function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  computeView();

  background(0);
  drawLoadingScreen();

  // p5 2.x does not expose pointercancel, and an interrupted touch can
  // otherwise leave the character stuck to the pointer.
  window.addEventListener("pointercancel", stopDragging);
  window.addEventListener("blur", stopDragging);

  try {
    const [
      bg,
      idleHead,
      idleBody,
      walkHead,
      walkBody,
      tubUse,
      toiletUse,
      kitchenUse,
      couchUse,
      bedUse,
    ] = await Promise.all([
      loadImage("Assets/Background/Background.gif"),
      loadImage("Assets/Character/Idle/HeadIdle.gif"),
      loadImage("Assets/Character/Idle/BodyIdle.gif"),
      loadImage("Assets/Character/Walking/HeadWalkingSheet.png"),
      loadImage("Assets/Character/Walking/BodyWalkingSheet.png"),
      loadImage("Assets/Background/UseSheets/TubUseSheet.png"),
      loadImage("Assets/Background/UseSheets/ToiletUseSheet.png"),
      loadImage("Assets/Background/UseSheets/KitchenUseSheet.png"),
      loadImage("Assets/Background/UseSheets/CouchUseSheet.png"),
      loadImage("Assets/Background/UseSheets/BedUseSheet.png"),
    ]);

    backgroundImg = bg;
    idleHeadImg = idleHead;
    idleBodyImg = idleBody;
    walkHeadImg = walkHead;
    walkBodyImg = walkBody;

    // Same order as ZONES: tub, toilet, kitchen, couch, bed.
    const useImages = [tubUse, toiletUse, kitchenUse, couchUse, bedUse];
    ZONES.forEach((zone, index) => {
      zone.use.image = useImages[index];
    });

    loadState = "ready";
    character.nextDecisionAt = millis() + 900;
  } catch (error) {
    loadState = "error";
    loadError = String(error && error.message ? error.message : error);
    console.error("Smile More: could not load the game art.", error);
  }
}

function draw() {
  background(0);

  if (loadState === "loading") {
    drawLoadingScreen();
    return;
  }

  if (loadState === "error") {
    drawErrorScreen();
    return;
  }

  updateUse();
  updateCharacter();

  push();
  translate(view.x, view.y);
  scale(view.scale);

  image(backgroundImg, 0, 0, SCENE_W, SCENE_H);

  if (dragging && hoveredZone) {
    drawZoneHighlight(hoveredZone);
  }

  if (useAction) {
    drawUseOverlay(useAction);
  } else {
    drawCharacter();
  }

  pop();

  if (useAction) {
    drawUseTimer(useAction);
  }
}

// --- Floor and depth ---------------------------------------------------

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/** Left and right floor edges at a given scene y. */
function floorBoundsAt(y) {
  const t = clamp01((y - FLOOR.backY) / (FLOOR.frontY - FLOOR.backY));
  return {
    left: FLOOR.backLeft + (FLOOR.frontLeft - FLOOR.backLeft) * t,
    right: FLOOR.backRight + (FLOOR.frontRight - FLOOR.backRight) * t,
  };
}

/**
 * Perspective scale for a feet position. Size is proportional to distance
 * from the floor's vanishing point, so HOME_FEET.y is exactly 1. The clamp
 * keeps the scale sensible when the character is dragged off the floor.
 */
function depthScaleAt(y) {
  const clampedY = Math.max(FLOOR.backY, Math.min(FLOOR.frontY, y));
  return (clampedY - FLOOR_VP.y) / HOME_DEPTH;
}

function randomFloorPoint() {
  const y = random(FLOOR.backY + 40, FLOOR.frontY - 30);
  const bounds = floorBoundsAt(y);
  const inset = 60;
  return {
    x: random(bounds.left + inset, bounds.right - inset),
    y,
  };
}

// --- Target zones and use actions --------------------------------------

function polygonBounds(poly) {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;

  for (const point of poly) {
    if (point.x < left) left = point.x;
    if (point.x > right) right = point.x;
    if (point.y < top) top = point.y;
    if (point.y > bottom) bottom = point.y;
  }

  return { left, right, top, bottom };
}

function projectPolygon(poly, axis) {
  let min = Infinity;
  let max = -Infinity;

  for (const point of poly) {
    const projection = point.x * axis.x + point.y * axis.y;
    if (projection < min) min = projection;
    if (projection > max) max = projection;
  }

  return { min, max };
}

/** Separating-axis test for two convex polygons. */
function hasSeparatingAxis(a, b) {
  for (let i = 0; i < a.length; i++) {
    const p1 = a[i];
    const p2 = a[(i + 1) % a.length];
    const axis = { x: -(p2.y - p1.y), y: p2.x - p1.x };
    const rangeA = projectPolygon(a, axis);
    const rangeB = projectPolygon(b, axis);

    if (rangeA.max < rangeB.min || rangeB.max < rangeA.min) {
      return true;
    }
  }

  return false;
}

function polygonsOverlap(a, b) {
  return !hasSeparatingAxis(a, b) && !hasSeparatingAxis(b, a);
}

function spritePolygon() {
  const bounds = spriteBounds();
  return [
    { x: bounds.left, y: bounds.top },
    { x: bounds.right, y: bounds.top },
    { x: bounds.right, y: bounds.bottom },
    { x: bounds.left, y: bounds.bottom },
  ];
}

function findHoveredZone() {
  const sprite = spritePolygon();
  const bounds = spriteBounds();
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;

  let best = null;
  let bestDistance = Infinity;

  for (const zone of ZONES) {
    if (!polygonsOverlap(sprite, zone.poly)) continue;

    const distance = Math.hypot(
      zone.center.x - centerX,
      zone.center.y - centerY,
    );
    if (distance < bestDistance) {
      best = zone;
      bestDistance = distance;
    }
  }

  return best;
}

function drawZoneHighlight(zone) {
  const pulse = 0.5 + 0.5 * Math.sin(millis() / 170);

  push();
  noFill();
  strokeJoin(ROUND);
  strokeCap(ROUND);

  // Soft outer glow.
  strokeWeight(12 / view.scale);
  stroke(255, 214, 64, 45 + pulse * 55);
  beginShape();
  for (const point of zone.poly) vertex(point.x, point.y);
  endShape(CLOSE);

  // Bright inner line.
  strokeWeight(3 / view.scale);
  stroke(255, 244, 190, 210 + pulse * 45);
  beginShape();
  for (const point of zone.poly) vertex(point.x, point.y);
  endShape(CLOSE);

  pop();
}

function startUse(zone) {
  if (character.walking) stopWalking();

  character.walking = false;
  character.target = null;
  useAction = { zone, startedAt: millis() };
  hoveredZone = null;
  dragging = false;
  cursor("default");
}

function updateUse() {
  if (!useAction) return;
  if (millis() - useAction.startedAt < USE_DURATION_MS) return;

  useAction = null;
  hoveredZone = null;

  character.x = HOME_FEET.x;
  character.y = HOME_FEET.y;
  character.walking = false;
  character.target = null;
  character.walkFrame = 0;
  character.walkTime = 0;
  character.nextDecisionAt = millis() + random(IDLE_MIN_MS, IDLE_MAX_MS);

  cursor("default");
}

function drawUseOverlay(action) {
  const use = action.zone.use;
  if (!use.image) return;

  const elapsed = millis() - action.startedAt;
  const frame =
    use.frames > 1 ? Math.floor(elapsed / USE_FRAME_MS) % use.frames : 0;

  image(
    use.image,
    use.sx,
    use.sy,
    use.w,
    use.h,
    frame * use.w,
    0,
    use.w,
    use.h,
  );
}

function drawUseTimer(action) {
  const zone = action.zone;
  const elapsed = Math.min(USE_DURATION_MS, millis() - action.startedAt);
  const remaining = Math.max(0, 1 - elapsed / USE_DURATION_MS);

  const barW = Math.min(300, width * 0.68);
  const barH = 14;
  const anchorX =
    view.x + ((zone.bounds.left + zone.bounds.right) / 2) * view.scale;
  const anchorY = view.y + zone.bounds.top * view.scale;
  const barX = constrain(anchorX, barW / 2 + 12, width - barW / 2 - 12);
  const barY = Math.max(64, anchorY - 38);

  push();
  rectMode(CORNER);
  textAlign(CENTER, CENTER);

  textSize(13);
  const labelW = textWidth(zone.label) + 20;
  noStroke();
  fill(0, 0, 0, 175);
  rect(barX - labelW / 2, barY - 30, labelW, 21, 7);
  fill(255);
  text(zone.label, barX, barY - 19.5);

  noStroke();
  fill(0, 0, 0, 175);
  rect(barX - barW / 2, barY, barW, barH, 7);

  noFill();
  stroke(255, 255, 255, 150);
  strokeWeight(1);
  rect(barX - barW / 2, barY, barW, barH, 7);

  noStroke();
  fill(255, 214, 64);
  const fillW = (barW - 4) * remaining;
  if (fillW > 1) {
    rect(
      barX - barW / 2 + 2,
      barY + 2,
      fillW,
      barH - 4,
      Math.min(5, fillW / 2),
    );
  }

  pop();
}

// --- Character ---------------------------------------------------------

function updateCharacter() {
  if (dragging || useAction) return;

  if (character.walking) {
    const dx = character.target.x - character.x;
    const dy = character.target.y - character.y;
    const distance = Math.hypot(dx, dy);
    const dtMs = Math.min(deltaTime || 16.67, 50);
    const dt = dtMs / 1000;
    const step = WALK_SPEED * depthScaleAt(character.y) * dt;

    character.walkTime += dtMs;
    character.walkFrame =
      Math.floor(character.walkTime / WALK_FRAME_MS) % WALK_FRAME_COUNT;

    if (distance <= step || distance < 0.01) {
      character.x = character.target.x;
      character.y = character.target.y;
      stopWalking();
      return;
    }

    character.x += (dx / distance) * step;
    character.y += (dy / distance) * step;
    return;
  }

  if (millis() >= character.nextDecisionAt) {
    startWalking();
  }
}

function chooseTarget() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const target = randomFloorPoint();
    const distance = Math.hypot(
      target.x - character.x,
      target.y - character.y,
    );
    if (distance > 250) return target;
  }
  return randomFloorPoint();
}

function startWalking() {
  character.target = chooseTarget();
  character.walking = true;
  character.walkTime = 0;
  character.walkFrame = 0;
}

function stopWalking() {
  character.walking = false;
  character.target = null;
  character.nextDecisionAt = millis() + random(IDLE_MIN_MS, IDLE_MAX_MS);
}

function drawCharacter() {
  const scale = depthScaleAt(character.y);

  if (character.walking) {
    drawWalking(scale);
  } else {
    drawIdle(scale);
  }
}

function drawIdle(scale) {
  const left = character.x - (SPRITE_W * scale) / 2;
  const top = character.y - IDLE_H * scale;

  // Body first so the head stays in front where the layers overlap.
  image(
    idleBodyImg,
    left + BODY_DX * scale,
    top + BODY_DY * scale,
    BODY_IDLE.sw * scale,
    BODY_IDLE.sh * scale,
    BODY_IDLE.sx,
    BODY_IDLE.sy,
    BODY_IDLE.sw,
    BODY_IDLE.sh,
  );
  image(
    idleHeadImg,
    left + HEAD_DX * scale,
    top,
    HEAD_IDLE.sw * scale,
    HEAD_IDLE.sh * scale,
    HEAD_IDLE.sx,
    HEAD_IDLE.sy,
    HEAD_IDLE.sw,
    HEAD_IDLE.sh,
  );
}

function drawWalking(scale) {
  const left = character.x - (SPRITE_W * scale) / 2;
  const top = character.y - WALK_H * scale;
  const headFrameX = character.walkFrame * HEAD_WALK.sw;
  const bodyFrameX = character.walkFrame * BODY_WALK.sw;

  image(
    walkBodyImg,
    left + BODY_DX * scale,
    top + BODY_DY * scale,
    BODY_WALK.sw * scale,
    BODY_WALK.sh * scale,
    bodyFrameX,
    0,
    BODY_WALK.sw,
    BODY_WALK.sh,
  );
  image(
    walkHeadImg,
    left + HEAD_DX * scale,
    top,
    HEAD_WALK.sw * scale,
    HEAD_WALK.sh * scale,
    headFrameX,
    0,
    HEAD_WALK.sw,
    HEAD_WALK.sh,
  );
}

// --- Scene view --------------------------------------------------------

/** Scale the fixed 3:2 scene to fit the window and center it. */
function computeView() {
  view.scale = Math.min(width / SCENE_W, height / SCENE_H);
  view.x = (width - SCENE_W * view.scale) / 2;
  view.y = (height - SCENE_H * view.scale) / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  computeView();
}

// --- Dragging ----------------------------------------------------------

function pointerInScene() {
  return {
    x: (mouseX - view.x) / view.scale,
    y: (mouseY - view.y) / view.scale,
  };
}

function spriteBounds() {
  const scale = depthScaleAt(character.y);
  const height = (character.walking ? WALK_H : IDLE_H) * scale;
  const halfWidth = (SPRITE_W * scale) / 2;

  return {
    left: character.x - halfWidth,
    right: character.x + halfWidth,
    top: character.y - height,
    bottom: character.y,
  };
}

function hitCharacter(sceneX, sceneY) {
  const bounds = spriteBounds();
  const boundsW = bounds.right - bounds.left;
  const boundsH = bounds.bottom - bounds.top;

  const padX = Math.max(
    12,
    (MIN_TARGET_W - boundsW * view.scale) / (2 * view.scale),
  );
  const padY = Math.max(
    12,
    (MIN_TARGET_H - boundsH * view.scale) / (2 * view.scale),
  );

  return (
    sceneX >= bounds.left - padX &&
    sceneX <= bounds.right + padX &&
    sceneY >= bounds.top - padY &&
    sceneY <= bounds.bottom + padY
  );
}

function mousePressed() {
  if (loadState !== "ready" || dragging || useAction) return true;

  const pointer = pointerInScene();
  if (!hitCharacter(pointer.x, pointer.y)) return true;

  if (character.walking) stopWalking();

  dragging = true;
  grabOffset.x = pointer.x - character.x;
  grabOffset.y = pointer.y - character.y;
  hoveredZone = findHoveredZone();
  cursor("grabbing");
  return false;
}

function mouseDragged() {
  if (!dragging || useAction) return true;

  const pointer = pointerInScene();
  const scale = depthScaleAt(pointer.y - grabOffset.y);
  const halfWidth = (SPRITE_W * scale) / 2;

  character.y = constrain(
    pointer.y - grabOffset.y,
    IDLE_H * scale,
    SCENE_H,
  );
  character.x = constrain(
    pointer.x - grabOffset.x,
    halfWidth,
    SCENE_W - halfWidth,
  );

  hoveredZone = findHoveredZone();

  return false;
}

function mouseReleased() {
  if (useAction) return true;
  if (!dragging) return true;

  const zone = findHoveredZone();

  dragging = false;
  hoveredZone = null;
  updateCursor();

  if (zone) {
    startUse(zone);
    return false;
  }

  character.nextDecisionAt = millis() + random(600, 1400);
  return false;
}

function stopDragging() {
  if (!dragging) return;
  dragging = false;
  hoveredZone = null;
  cursor("default");
  character.nextDecisionAt = millis() + random(600, 1400);
}

function mouseMoved() {
  updateCursor();
}

function updateCursor() {
  if (useAction) {
    cursor("default");
    return;
  }

  if (dragging) {
    cursor("grabbing");
    return;
  }

  if (loadState !== "ready") {
    cursor("default");
    return;
  }

  const pointer = pointerInScene();
  cursor(hitCharacter(pointer.x, pointer.y) ? "grab" : "default");
}

// --- Loading / error ---------------------------------------------------

function drawLoadingScreen() {
  push();
  fill(255);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(18);
  text("Loading…", width / 2, height / 2);
  pop();
}

function drawErrorScreen() {
  push();
  fill(255);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(16);
  text(
    `Could not load the game art.\n\n${loadError}`,
    width / 2,
    height / 2,
  );
  pop();
}
