/**
 * Smile More — game groundwork
 *
 * The room, character layers, and use animations are authored on the same
 * 3000 x 2000 canvas. Gameplay is positioned in "scene pixels", and the
 * scene is scaled down to fit the window with black letterboxing.
 *
 * Current pass: multiple characters, per-character needs, progressive
 * activities, character duplication, a persistent needs panel, and a
 * fullscreen control.
 */

const SCENE_W = 3000;
const SCENE_H = 2000;

// Existing arcade webfont (loaded from Google Fonts in index.html).
const ARCADE_FONT = "Press Start 2P";

// Character layers: tight artwork bounds inside the full-scene images.
// The head crop starts at x=1440 to exclude a stray pixel in the source art.
const SPRITE_W = 220;
const HEAD_DX = 10;
const BODY_DX = 0;
const BODY_DY = 170;

const HEAD_IDLE = { sx: 1440, sy: 840, sw: 190, sh: 170 };
const BODY_IDLE = { sx: 1430, sy: 1010, sw: 220, sh: 120 };
const IDLE_H = 290;

const HEAD_WALK = { sw: 190, sh: 180 };
const BODY_WALK = { sw: 220, sh: 130 };
const WALK_H = 300;

const WALK_FRAME_COUNT = 8;
const WALK_FRAME_MS = 200;

// Mood heads: idle and walking. HeadSadIdle is the big-frown idle pose.
const HEAD_MOODS = [
  {
    id: "smile",
    threshold: 75,
    idlePath: "Assets/Character/Idle/HeadSmileIdle.gif",
    walkPath: "Assets/Character/Walking/HeadSmileWalkingSheet.png",
    idleImage: null,
    walkImage: null,
  },
  {
    id: "default",
    threshold: 50,
    idlePath: "Assets/Character/Idle/HeadIdle.gif",
    walkPath: "Assets/Character/Walking/HeadWalkingSheet.png",
    idleImage: null,
    walkImage: null,
  },
  {
    id: "frown",
    threshold: 25,
    idlePath: "Assets/Character/Idle/HeadFrownIdle.gif",
    walkPath: "Assets/Character/Walking/HeadFrownWalkingSheet.png",
    idleImage: null,
    walkImage: null,
  },
  {
    id: "bigFrown",
    threshold: 0,
    idlePath: "Assets/Character/Idle/HeadSadIdle.gif",
    walkPath: "Assets/Character/Walking/HeadBigFrownWalkingSheet.png",
    idleImage: null,
    walkImage: null,
  },
];

const DEAD_PATH = "Assets/Character/Dead.gif";
const DEAD = { sx: 1400, sy: 1020, sw: 400, sh: 110 };

const DECAY_PER_SECOND = 0.45;
const DEATH_TIME_MS = 30000;
const DEATH_THRESHOLD = 5;

const USE_FRAME_MS = 200;
const USE_DURATION_MS = 5000;

// The room's diagonal floor lines meet here. The floor sides point at this
// point, and character size follows distance from it.
const FLOOR_VP = { x: 1610, y: 218 };

// The open floor is a trapezoid whose sides follow the room's actual
// diagonals. The back edge sits just below the bathroom step, and the front
// edge stays above the bed.
const FLOOR = {
  backY: 880,
  frontY: 1580,
  backLeft: 1080,
  backRight: 2020,
  frontLeft: 520,
  frontRight: 2454,
};

// Feet position in the middle of the room.
const HOME_FEET = { x: 1540, y: 1130 };

