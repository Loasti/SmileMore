/**
 * Smile More — game groundwork
 *
 * The room, character head, and character body are authored on the same
 * 3000 x 2000 canvas. Gameplay is therefore positioned in "scene pixels",
 * and the whole scene is scaled down to fit the browser window with black
 * letterboxing around it.
 *
 * Current pass: the room, the perspective floor, a draggable character,
 * depth-based scaling, and autonomous walking with the supplied walk
 * animations. Needs and drop zones come in a later pass.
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
    const [bg, idleHead, idleBody, walkHead, walkBody] = await Promise.all([
      loadImage("Assets/Background/Background.gif"),
      loadImage("Assets/Character/Idle/HeadIdle.gif"),
      loadImage("Assets/Character/Idle/BodyIdle.gif"),
      loadImage("Assets/Character/Walking/HeadWalkingSheet.png"),
      loadImage("Assets/Character/Walking/BodyWalkingSheet.png"),
    ]);

    backgroundImg = bg;
    idleHeadImg = idleHead;
    idleBodyImg = idleBody;
    walkHeadImg = walkHead;
    walkBodyImg = walkBody;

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

  updateCharacter();

  push();
  translate(view.x, view.y);
  scale(view.scale);

  image(backgroundImg, 0, 0, SCENE_W, SCENE_H);
  drawCharacter();

  pop();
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

// --- Character ---------------------------------------------------------

function updateCharacter() {
  if (dragging) return;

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
  if (loadState !== "ready" || dragging) return true;

  const pointer = pointerInScene();
  if (!hitCharacter(pointer.x, pointer.y)) return true;

  if (character.walking) stopWalking();

  dragging = true;
  grabOffset.x = pointer.x - character.x;
  grabOffset.y = pointer.y - character.y;
  cursor("grabbing");
  return false;
}

function mouseDragged() {
  if (!dragging) return true;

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

  return false;
}

function mouseReleased() {
  if (!dragging) return true;

  dragging = false;
  updateCursor();
  character.nextDecisionAt = millis() + random(600, 1400);
  return false;
}

function stopDragging() {
  if (!dragging) return;
  dragging = false;
  cursor("default");
  character.nextDecisionAt = millis() + random(600, 1400);
}

function mouseMoved() {
  updateCursor();
}

function updateCursor() {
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