// Draggable drop targets. Each polygon is also the outline shown on hover.
const ZONES = [
  {
    id: "tub",
    label: "Bathing",
    needId: "hygiene",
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
    needId: "bladder",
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
    label: "Cooking and eating",
    needId: "hunger",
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
    needId: "fun",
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
    needId: "energy",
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
  zone.occupant = null;
  zone.activity = null;
}

// Floor spots where a character steps out beside each object after finishing.
// From there it walks back toward the middle of the room on that side.
const ACTIVITY_EXITS = {
  tub: { x: 1250, y: 900 },
  toilet: { x: 1770, y: 900 },
  kitchen: { x: 960, y: 1080 },
  couch: { x: 2200, y: 1180 },
  bed: { x: 1520, y: 1540 },
};

// Middle depth used for the post-activity return walk.
const RETURN_FEET_Y = 1130;

// Needs are per-character. This metadata builds the panel and colors bars.
const NEEDS = [
  {
    id: "bladder",
    label: "Bladder",
    color: "#5b8cff",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v5H6z"/><path d="M7 9h10v5a5 5 0 0 1-10 0z"/><path d="M8 20h8"/></svg>',
  },
  {
    id: "fun",
    label: "Fun",
    color: "#ff6b81",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/></svg>',
  },
  {
    id: "hunger",
    label: "Hunger",
    color: "#ff9f43",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18"/><path d="M4 3v6a3 3 0 0 0 6 0V3"/><path d="M17 3c-2 3-2 6 0 9v9"/></svg>',
  },
  {
    id: "social",
    label: "Social",
    color: "#a55eea",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11v8H9l-5 4z"/><path d="M15 8h5v7h-3l-2 2z"/></svg>',
  },
  {
    id: "energy",
    label: "Energy",
    color: "#7bed9f",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14a8 8 0 0 1-10-10 8 8 0 1 0 10 10z"/></svg>',
  },
  {
    id: "hygiene",
    label: "Hygiene",
    color: "#45d0e0",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M7 12V6a2 2 0 0 1 2-2h1"/><path d="M9 8h4"/></svg>',
  },
];

const INITIAL_NEEDS = {
  bladder: 46,
  fun: 71,
  hunger: 57,
  // Social starts over 75 so a lone first character can eventually seed
  // duplication; after that, nearby characters keep it high.
  social: 78,
  energy: 38,
  hygiene: 61,
};

const needsPanelEl = document.getElementById("needs-panel");
const needsGridEl = document.getElementById("needs-grid");
const needsCloseEl = document.getElementById("needs-close");
const fullscreenButtonEl = document.getElementById("fullscreen-button");
const devToggleEl = document.getElementById("dev-toggle");
const devPanelEl = document.getElementById("dev-panel");
const devRowsEl = document.getElementById("dev-rows");
const clockHudEl = document.getElementById("clock-hud");
const scoreHudEl = document.getElementById("score-hud");
const scoreValueEl = document.getElementById("score-value");
const scoreMultiplierEl = document.getElementById("score-multiplier");
const scoreDeathsEl = document.getElementById("score-deaths");
const scoreSmileysRowEl = document.getElementById("score-smileys-row");
const scoreSmileysEl = document.getElementById("score-smileys");
const scorePopupsEl = document.getElementById("score-popups");
const soundtrackEl = document.getElementById("soundtrack");
const menuToggleEl = document.getElementById("menu-toggle");
const gameMenuEl = document.getElementById("game-menu");
const menuMainEl = document.getElementById("menu-main");
const menuConfirmEl = document.getElementById("menu-confirm");
const menuLeaderboardEl = document.getElementById("menu-leaderboard");
const menuContinueEl = document.getElementById("menu-continue");
const menuLeaderboardButtonEl = document.getElementById(
  "menu-leaderboard-button",
);
const menuSaveEl = document.getElementById("menu-save");
const menuGiveUpEl = document.getElementById("menu-give-up");
const menuVolumeEl = document.getElementById("menu-volume");
const menuStatusEl = document.getElementById("menu-status");
const giveUpNameEl = document.getElementById("give-up-name");
const giveUpScoreEl = document.getElementById("give-up-score");
const giveUpCancelEl = document.getElementById("give-up-cancel");
const giveUpConfirmEl = document.getElementById("give-up-confirm");
const leaderboardListEl = document.getElementById("leaderboard-list");
const leaderboardBackEl = document.getElementById("leaderboard-back");
const savedScreenEl = document.getElementById("saved-screen");
const savedResumeEl = document.getElementById("saved-resume");

const WALK_SPEED = 235;
const IDLE_MIN_MS = 900;
const IDLE_MAX_MS = 2600;
const MIN_TARGET_W = 64;
const MIN_TARGET_H = 80;
const TAP_MOVE_THRESHOLD = 10;

const SOCIAL_RADIUS = 260; // scene px
const SOCIAL_TALK_MS = 6000;
const SOCIAL_COOLDOWN_MS = 7500;
const SOCIAL_GAIN = 20;
const SOCIAL_TURN_MS = 3000;
const SOCIAL_BUBBLE = {
  path: "Assets/Character/SocializingSheet.png",
  sw: 89,
  sh: 89,
  frames: 6,
  frameMs: 200,
  offsetY: 370,
};
const FUN_RATE = 4; // points per second on the couch
const DUP_THRESHOLD = 75;
const DUP_TIME_MS = 30000;
const MAX_CHARACTERS = 100;

const SAVE_KEY = "smileMore.save.v1";
const VOLUME_KEY = "smileMore.volume.v1";
const USERNAME_KEY = "smileMore.username.v1";
const LEADERBOARD_KEY = "smileMore.leaderboard.v1";
const LEADERBOARD_LIMIT = 100;
const SCORE_POPUP_INTERVAL_MS = 120;

let backgroundImg;
let idleBodyImg;
let walkBodyImg;
let deadImg;
let socializingImg;

const view = { scale: 1, x: 0, y: 0 };

let characters = [];
let nextCharacterId = 1;
let selectedCharacter = null;
const socialSessions = [];

let dragging = false;
let draggedCharacter = null;
let grabOffset = { x: 0, y: 0 };
let hoveredZone = null;
let hoveredActivityZone = null;

let activityGrabZone = null;
let activityGrabScreen = { x: 0, y: 0 };

let pressStartedOnCharacter = false;
let pressMoved = false;
let pressScreenX = 0;
let pressScreenY = 0;
let tapWillClosePanel = false;
let draggedFromActivity = false;

let needsPanelOpen = false;
let devMode = false;
let lastDevUpdate = 0;
let loadState = "loading";
let loadError = "";

// Session score tracking. The clock only advances while the game is running.
let playerTimeMs = 0;
let score = 0;
let deathCount = 0;
let duplicateCount = 0;

// The menu pauses the game, including the play clock and all timers.
let gamePaused = false;
let menuOpen = false;
let savedScreenOpen = false;
let gameVolume = 0.7;
let soundtrackStarted = false;
let soundtrackStarting = false;
let lastName = "";
let pendingScorePopup = 0;
let lastScorePopupAt = 0;

function gameNow() {
  return playerTimeMs;
}

const HOME_DEPTH = HOME_FEET.y - FLOOR_VP.y;

function createCharacter(x, y, needs = INITIAL_NEEDS) {
  return {
    id: nextCharacterId++,
    x,
    y,
    walking: false,
    target: null,
    nextDecisionAt: 0,
    walkFrame: 0,
    walkTime: 0,
    activity: null,
    needs: { ...needs },
    highStatsMs: 0,
    dead: false,
    deathTimer: 0,
    socialSession: null,
    socialCooldownUntil: 0,
  };
}

const firstCharacter = createCharacter(HOME_FEET.x, HOME_FEET.y);
characters.push(firstCharacter);
selectedCharacter = firstCharacter;

async function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  computeView();
  setupUI();

  background(0);
  drawLoadingScreen();

  try {
    await document.fonts.load('12px "Press Start 2P"');
  } catch {
    // Use the monospace fallback if the webfont is unavailable.
  }
  textFont(ARCADE_FONT);
  background(0);
  drawLoadingScreen();

  window.addEventListener("pointercancel", stopDragging);
  window.addEventListener("blur", stopDragging);

  try {
    const [
      bg,
      idleBody,
      walkBody,
      dead,
      socializing,
      tubUse,
      toiletUse,
      kitchenUse,
      couchUse,
      bedUse,
    ] = await Promise.all([
      loadImage("Assets/Background/Background.gif"),
      loadImage("Assets/Character/Idle/BodyIdle.gif"),
      loadImage("Assets/Character/Walking/BodyWalkingSheet.png"),
      loadImage(DEAD_PATH),
      loadImage(SOCIAL_BUBBLE.path),
      loadImage("Assets/Background/UseSheets/TubUseSheet.png"),
      loadImage("Assets/Background/UseSheets/ToiletUseSheet.png"),
      loadImage("Assets/Background/UseSheets/KitchenUseSheet.png"),
      loadImage("Assets/Background/UseSheets/CouchUseSheet.png"),
      loadImage("Assets/Background/UseSheets/BedUseSheet.png"),
    ]);

    const idleMoodImages = await Promise.all(
      HEAD_MOODS.map((mood) => loadImage(mood.idlePath)),
    );
    const walkMoodImages = await Promise.all(
      HEAD_MOODS.map((mood) => loadImage(mood.walkPath)),
    );

    backgroundImg = bg;
    idleBodyImg = idleBody;
    walkBodyImg = walkBody;
    deadImg = dead;
    socializingImg = socializing;

    HEAD_MOODS.forEach((mood, index) => {
      mood.idleImage = idleMoodImages[index];
      mood.walkImage = walkMoodImages[index];
    });

    const useImages = [tubUse, toiletUse, kitchenUse, couchUse, bedUse];
    ZONES.forEach((zone, index) => {
      zone.use.image = useImages[index];
    });

    for (const character of characters) {
      character.nextDecisionAt = gameNow() + random(900, 2600);
    }

    loadState = "ready";
    restoreSavedGame();
    clockHudEl.hidden = false;
    scoreHudEl.hidden = false;
    updateScoreHud();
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

  const dtMs = Math.min(deltaTime || 16.67, 50);

  if (!gamePaused) {
    playerTimeMs += dtMs;

    updateActivities();
    updateDecay(dtMs);
    updateSocial(dtMs);
    updateDeath(dtMs);
    updateDuplication(dtMs);
    updateCharacters(dtMs);
    updateScore(dtMs);
    updateHoverState();

    if (devMode && gameNow() - lastDevUpdate > 150) {
      updateDevPanel();
      lastDevUpdate = gameNow();
    }
  }

  push();
  translate(view.x, view.y);
  scale(view.scale);

  image(backgroundImg, 0, 0, SCENE_W, SCENE_H);

  if (hoveredActivityZone) {
    drawZoneHighlight(hoveredActivityZone);
  }
  if (dragging && hoveredZone) {
    drawZoneHighlight(hoveredZone);
  }

  drawActivityOverlays();
  drawCharacters();
  drawSocialBubbles();

  pop();

  drawActivityTimers();

  if (devMode) {
    drawDevOverheads();
  }
}

// --- Geometry ----------------------------------------------------------

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function floorBoundsAt(y) {
  const t = clamp01((y - FLOOR.backY) / (FLOOR.frontY - FLOOR.backY));
  return {
    left: FLOOR.backLeft + (FLOOR.frontLeft - FLOOR.backLeft) * t,
    right: FLOOR.backRight + (FLOOR.frontRight - FLOOR.backRight) * t,
  };
}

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

// Completed activities step onto the floor beside the object, then walk to
// the middle of the room on that object's side.
function activityExitPoint(zone) {
  return ACTIVITY_EXITS[zone.id] ?? activityReturnPoint(zone);
}

function activityReturnPoint(zone) {
  const y = RETURN_FEET_Y;
  const bounds = floorBoundsAt(y);
  const inset = 60;
  return {
    x: Math.max(
      bounds.left + inset,
      Math.min(bounds.right - inset, zone.center.x),
    ),
    y,
  };
}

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

function pointInPolygon(x, y, poly) {
  let inside = false;

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersects =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersects) inside = !inside;
  }

  return inside;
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

// --- Characters --------------------------------------------------------

function updateCharacters(dtMs) {
  for (const character of characters) {
    if (
      character.dead ||
      character.activity ||
      character.socialSession ||
      character === draggedCharacter
    ) {
      continue;
    }

    if (character.walking) {
      const dx = character.target.x - character.x;
      const dy = character.target.y - character.y;
      const distance = Math.hypot(dx, dy);
      const dt = dtMs / 1000;
      const step = WALK_SPEED * depthScaleAt(character.y) * dt;

      character.walkTime += dtMs;
      character.walkFrame =
        Math.floor(character.walkTime / WALK_FRAME_MS) % WALK_FRAME_COUNT;

      if (distance <= step || distance < 0.01) {
        character.x = character.target.x;
        character.y = character.target.y;
        stopWalking(character);
      } else {
        character.x += (dx / distance) * step;
        character.y += (dy / distance) * step;
      }
    } else if (gameNow() >= character.nextDecisionAt) {
      startWalking(character);
    }
  }
}

function chooseTarget(character) {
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

function startWalking(character) {
  character.target = chooseTarget(character);
  character.walking = true;
  character.walkTime = 0;
  character.walkFrame = 0;
}

function stopWalking(character) {
  character.walking = false;
  character.target = null;
  character.nextDecisionAt = gameNow() + random(IDLE_MIN_MS, IDLE_MAX_MS);
}

function averageNeeds(character, includeSocial = true) {
  let total = 0;
  let count = 0;

  for (const need of NEEDS) {
    if (!includeSocial && need.id === "social") continue;
    total += character.needs[need.id] ?? 0;
    count++;
  }

  return count ? total / count : 0;
}

function moodFor(character) {
  const average = averageNeeds(character, true);

  for (const mood of HEAD_MOODS) {
    if (average >= mood.threshold) return mood;
  }

  return HEAD_MOODS[HEAD_MOODS.length - 1];
}

function drawCharacter(character) {
  const scale = depthScaleAt(character.y);

  if (character.dead) {
    drawDead(character, scale);
    return;
  }

  if (character.walking) {
    drawWalking(character, scale);
  } else {
    drawIdle(character, scale);
  }
}

function drawDead(character, scale) {
  const width = DEAD.sw * scale;
  const height = DEAD.sh * scale;

  image(
    deadImg,
    character.x - width / 2,
    character.y - height,
    width,
    height,
    DEAD.sx,
    DEAD.sy,
    DEAD.sw,
    DEAD.sh,
  );
}

function drawIdle(character, scale) {
  const mood = moodFor(character);
  const left = character.x - (SPRITE_W * scale) / 2;
  const top = character.y - IDLE_H * scale;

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
    mood.idleImage,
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

function drawWalking(character, scale) {
  const mood = moodFor(character);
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
    mood.walkImage,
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

function drawCharacters() {
  const visible = characters.filter((character) => !character.activity);
  const dragged =
    draggedCharacter && !draggedCharacter.activity ? draggedCharacter : null;
  const others = visible
    .filter((character) => character !== dragged)
    .sort((a, b) => a.y - b.y);

  for (const character of others) {
    if (
      !character.dead &&
      needsPanelOpen &&
      character === selectedCharacter
    ) {
      drawSelectionRing(character);
    }
    drawCharacter(character);
  }

  if (dragged && !dragged.dead) {
    if (needsPanelOpen && dragged === selectedCharacter) {
      drawSelectionRing(dragged);
    }
    drawCharacter(dragged);
  } else if (dragged) {
    drawCharacter(dragged);
  }
}

function drawSelectionRing(character) {
  const scale = depthScaleAt(character.y);
  push();
  noFill();
  stroke(255, 217, 61, 185);
  strokeWeight(2.5 / view.scale);
  ellipse(character.x, character.y, 94 * scale, 24 * scale);
  pop();
}

// --- Needs panel -------------------------------------------------------

function setupUI() {
  buildNeedsPanel();
  setNeedsPanel(false);
  setDevMode(false);

  needsCloseEl.addEventListener("click", () => setNeedsPanel(false));
  fullscreenButtonEl.addEventListener("click", toggleFullscreen);
  devToggleEl.addEventListener("click", toggleDevMode);
  menuToggleEl.addEventListener("click", openMenu);
  menuContinueEl.addEventListener("click", closeMenu);
  menuLeaderboardButtonEl.addEventListener("click", showLeaderboard);
  leaderboardBackEl.addEventListener("click", backFromLeaderboard);
  menuSaveEl.addEventListener("click", saveAndQuit);
  menuGiveUpEl.addEventListener("click", showGiveUpConfirm);
  giveUpCancelEl.addEventListener("click", cancelGiveUp);
  giveUpConfirmEl.addEventListener("click", giveUp);
  savedResumeEl.addEventListener("click", resumeFromSaved);
  menuVolumeEl.addEventListener("input", () =>
    setGameVolume(menuVolumeEl.value),
  );
  loadVolumePreference();
  loadLastName();

  if (soundtrackEl) {
    soundtrackEl.addEventListener(
      "error",
      () => console.warn("Smile More: could not load the soundtrack."),
      { once: true },
    );
    window.addEventListener("pointerdown", startSoundtrack, true);
    window.addEventListener("keydown", startSoundtrack, true);
    window.addEventListener("click", startSoundtrack, true);
  }

  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

  if (!fullscreenSupported()) {
    fullscreenButtonEl.classList.add("is-unsupported");
  }
  updateFullscreenButton();

  for (const element of [
    needsPanelEl,
    fullscreenButtonEl,
    devToggleEl,
    devPanelEl,
    menuToggleEl,
    gameMenuEl,
    savedScreenEl,
  ]) {
    element.addEventListener("pointerdown", (event) => event.stopPropagation());
    element.addEventListener("pointerup", (event) => event.stopPropagation());
    element.addEventListener("click", (event) => event.stopPropagation());
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (menuOpen) {
      if (!menuLeaderboardEl.hidden) {
        backFromLeaderboard();
      } else if (!menuConfirmEl.hidden) {
        cancelGiveUp();
      } else {
        closeMenu();
      }
      return;
    }

    if (savedScreenOpen) {
      resumeFromSaved();
      return;
    }

    if (needsPanelOpen) setNeedsPanel(false);
  });
}

function buildNeedsPanel() {
  needsGridEl.innerHTML = "";

  for (const need of NEEDS) {
    const value = selectedCharacter ? selectedCharacter.needs[need.id] : 0;
    const card = document.createElement("div");
    card.className = "need";
    card.style.setProperty("--need-color", need.color);
    card.innerHTML = `
      <div class="need__label">${need.label}</div>
      <div class="need__bar">
        <span class="need__icon" aria-hidden="true">${need.icon}</span>
        <div
          class="need__track"
          role="progressbar"
          aria-label="${need.label}"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${Math.round(value)}"
        >
          <div class="need__fill" style="width:${value}%"></div>
        </div>
      </div>
    `;

    need.fillElement = card.querySelector(".need__fill");
    need.trackElement = card.querySelector(".need__track");
    needsGridEl.appendChild(card);
  }

  updateNeedsPanel();
}

function updateNeedsPanel() {
  if (!selectedCharacter) return;

  for (const need of NEEDS) {
    if (!need.fillElement) continue;
    const value = Math.max(
      0,
      Math.min(100, selectedCharacter.needs[need.id] ?? 0),
    );
    need.fillElement.style.width = `${value}%`;
    need.trackElement.setAttribute(
      "aria-valuenow",
      String(Math.round(value)),
    );
  }
}

function setNeedsPanel(open) {
  needsPanelOpen = !!open;
  needsPanelEl.classList.toggle("is-open", needsPanelOpen);
  needsPanelEl.setAttribute("aria-hidden", String(!needsPanelOpen));
}

function setDevMode(open) {
  devMode = !!open;
  devToggleEl.setAttribute("aria-pressed", String(devMode));
  devPanelEl.classList.toggle("is-open", devMode);
  devPanelEl.setAttribute("aria-hidden", String(!devMode));

  if (devMode) {
    updateDevPanel();
  } else {
    devRowsEl.replaceChildren();
  }
}

function toggleDevMode() {
  setDevMode(!devMode);
}

function activityRemainingText(zone) {
  const activity = zone.activity;
  if (!activity) return "";

  if (activity.mode === "continuous") {
    return `fun ${Math.round(activity.character.needs[activity.need] ?? 0)}%`;
  }

  const remaining = Math.max(
    0,
    activity.duration - (gameNow() - activity.startedAt),
  );
  return `${(remaining / 1000).toFixed(1)}s`;
}

function duplicationStatus(character, compact = false) {
  if (character.dead) return "DEAD";

  if (character.highStatsMs >= DUP_TIME_MS) {
    if (canSpawnDuplicate(character)) return "READY";
    return compact ? "READY*" : "READY (waiting for floor/idle)";
  }

  const time = (character.highStatsMs / 1000).toFixed(1);
  const total = DUP_TIME_MS / 1000;
  return `${time}/${total}${
    duplicationQualifies(character) ? "" : " paused"
  }`;
}

function socialStatusText(character, compact = false) {
  if (character.dead) return "dead";

  if (character.socialSession) {
    const remaining = Math.max(
      0,
      SOCIAL_TALK_MS - (gameNow() - character.socialSession.startedAt),
    );
    return compact
      ? `talk ${(remaining / 1000).toFixed(1)}s`
      : `talking ${(remaining / 1000).toFixed(1)}s`;
  }

  const cooldown = Math.max(0, character.socialCooldownUntil - gameNow());
  if (cooldown > 0) {
    return compact
      ? `cd ${(cooldown / 1000).toFixed(1)}s`
      : `cooldown ${(cooldown / 1000).toFixed(1)}s`;
  }

  return "ready";
}

function devRowText(character) {
  const average = averageNeeds(character, true);
  const deathAverage = averageNeeds(character, false);
  const stats = NEEDS.map(
    (need) =>
      `${need.label.slice(0, 3)} ${Math.round(character.needs[need.id] ?? 0)}`,
  ).join("  ");
  const duplication = duplicationStatus(character);
  const death = character.dead
    ? "DEAD"
    : `${(character.deathTimer / 1000).toFixed(1)}/${DEATH_TIME_MS / 1000}`;
  const mood = character.dead ? "dead" : moodFor(character).id;
  const social = socialStatusText(character);
  const activity = character.activity
    ? `${character.activity.label} ${activityRemainingText(character.activity)}`
    : character.dead
      ? "dead"
      : character.walking
        ? "walking"
        : "idle";

  return `#${character.id}  avg ${Math.round(average)}%  deathAvg ${Math.round(
    deathAverage,
  )}%  mood ${mood}  ${activity}  social ${social}
${stats}
dup ${duplication}  |  death ${death}`;
}

function updateDevPanel() {
  if (!devMode) return;

  const fragment = document.createDocumentFragment();

  for (const character of [...characters].sort((a, b) => a.id - b.id)) {
    const row = document.createElement("div");
    row.className =
      "dev-row" +
      (character.dead
        ? " dev-row--dead"
        : character.activity
          ? " dev-row--active"
          : "");
    row.textContent = devRowText(character);
    fragment.appendChild(row);
  }

  devRowsEl.replaceChildren(fragment);

  const title = devPanelEl.querySelector(".dev-panel__title");
  if (title) {
    title.textContent = `DEV - ${characters.length} character${
      characters.length === 1 ? "" : "s"
    }`;
  }
}

function devOverheadText(character) {
  const average = averageNeeds(character, true);
  const deathAverage = averageNeeds(character, false);
  const stats = NEEDS.map(
    (need) => `${need.label.slice(0, 3)}${Math.round(character.needs[need.id] ?? 0)}`,
  ).join(" ");
  const duplication = duplicationStatus(character, true);
  const death = character.dead
    ? "DEAD"
    : `${(character.deathTimer / 1000).toFixed(1)}`;
  const activity = character.activity
    ? ` ${character.activity.label} ${activityRemainingText(character.activity)}`
    : "";
  const mood = character.dead ? "dead" : moodFor(character).id;
  const social = socialStatusText(character, true);

  return `#${character.id} ${Math.round(average)}% d${Math.round(
    deathAverage,
  )}% ${stats} dup ${duplication} death ${death}/${
    DEATH_TIME_MS / 1000
  } ${mood} ${social}${activity}`;
}

function drawDevOverheads() {
  push();
  textFont(ARCADE_FONT);
  textSize(8);
  textAlign(LEFT, BOTTOM);

  for (const character of characters) {
    let anchorX;
    let top;

    if (character.dead) {
      const scale = depthScaleAt(character.y);
      anchorX = view.x + character.x * view.scale;
      top =
        view.y +
        (character.y - DEAD.sh * scale) * view.scale;
    } else if (character.activity) {
      const zone = character.activity;
      anchorX =
        view.x +
        ((zone.bounds.left + zone.bounds.right) / 2) * view.scale;
      top = view.y + zone.bounds.top * view.scale;
    } else {
      const bounds = spriteBoundsFor(character);
      anchorX =
        view.x + ((bounds.left + bounds.right) / 2) * view.scale;
      top = view.y + bounds.top * view.scale;
    }

    const label = devOverheadText(character);
    const labelWidth = textWidth(label);
    const left = constrain(anchorX - labelWidth / 2, 6, width - labelWidth - 6);
    const baseline = Math.max(15, top - 7);

    noStroke();
    fill(0, 0, 0, 190);
    rect(left - 4, baseline - 13, labelWidth + 8, 15, 3);

    fill(character.dead ? color(255, 140, 140) : 255);
    text(label, left, baseline);
  }

  pop();
}

// --- Score and session stats -------------------------------------------

function livingCharacterCount() {
  let count = 0;
  for (const character of characters) {
    if (!character.dead) count++;
  }
  return count;
}

function scoreMultiplier() {
  return 1 + livingCharacterCount() * 0.5;
}

function formatPlayTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  const pad = (value) => String(value).padStart(2, "0");

  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

function updateScore(dtMs) {
  const before = Math.floor(score);
  score += (dtMs / 1000) * scoreMultiplier();
  pendingScorePopup += Math.max(0, Math.floor(score) - before);

  if (
    pendingScorePopup > 0 &&
    gameNow() - lastScorePopupAt >= SCORE_POPUP_INTERVAL_MS
  ) {
    showScorePopup(`+${pendingScorePopup}`);
    pendingScorePopup = 0;
    lastScorePopupAt = gameNow();
  }

  updateScoreHud();
}

function showScorePopup(text, penalty = false) {
  if (!scorePopupsEl) return;

  const popup = document.createElement("div");
  popup.className = "score-popup" + (penalty ? " score-popup--penalty" : "");
  popup.textContent = text;
  scorePopupsEl.appendChild(popup);
  popup.addEventListener("animationend", () => popup.remove(), { once: true });
  setTimeout(() => popup.remove(), 1200);
}

function updateScoreHud() {
  const timeText = formatPlayTime(playerTimeMs);
  const scoreText = String(Math.trunc(score));
  const multiplierText = `x${scoreMultiplier().toFixed(1)}`;
  const deathsText = String(deathCount);
  const smileysText = String(duplicateCount);

  if (clockHudEl.textContent !== timeText) {
    clockHudEl.textContent = timeText;
  }
  if (scoreValueEl.textContent !== scoreText) {
    scoreValueEl.textContent = scoreText;
  }
  if (scoreMultiplierEl.textContent !== multiplierText) {
    scoreMultiplierEl.textContent = multiplierText;
  }
  if (scoreDeathsEl.textContent !== deathsText) {
    scoreDeathsEl.textContent = deathsText;
  }
  if (scoreSmileysEl.textContent !== smileysText) {
    scoreSmileysEl.textContent = smileysText;
  }

  const showSmileys = duplicateCount > 0;
  if (scoreSmileysRowEl.hidden !== !showSmileys) {
    scoreSmileysRowEl.hidden = !showSmileys;
  }
}

// --- Menu, saving, and reset -------------------------------------------

function clampVolume(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : 0;
}

function loadVolumePreference() {
  try {
    const stored = Number.parseFloat(localStorage.getItem(VOLUME_KEY));
    if (Number.isFinite(stored)) gameVolume = clampVolume(stored);
  } catch {
    // Storage may be unavailable; keep the default volume.
  }

  menuVolumeEl.value = String(gameVolume);
  if (soundtrackEl) soundtrackEl.volume = gameVolume;
}

function persistVolume() {
  try {
    localStorage.setItem(VOLUME_KEY, String(gameVolume));
  } catch {
    // Storage may be unavailable; the slider still works for this session.
  }
}

function setGameVolume(value) {
  gameVolume = clampVolume(value);
  menuVolumeEl.value = String(gameVolume);
  if (soundtrackEl) soundtrackEl.volume = gameVolume;
  persistVolume();
}

function startSoundtrack() {
  if (!soundtrackEl || soundtrackStarted || soundtrackStarting) return;

  soundtrackStarting = true;
  soundtrackEl.volume = gameVolume;

  try {
    const playback = soundtrackEl.play();
    if (playback && typeof playback.then === "function") {
      playback
        .then(() => {
          soundtrackStarted = true;
          soundtrackStarting = false;
        })
        .catch(() => {
          soundtrackStarting = false;
          // A later click or key press will try again.
        });
    } else {
      soundtrackStarted = true;
      soundtrackStarting = false;
    }
  } catch {
    soundtrackStarting = false;
    // Ignore playback failures; the game itself continues.
  }
}

function loadLastName() {
  try {
    const stored = localStorage.getItem(USERNAME_KEY);
    if (stored) lastName = stored.trim().slice(0, 24);
  } catch {
    // Storage may be unavailable.
  }
}

function persistLastName(name) {
  try {
    localStorage.setItem(USERNAME_KEY, name);
  } catch {
    // Storage may be unavailable.
  }
}

function leaderboardSort(a, b) {
  return b.score - a.score || a.timeMs - b.timeMs || a.date - b.date;
}

function loadLeaderboard() {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];

    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];

    return entries
      .filter(
        (entry) =>
          entry &&
          typeof entry.name === "string" &&
          Number.isFinite(entry.score),
      )
      .map((entry) => ({
        name: entry.name.trim().slice(0, 24) || "Anonymous",
        score: Math.trunc(entry.score),
        timeMs: Number.isFinite(entry.timeMs)
          ? Math.max(0, entry.timeMs)
          : 0,
        deaths: Number.isFinite(entry.deaths)
          ? Math.max(0, entry.deaths)
          : 0,
        smileys: Number.isFinite(entry.smileys)
          ? Math.max(0, entry.smileys)
          : 0,
        date: Number.isFinite(entry.date) ? entry.date : 0,
      }))
      .sort(leaderboardSort)
      .slice(0, LEADERBOARD_LIMIT);
  } catch {
    return [];
  }
}

function recordLeaderboardScore(name) {
  const entries = loadLeaderboard();

  entries.push({
    name: name.trim().slice(0, 24) || "Anonymous",
    score: Math.trunc(score),
    timeMs: Math.round(playerTimeMs),
    deaths: deathCount,
    smileys: duplicateCount,
    date: Date.now(),
  });

  entries.sort(leaderboardSort);

  try {
    localStorage.setItem(
      LEADERBOARD_KEY,
      JSON.stringify(entries.slice(0, LEADERBOARD_LIMIT)),
    );
    return true;
  } catch (error) {
    console.warn("Smile More: could not save the leaderboard score.", error);
    return false;
  }
}

function renderLeaderboard() {
  const entries = loadLeaderboard();
  leaderboardListEl.replaceChildren();

  if (entries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "leaderboard__empty";
    empty.textContent = "NO SCORES YET.\nGIVE UP TO RECORD ONE.";
    leaderboardListEl.appendChild(empty);
    return;
  }

  const medals = [
    {
      icon: "🥇",
      label: "Gold medal",
      className: "leaderboard__place--gold",
    },
    {
      icon: "🥈",
      label: "Silver medal",
      className: "leaderboard__place--silver",
    },
    {
      icon: "🥉",
      label: "Bronze medal",
      className: "leaderboard__place--bronze",
    },
  ];

  const fragment = document.createDocumentFragment();

  entries.forEach((entry, index) => {
    const row = document.createElement("div");
    row.className = "leaderboard__row";
    row.setAttribute("role", "listitem");
    row.title = `${formatPlayTime(entry.timeMs)} · ${entry.deaths} deaths · ${entry.smileys} smileys`;

    const place = document.createElement("span");
    const medal = medals[index];

    if (medal) {
      place.className = `leaderboard__place ${medal.className}`;
      place.textContent = medal.icon;
      place.setAttribute("role", "img");
      place.setAttribute("aria-label", medal.label);
    } else {
      place.className = "leaderboard__place";
      place.textContent = String(index + 1);
    }

    const name = document.createElement("span");
    name.className = "leaderboard__name";
    name.textContent = entry.name;
    name.title = entry.name;

    const points = document.createElement("span");
    points.className = "leaderboard__score";
    points.textContent = String(entry.score);

    row.append(place, name, points);
    fragment.appendChild(row);
  });

  leaderboardListEl.appendChild(fragment);
}

function showLeaderboard() {
  menuMainEl.hidden = true;
  menuConfirmEl.hidden = true;
  menuLeaderboardEl.hidden = false;
  renderLeaderboard();
  leaderboardBackEl.focus();
}

function backFromLeaderboard() {
  showMenuMain();
  menuLeaderboardButtonEl.focus();
}

function showMenuMain() {
  menuMainEl.hidden = false;
  menuConfirmEl.hidden = true;
  menuLeaderboardEl.hidden = true;
}

function openMenu() {
  if (loadState !== "ready" || gamePaused) return;

  startSoundtrack();
  gamePaused = true;
  menuOpen = true;
  savedScreenOpen = false;

  stopDragging();
  hoveredZone = null;
  hoveredActivityZone = null;
  updateCursor();

  showMenuMain();
  menuStatusEl.textContent = "";
  menuVolumeEl.value = String(gameVolume);

  gameMenuEl.hidden = false;
  gameMenuEl.setAttribute("aria-hidden", "false");
  menuToggleEl.setAttribute("aria-expanded", "true");
  menuContinueEl.focus();
}

function closeMenu() {
  if (!menuOpen) return;

  menuOpen = false;
  gameMenuEl.hidden = true;
  gameMenuEl.setAttribute("aria-hidden", "true");
  menuToggleEl.setAttribute("aria-expanded", "false");
  gamePaused = false;
  menuToggleEl.focus();
}

function showGiveUpConfirm() {
  menuMainEl.hidden = true;
  menuLeaderboardEl.hidden = true;
  menuConfirmEl.hidden = false;
  giveUpNameEl.value = lastName;
  giveUpScoreEl.textContent = String(Math.trunc(score));
  giveUpNameEl.focus();
  giveUpNameEl.select();
}

function cancelGiveUp() {
  showMenuMain();
  menuGiveUpEl.focus();
}

function saveAndQuit() {
  if (!saveGame()) {
    menuStatusEl.textContent = "Could not save in this browser.";
    return;
  }

  menuOpen = false;
  gameMenuEl.hidden = true;
  gameMenuEl.setAttribute("aria-hidden", "true");
  menuToggleEl.setAttribute("aria-expanded", "false");
  menuStatusEl.textContent = "";

  savedScreenOpen = true;
  savedScreenEl.hidden = false;
  savedScreenEl.setAttribute("aria-hidden", "false");
  savedResumeEl.focus();
}

function resumeFromSaved() {
  if (!savedScreenOpen) return;

  savedScreenOpen = false;
  savedScreenEl.hidden = true;
  savedScreenEl.setAttribute("aria-hidden", "true");
  gamePaused = false;
  menuToggleEl.focus();
}

function buildSaveData() {
  const now = gameNow();

  return {
    version: 1,
    savedAt: Date.now(),
    playerTimeMs,
    score,
    deathCount,
    duplicateCount,
    nextCharacterId,
    selectedCharacterId: selectedCharacter ? selectedCharacter.id : null,
    needsPanelOpen,
    devMode,
    characters: characters.map((character) => ({
      id: character.id,
      x: character.x,
      y: character.y,
      walking: character.walking,
      target: character.target
        ? { x: character.target.x, y: character.target.y }
        : null,
      walkFrame: character.walkFrame,
      walkTime: character.walkTime,
      needs: { ...character.needs },
      highStatsMs: character.highStatsMs,
      dead: character.dead,
      deathTimer: character.deathTimer,
      nextDecisionInMs: Math.max(0, character.nextDecisionAt - now),
      socialCooldownInMs: Math.max(
        0,
        character.socialCooldownUntil - now,
      ),
    })),
    zones: ZONES.map((zone) => ({
      id: zone.id,
      activity: zone.activity
        ? {
            characterId: zone.activity.character.id,
            elapsedMs: Math.max(0, now - zone.activity.startedAt),
            mode: zone.activity.mode,
            need: zone.activity.need,
            duration: zone.activity.duration,
            startNeed: zone.activity.startNeed,
            targetNeed: zone.activity.targetNeed,
            gainDelay: zone.activity.gainDelay,
            rate: zone.activity.rate,
          }
        : null,
    })),
    socialSessions: socialSessions.map((session) => ({
      participantIds: session.participants.map((character) => character.id),
      elapsedMs: Math.max(0, now - session.startedAt),
      gainedMs: session.gainedMs,
    })),
  };
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(buildSaveData()));
    persistVolume();
    return true;
  } catch (error) {
    console.error("Smile More: could not save the game.", error);
    return false;
  }
}

function restoreSavedGame() {
  let data;

  try {
    data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  } catch {
    return false;
  }

  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.characters) ||
    data.characters.length === 0
  ) {
    return false;
  }

  playerTimeMs = Math.max(0, Number(data.playerTimeMs) || 0);
  score = Number.isFinite(data.score) ? data.score : 0;
  deathCount = Math.max(0, Number(data.deathCount) || 0);
  duplicateCount = Math.max(0, Number(data.duplicateCount) || 0);

  const now = gameNow();
  pendingScorePopup = 0;
  lastScorePopupAt = now;
  const restoredCharacters = [];
  const byId = new Map();

  for (const saved of data.characters) {
    if (!saved || !Number.isFinite(saved.id)) continue;

    const needs = {};
    for (const need of NEEDS) {
      const value = saved.needs ? saved.needs[need.id] : undefined;
      needs[need.id] = Number.isFinite(value) ? value : 0;
    }

    const character = createCharacter(
      Number.isFinite(saved.x) ? saved.x : HOME_FEET.x,
      Number.isFinite(saved.y) ? saved.y : HOME_FEET.y,
      needs,
    );

    character.id = saved.id;
    character.walking = !!saved.walking && !!saved.target;
    character.target = saved.target
      ? { x: Number(saved.target.x) || 0, y: Number(saved.target.y) || 0 }
      : null;
    character.nextDecisionAt =
      now + Math.max(0, Number(saved.nextDecisionInMs) || 0);
    character.walkFrame = Number(saved.walkFrame) || 0;
    character.walkTime = Number(saved.walkTime) || 0;
    character.highStatsMs = Number(saved.highStatsMs) || 0;
    character.dead = !!saved.dead;
    character.deathTimer = Number(saved.deathTimer) || 0;
    character.socialCooldownUntil =
      now + Math.max(0, Number(saved.socialCooldownInMs) || 0);

    restoredCharacters.push(character);
    byId.set(character.id, character);
  }

  if (restoredCharacters.length === 0) {
    playerTimeMs = 0;
    score = 0;
    deathCount = 0;
    duplicateCount = 0;
    return false;
  }

  characters.length = 0;
  socialSessions.length = 0;

  for (const zone of ZONES) {
    zone.activity = null;
    zone.occupant = null;
  }

  characters.push(...restoredCharacters);
  nextCharacterId = Math.max(
    Number(data.nextCharacterId) || 1,
    ...characters.map((character) => character.id + 1),
  );

  for (const savedZone of Array.isArray(data.zones) ? data.zones : []) {
    if (!savedZone || !savedZone.activity) continue;

    const zone = ZONES.find((entry) => entry.id === savedZone.id);
    const character = byId.get(savedZone.activity.characterId);

    if (!zone || !character || character.dead) continue;

    zone.occupant = character;
    character.activity = zone;
    character.walking = false;
    character.target = null;
    zone.activity = {
      character,
      startedAt:
        now - Math.max(0, Number(savedZone.activity.elapsedMs) || 0),
      mode: savedZone.activity.mode,
      need: savedZone.activity.need,
      duration: Number(savedZone.activity.duration) || 0,
      startNeed: Number(savedZone.activity.startNeed) || 0,
      targetNeed: Number(savedZone.activity.targetNeed) || 0,
      gainDelay: savedZone.activity.gainDelay,
      rate: Number(savedZone.activity.rate) || 0,
    };
  }

  for (const savedSession of Array.isArray(data.socialSessions)
    ? data.socialSessions
    : []) {
    const participantIds =
      savedSession && Array.isArray(savedSession.participantIds)
        ? savedSession.participantIds
        : [];
    const participants = participantIds
      .map((id) => byId.get(id))
      .filter(Boolean);

    if (
      participants.length === 0 ||
      participants.some(
        (character) =>
          character.dead || character.activity || character.socialSession,
      )
    ) {
      continue;
    }

    const session = {
      participants,
      startedAt:
        now - Math.max(0, Number(savedSession.elapsedMs) || 0),
      gainedMs: Math.max(0, Number(savedSession.gainedMs) || 0),
    };

    socialSessions.push(session);

    for (const participant of participants) {
      participant.socialSession = session;
      participant.walking = false;
      participant.target = null;
    }
  }

  selectedCharacter =
    byId.get(data.selectedCharacterId) ||
    characters.find((character) => !character.dead) ||
    characters[0];

  dragging = false;
  draggedCharacter = null;
  grabOffset = { x: 0, y: 0 };
  hoveredZone = null;
  hoveredActivityZone = null;
  activityGrabZone = null;
  activityGrabScreen = { x: 0, y: 0 };
  pressStartedOnCharacter = false;
  pressMoved = false;
  tapWillClosePanel = false;
  draggedFromActivity = false;

  setNeedsPanel(!!data.needsPanelOpen);
  setDevMode(!!data.devMode);
  updateNeedsPanel();
  updateScoreHud();
  return true;
}

function resetGameState() {
  playerTimeMs = 0;
  score = 0;
  deathCount = 0;
  duplicateCount = 0;
  pendingScorePopup = 0;
  lastScorePopupAt = 0;
  lastDevUpdate = 0;
  nextCharacterId = 1;

  characters.length = 0;
  socialSessions.length = 0;

  for (const zone of ZONES) {
    zone.activity = null;
    zone.occupant = null;
  }

  const character = createCharacter(HOME_FEET.x, HOME_FEET.y);
  character.nextDecisionAt = gameNow() + random(IDLE_MIN_MS, IDLE_MAX_MS);
  characters.push(character);
  selectedCharacter = character;

  dragging = false;
  draggedCharacter = null;
  grabOffset = { x: 0, y: 0 };
  hoveredZone = null;
  hoveredActivityZone = null;
  activityGrabZone = null;
  activityGrabScreen = { x: 0, y: 0 };
  pressStartedOnCharacter = false;
  pressMoved = false;
  tapWillClosePanel = false;
  draggedFromActivity = false;

  setNeedsPanel(false);
  setDevMode(false);
  buildNeedsPanel();
  updateScoreHud();
  scorePopupsEl.replaceChildren();
  cursor("default");
}

function giveUp() {
  const name = giveUpNameEl.value.trim().slice(0, 24) || "Anonymous";
  lastName = name;
  persistLastName(name);
  recordLeaderboardScore(name);

  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }

  resetGameState();

  menuOpen = false;
  gameMenuEl.hidden = true;
  gameMenuEl.setAttribute("aria-hidden", "true");
  menuToggleEl.setAttribute("aria-expanded", "false");
  savedScreenOpen = false;
  savedScreenEl.hidden = true;
  savedScreenEl.setAttribute("aria-hidden", "true");
  gamePaused = false;
  showMenuMain();
  menuStatusEl.textContent = "";
  menuToggleEl.focus();
}

// --- Activities --------------------------------------------------------

function activityConfigFor(character, zone) {
  const needs = character.needs;

  switch (zone.id) {
    case "toilet":
      return {
        mode: "fixed",
        need: "bladder",
        duration: USE_DURATION_MS,
        startNeed: needs.bladder,
        targetNeed: 100,
      };
    case "tub":
      return {
        mode: "fixed",
        need: "hygiene",
        duration: USE_DURATION_MS,
        startNeed: needs.hygiene,
        targetNeed: Math.min(100, needs.hygiene + 70),
      };
    case "kitchen":
      return {
        mode: "fixed",
        need: "hunger",
        duration: USE_DURATION_MS,
        startNeed: needs.hunger,
        targetNeed: Math.min(100, needs.hunger + 50),
        gainDelay: 0.5,
      };
    case "bed": {
      const missing = Math.max(0, 100 - needs.energy);
      return {
        mode: "fixed",
        need: "energy",
        duration: missing * 250,
        startNeed: needs.energy,
        targetNeed: 100,
      };
    }
    case "couch":
      return {
        mode: "continuous",
        need: "fun",
        rate: FUN_RATE,
        startNeed: needs.fun,
        targetNeed: 100,
      };
    default:
      return null;
  }
}

function startActivity(character, zone) {
  if (!zone || character.activity) return false;

  if (zone.occupant) {
    if (zone.id !== "couch" || zone.occupant === character) return false;
    completeActivity(zone);
  }

  const config = activityConfigFor(character, zone);
  if (!config) return false;

  zone.occupant = character;
  character.activity = zone;
  zone.activity = {
    character,
    startedAt: gameNow(),
    ...config,
  };

  character.walking = false;
  character.target = null;

  hoveredZone = null;

  if (selectedCharacter === character) {
    updateNeedsPanel();
  }

  return true;
}

function updateActivities() {
  for (const zone of ZONES) {
    const activity = zone.activity;
    if (!activity) continue;

    const character = activity.character;
    const elapsed = gameNow() - activity.startedAt;

    if (activity.mode === "continuous") {
      character.needs[activity.need] = Math.min(
        100,
        activity.startNeed + (elapsed / 1000) * activity.rate,
      );
    } else {
      const progress =
        activity.duration <= 0
          ? 1
          : clamp01(elapsed / activity.duration);
      let gainProgress = progress;

      if (activity.gainDelay) {
        gainProgress = clamp01(
          (progress - activity.gainDelay) / (1 - activity.gainDelay),
        );
      }

      character.needs[activity.need] =
        activity.startNeed +
        (activity.targetNeed - activity.startNeed) * gainProgress;

      if (progress >= 1) {
        character.needs[activity.need] = activity.targetNeed;
        completeActivity(zone);
        continue;
      }
    }

    if (selectedCharacter === character) {
      updateNeedsPanel();
    }
  }
}

function completeActivity(zone) {
  const activity = zone.activity;
  if (!activity) return;

  const character = activity.character;
  zone.activity = null;
  zone.occupant = null;
  character.activity = null;

  const exit = activityExitPoint(zone);
  const destination = activityReturnPoint(zone);

  character.x = exit.x;
  character.y = exit.y;
  character.walking = true;
  character.target = destination;
  character.walkFrame = 0;
  character.walkTime = 0;
  character.nextDecisionAt = gameNow() + random(IDLE_MIN_MS, IDLE_MAX_MS);

  if (hoveredActivityZone === zone) hoveredActivityZone = null;
  if (selectedCharacter === character) updateNeedsPanel();
}

function cancelActivity(zone) {
  const activity = zone.activity;
  if (!activity) return;

  const character = activity.character;
  zone.activity = null;
  zone.occupant = null;
  character.activity = null;

  if (hoveredActivityZone === zone) hoveredActivityZone = null;
  if (selectedCharacter === character) updateNeedsPanel();
}

function drawActivityOverlays() {
  for (const zone of ZONES) {
    const activity = zone.activity;
    if (!activity) continue;

    const use = zone.use;
    if (!use.image) continue;

    const elapsed = gameNow() - activity.startedAt;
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
}

function drawActivityTimers() {
  const bars = [];

  for (const zone of ZONES) {
    const activity = zone.activity;
    if (!activity) continue;

    const character = activity.character;
    let fill;

    if (activity.mode === "continuous") {
      fill = (character.needs[activity.need] ?? 0) / 100;
    } else {
      const progress =
        activity.duration <= 0
          ? 1
          : clamp01((gameNow() - activity.startedAt) / activity.duration);
      fill = 1 - progress;
    }

    const anchorX =
      view.x + ((zone.bounds.left + zone.bounds.right) / 2) * view.scale;
    const anchorY = view.y + zone.bounds.top * view.scale;

    bars.push({
      zone,
      activity,
      fill: clamp01(fill),
      anchorX,
      desiredTop: Math.max(64, anchorY - 38),
    });
  }

  if (!bars.length) return;

  const barW = Math.min(280, width * 0.68);
  const barH = 14;
  const labelHeight = 30;
  const gap = 4;
  const placed = [];

  bars.sort((a, b) => a.desiredTop - b.desiredTop);

  for (const bar of bars) {
    const left = constrain(bar.anchorX - barW / 2, 12, width - barW - 12);
    let top = bar.desiredTop;
    let rect = {
      left,
      top: top - labelHeight,
      right: left + barW,
      bottom: top + barH + gap,
    };

    let guard = 0;
    while (
      placed.some((other) => rectsOverlap(other, rect)) &&
      guard < 8
    ) {
      top -= 52;
      rect = {
        left,
        top: top - labelHeight,
        right: left + barW,
        bottom: top + barH + gap,
      };
      guard++;
    }

    top = Math.max(64, top);
    rect = {
      left,
      top: top - labelHeight,
      right: left + barW,
      bottom: top + barH + gap,
    };
    placed.push(rect);

    drawActivityBar(bar, left, top, barW, barH);
  }
}

function rectsOverlap(a, b) {
  return !(
    a.right < b.left ||
    b.right < a.left ||
    a.bottom < b.top ||
    b.bottom < a.top
  );
}

function drawActivityBar(bar, x, y, w, h) {
  const need = NEEDS.find((entry) => entry.id === bar.activity.need);
  const color = need ? need.color : "#ffd93d";
  const label = bar.zone.label;

  push();
  rectMode(CORNER);
  textAlign(CENTER, CENTER);
  textSize(11);

  const labelW = textWidth(label) + 20;
  noStroke();
  fill(0, 0, 0, 175);
  rect(x + w / 2 - labelW / 2, y - 30, labelW, 21, 7);
  fill(255);
  text(label, x + w / 2, y - 19.5);

  noStroke();
  fill(0, 0, 0, 175);
  rect(x, y, w, h, 7);

  noFill();
  stroke(255, 255, 255, 150);
  strokeWeight(1);
  rect(x, y, w, h, 7);

  noStroke();
  fill(color);
  const fillW = (w - 4) * bar.fill;
  if (fillW > 1) {
    rect(x + 2, y + 2, fillW, h - 4, Math.min(5, fillW / 2));
  }

  pop();
}

// --- Decay and death ---------------------------------------------------

function updateDecay(dtMs) {
  const amount = (DECAY_PER_SECOND * dtMs) / 1000;
  let selectedChanged = false;

  for (const character of characters) {
    if (character.dead) continue;

    const activeNeed = character.activity
      ? character.activity.activity.need
      : null;

    for (const need of NEEDS) {
      if (need.id === activeNeed) continue;

      const before = character.needs[need.id] ?? 0;
      const after = Math.max(0, before - amount);
      if (after !== before) {
        character.needs[need.id] = after;
        if (character === selectedCharacter) selectedChanged = true;
      }
    }
  }

  if (selectedChanged) updateNeedsPanel();
}

function updateDeath(dtMs) {
  for (const character of characters) {
    if (character.dead) continue;

    const average = averageNeeds(character, false);

    if (average < DEATH_THRESHOLD) {
      character.deathTimer += dtMs;
      if (character.deathTimer >= DEATH_TIME_MS) {
        killCharacter(character);
      }
    } else {
      character.deathTimer = 0;
    }
  }
}

function killCharacter(character) {
  if (!character || character.dead) return;

  deathCount += 1;
  score -= 1000;
  showScorePopup("-1000", true);

  if (character.socialSession) {
    endSocialSession(character.socialSession);
  }

  if (character.activity) {
    cancelActivity(character.activity);
  }

  if (draggedCharacter === character) {
    dragging = false;
    draggedCharacter = null;
    hoveredZone = null;
    pressStartedOnCharacter = false;
    pressMoved = false;
    draggedFromActivity = false;
    tapWillClosePanel = false;
    cursor("default");
  }

  if (
    activityGrabZone &&
    activityGrabZone.activity &&
    activityGrabZone.activity.character === character
  ) {
    activityGrabZone = null;
  }

  character.dead = true;
  character.deathTimer = 0;
  character.highStatsMs = 0;
  character.walking = false;
  character.target = null;
  character.walkFrame = 0;
  character.walkTime = 0;
  character.activity = null;

  updateScoreHud();

  if (character === selectedCharacter) updateNeedsPanel();
}

// --- Social and duplication -------------------------------------------

function updateSocial(dtMs) {
  let selectedChanged = false;

  for (const session of [...socialSessions]) {
    const invalid = session.participants.some(
      (character) =>
        character.dead ||
        character.activity ||
        (character === draggedCharacter && pressMoved),
    );

    if (invalid) {
      endSocialSession(session);
      continue;
    }

    const elapsed = Math.min(
      SOCIAL_TALK_MS,
      gameNow() - session.startedAt,
    );
    const delta = elapsed - session.gainedMs;

    if (delta > 0) {
      const gain = SOCIAL_GAIN * (delta / SOCIAL_TALK_MS);

      for (const character of session.participants) {
        character.needs.social = Math.min(
          100,
          character.needs.social + gain,
        );
        if (character === selectedCharacter) selectedChanged = true;
      }

      session.gainedMs = elapsed;
    }

    if (elapsed >= SOCIAL_TALK_MS) {
      endSocialSession(session);
    }
  }

  startSocialSessions();

  if (selectedChanged) updateNeedsPanel();
}

function canStartSocial(character) {
  return (
    !character.dead &&
    !character.activity &&
    character !== draggedCharacter &&
    !character.socialSession &&
    gameNow() >= character.socialCooldownUntil
  );
}

function startSocialSessions() {
  const living = characters.filter((character) => !character.dead);

  if (living.length === 1) {
    const character = living[0];
    if (canStartSocial(character)) {
      startSocialSession([character]);
    }
    return;
  }

  const available = characters
    .filter((character) => canStartSocial(character))
    .sort((a, b) => a.id - b.id);
  const paired = new Set();

  for (const character of available) {
    if (paired.has(character.id)) continue;

    let best = null;
    let bestDistance = Infinity;

    for (const other of available) {
      if (other === character || paired.has(other.id)) continue;

      const distance = Math.hypot(
        character.x - other.x,
        character.y - other.y,
      );

      if (distance <= SOCIAL_RADIUS && distance < bestDistance) {
        best = other;
        bestDistance = distance;
      }
    }

    if (best) {
      paired.add(character.id);
      paired.add(best.id);
      startSocialSession([character, best]);
    }
  }
}

function startSocialSession(participants) {
  const session = {
    participants,
    startedAt: gameNow(),
    gainedMs: 0,
  };

  socialSessions.push(session);

  for (const character of participants) {
    character.socialSession = session;
    character.walking = false;
    character.target = null;
    character.nextDecisionAt =
      gameNow() + SOCIAL_TALK_MS + SOCIAL_COOLDOWN_MS;
  }
}

function endSocialSession(session) {
  const index = socialSessions.indexOf(session);
  if (index === -1) return;
  socialSessions.splice(index, 1);

  for (const character of session.participants) {
    if (character.socialSession === session) {
      character.socialSession = null;
    }
    character.socialCooldownUntil = gameNow() + SOCIAL_COOLDOWN_MS;
    character.nextDecisionAt = gameNow() + random(600, 1400);
  }

  if (selectedCharacter) updateNeedsPanel();
}

function drawSocialBubbles() {
  if (!socializingImg) return;

  for (const session of socialSessions) {
    const elapsed = gameNow() - session.startedAt;
    const participants = session.participants;
    const speaker =
      participants[
        Math.floor(elapsed / SOCIAL_TURN_MS) % participants.length
      ];
    const turnElapsed = elapsed % SOCIAL_TURN_MS;
    const frame =
      Math.floor(turnElapsed / SOCIAL_BUBBLE.frameMs) %
      SOCIAL_BUBBLE.frames;
    const scale = depthScaleAt(speaker.y);
    const width = SOCIAL_BUBBLE.sw * scale;
    const height = SOCIAL_BUBBLE.sh * scale;

    image(
      socializingImg,
      speaker.x - width / 2,
      speaker.y - SOCIAL_BUBBLE.offsetY * scale,
      width,
      height,
      frame * SOCIAL_BUBBLE.sw,
      0,
      SOCIAL_BUBBLE.sw,
      SOCIAL_BUBBLE.sh,
    );
  }
}

function isOnMainFloor(character) {
  if (character.y < FLOOR.backY || character.y > FLOOR.frontY) {
    return false;
  }

  const bounds = floorBoundsAt(character.y);
  return character.x >= bounds.left && character.x <= bounds.right;
}

function canSpawnDuplicate(character) {
  return (
    !character.dead &&
    !character.activity &&
    character !== draggedCharacter &&
    !character.walking &&
    isOnMainFloor(character)
  );
}

function duplicationQualifies(character) {
  return averageNeeds(character, true) >= DUP_THRESHOLD;
}

function updateDuplication(dtMs) {
  const snapshot = [...characters];

  for (const character of snapshot) {
    if (character.dead) continue;

    // An earned duplicate waits until the character is idle on the main
    // floor. Socializing is idle, so it can spawn during a conversation.
    if (character.highStatsMs >= DUP_TIME_MS) {
      if (
        characters.length < MAX_CHARACTERS &&
        canSpawnDuplicate(character)
      ) {
        character.highStatsMs = 0;
        duplicateCharacter(character);
      }
      continue;
    }

    if (!duplicationQualifies(character)) continue;

    character.highStatsMs = Math.min(
      DUP_TIME_MS,
      character.highStatsMs + dtMs,
    );

    if (
      character.highStatsMs >= DUP_TIME_MS &&
      characters.length < MAX_CHARACTERS &&
      canSpawnDuplicate(character)
    ) {
      character.highStatsMs = 0;
      duplicateCharacter(character);
    }
  }
}

function createCloneNeeds() {
  const needs = {};
  let total = 0;

  for (const need of NEEDS) {
    const value = random(45, 65);
    needs[need.id] = value;
    total += value;
  }

  const adjustment = (55 * NEEDS.length - total) / NEEDS.length;

  for (const need of NEEDS) {
    needs[need.id] = Math.max(
      0,
      Math.min(100, needs[need.id] + adjustment),
    );
  }

  return needs;
}

function duplicateCharacter(parent) {
  const x = parent.x;
  const y = parent.y;

  const clone = createCharacter(x, y, createCloneNeeds());
  clone.nextDecisionAt = gameNow() + random(IDLE_MIN_MS, IDLE_MAX_MS);
  characters.push(clone);
  duplicateCount += 1;
  updateScoreHud();
}

// --- Zone hover and drawing -------------------------------------------

function spriteBoundsFor(character) {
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

function spritePolygonFor(character) {
  const bounds = spriteBoundsFor(character);
  return [
    { x: bounds.left, y: bounds.top },
    { x: bounds.right, y: bounds.top },
    { x: bounds.right, y: bounds.bottom },
    { x: bounds.left, y: bounds.bottom },
  ];
}

function hitCharacterAt(character, sceneX, sceneY) {
  const bounds = spriteBoundsFor(character);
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

function characterAt(sceneX, sceneY) {
  let best = null;
  let bestDistance = Infinity;

  for (const character of characters) {
    if (character.dead || character.activity) continue;
    if (!hitCharacterAt(character, sceneX, sceneY)) continue;

    const bounds = spriteBoundsFor(character);
    const distance = Math.hypot(
      sceneX - (bounds.left + bounds.right) / 2,
      sceneY - (bounds.top + bounds.bottom) / 2,
    );

    if (distance < bestDistance) {
      best = character;
      bestDistance = distance;
    }
  }

  return best;
}

function findHoveredZone(character) {
  const sprite = spritePolygonFor(character);
  const bounds = spriteBoundsFor(character);
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;

  let best = null;
  let bestDistance = Infinity;

  for (const zone of ZONES) {
    if (zone.occupant && zone.id !== "couch") continue;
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

function findActiveZoneAt(sceneX, sceneY) {
  for (const zone of ZONES) {
    if (!zone.activity) continue;
    if (pointInPolygon(sceneX, sceneY, zone.poly)) return zone;
  }
  return null;
}

function updateHoverState() {
  if (dragging) {
    hoveredZone = draggedCharacter
      ? findHoveredZone(draggedCharacter)
      : null;
    hoveredActivityZone = null;
    return;
  }

  hoveredZone = null;
  const pointer = pointerInScene();
  hoveredActivityZone = findActiveZoneAt(pointer.x, pointer.y);
}

function drawZoneHighlight(zone) {
  const pulse = 0.5 + 0.5 * Math.sin(gameNow() / 170);

  push();
  noFill();
  strokeJoin(ROUND);
  strokeCap(ROUND);

  strokeWeight(12 / view.scale);
  stroke(255, 214, 64, 45 + pulse * 55);
  beginShape();
  for (const point of zone.poly) vertex(point.x, point.y);
  endShape(CLOSE);

  strokeWeight(3 / view.scale);
  stroke(255, 244, 190, 210 + pulse * 45);
  beginShape();
  for (const point of zone.poly) vertex(point.x, point.y);
  endShape(CLOSE);

  pop();
}

// --- Input -------------------------------------------------------------

function pointerInScene() {
  return {
    x: (mouseX - view.x) / view.scale,
    y: (mouseY - view.y) / view.scale,
  };
}

function mousePressed() {
  if (
    gamePaused ||
    loadState !== "ready" ||
    dragging ||
    activityGrabZone
  ) {
    return true;
  }

  const pointer = pointerInScene();
  const character = characterAt(pointer.x, pointer.y);

  if (character) {
    tapWillClosePanel =
      needsPanelOpen && selectedCharacter === character;

    selectedCharacter = character;
    if (needsPanelOpen) updateNeedsPanel();

    if (character.walking) stopWalking(character);

    dragging = true;
    draggedCharacter = character;
    draggedFromActivity = false;
    grabOffset.x = pointer.x - character.x;
    grabOffset.y = pointer.y - character.y;
    pressStartedOnCharacter = true;
    pressMoved = false;
    pressScreenX = mouseX;
    pressScreenY = mouseY;
    hoveredZone = findHoveredZone(character);
    cursor("grabbing");
    return false;
  }

  const activeZone = findActiveZoneAt(pointer.x, pointer.y);

  if (activeZone && activeZone.activity) {
    const activeCharacter = activeZone.activity.character;

    tapWillClosePanel =
      needsPanelOpen && selectedCharacter === activeCharacter;

    selectedCharacter = activeCharacter;
    if (needsPanelOpen) updateNeedsPanel();

    activityGrabZone = activeZone;
    activityGrabScreen = { x: mouseX, y: mouseY };
    pressStartedOnCharacter = false;
    pressMoved = false;
    cursor("grab");
    return false;
  }

  if (needsPanelOpen) setNeedsPanel(false);
  return true;
}

function mouseDragged() {
  if (gamePaused) return true;

  if (activityGrabZone) {
    const moved = Math.hypot(
      mouseX - activityGrabScreen.x,
      mouseY - activityGrabScreen.y,
    );

    if (moved <= TAP_MOVE_THRESHOLD) return false;

    const zone = activityGrabZone;
    const activity = zone.activity;
    if (!activity) {
      activityGrabZone = null;
      return true;
    }

    const character = activity.character;
    cancelActivity(zone);

    const pointer = pointerInScene();
    const scale = depthScaleAt(pointer.y);
    const halfWidth = (SPRITE_W * scale) / 2;

    character.x = constrain(
      pointer.x,
      halfWidth,
      SCENE_W - halfWidth,
    );
    character.y = constrain(
      pointer.y,
      IDLE_H * scale,
      SCENE_H,
    );
    character.walking = false;
    character.target = null;
    character.walkFrame = 0;
    character.walkTime = 0;

    dragging = true;
    draggedCharacter = character;
    draggedFromActivity = true;
    grabOffset = { x: 0, y: 0 };
    pressStartedOnCharacter = true;
    pressMoved = true;

    selectedCharacter = character;
    if (needsPanelOpen) updateNeedsPanel();

    activityGrabZone = null;
    hoveredActivityZone = null;
    hoveredZone = findHoveredZone(character);
    cursor("grabbing");
    return false;
  }

  if (!dragging || !draggedCharacter) return true;

  const character = draggedCharacter;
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

  if (
    !pressMoved &&
    Math.hypot(mouseX - pressScreenX, mouseY - pressScreenY) >
      TAP_MOVE_THRESHOLD
  ) {
    pressMoved = true;
  }

  hoveredZone = findHoveredZone(character);

  return false;
}

function mouseReleased() {
  if (gamePaused) return true;

  if (activityGrabZone) {
    const zone = activityGrabZone;
    activityGrabZone = null;

    if (zone.activity) {
      const character = zone.activity.character;

      if (tapWillClosePanel) {
        setNeedsPanel(false);
      } else {
        selectedCharacter = character;
        updateNeedsPanel();
        setNeedsPanel(true);
      }
    }

    tapWillClosePanel = false;
    updateCursor();
    return false;
  }

  if (!dragging || !draggedCharacter) return true;

  const character = draggedCharacter;
  const zone = findHoveredZone(character);
  const wasTap = pressStartedOnCharacter && !pressMoved;
  const canStart = zone && (!draggedFromActivity || pressMoved);

  dragging = false;
  draggedCharacter = null;
  hoveredZone = null;
  pressStartedOnCharacter = false;
  pressMoved = false;
  draggedFromActivity = false;
  updateCursor();

  if (wasTap) {
    character.nextDecisionAt = gameNow() + random(600, 1400);

    if (tapWillClosePanel) {
      setNeedsPanel(false);
    } else {
      selectedCharacter = character;
      updateNeedsPanel();
      setNeedsPanel(true);
    }

    tapWillClosePanel = false;
    return false;
  }

  if (canStart) {
    startActivity(character, zone);
    tapWillClosePanel = false;
    return false;
  }

  character.nextDecisionAt = gameNow() + random(600, 1400);
  tapWillClosePanel = false;
  return false;
}

function stopDragging() {
  if (activityGrabZone) {
    activityGrabZone = null;
    pressStartedOnCharacter = false;
    pressMoved = false;
    tapWillClosePanel = false;
    cursor("default");
    return;
  }

  if (!dragging) return;

  dragging = false;
  draggedCharacter = null;
  hoveredZone = null;
  pressStartedOnCharacter = false;
  pressMoved = false;
  draggedFromActivity = false;
  tapWillClosePanel = false;

  cursor("default");
}

function mouseMoved() {
  updateCursor();
}

function updateCursor() {
  if (dragging) {
    cursor("grabbing");
    return;
  }

  if (activityGrabZone) {
    cursor("grab");
    return;
  }

  if (loadState !== "ready") {
    cursor("default");
    return;
  }

  const pointer = pointerInScene();

  if (characterAt(pointer.x, pointer.y)) {
    cursor("grab");
    return;
  }

  if (findActiveZoneAt(pointer.x, pointer.y)) {
    cursor("grab");
    return;
  }

  cursor("default");
}

// --- View --------------------------------------------------------------

function computeView() {
  view.scale = Math.min(width / SCENE_W, height / SCENE_H);
  view.x = (width - SCENE_W * view.scale) / 2;
  view.y = (height - SCENE_H * view.scale) / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  computeView();
}

// --- Fullscreen and UI -------------------------------------------------

function currentFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function fullscreenSupported() {
  return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

function updateFullscreenButton() {
  const isFullscreen = !!currentFullscreenElement();
  fullscreenButtonEl.classList.toggle("is-fullscreen", isFullscreen);

  const label = isFullscreen ? "Exit fullscreen" : "Enter fullscreen";
  fullscreenButtonEl.setAttribute("aria-label", label);
  fullscreenButtonEl.title = label;
}

async function toggleFullscreen() {
  try {
    if (currentFullscreenElement()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } else {
      const root = document.documentElement;
      if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      }
    }
  } catch (error) {
    console.warn("Fullscreen request was rejected.", error);
  }

  updateFullscreenButton();
}

// --- Loading / error ---------------------------------------------------

function drawLoadingScreen() {
  push();
  fill(255);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(16);
  text("Loading...", width / 2, height / 2);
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
