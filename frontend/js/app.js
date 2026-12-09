import { startSnow } from "./snow.js";
import { Controls } from "./controls.js";
import { CatchSantaGift } from "./game.js";
import { api } from "./api.js";
import { BrowserMotionCamera } from "./browser-camera.js";
import { ChristmasWildlife } from "./wildlife.js";
import { SantaPopup } from "./santa-popup.js";

const screen = document.querySelector("#screen");
const cameraWarning = document.querySelector("#camera-warning");
const cameraControl = document.querySelector("#camera-control");
const cameraMonitor = document.querySelector("#camera-monitor");
const cameraPreview = document.querySelector("#camera-preview");
const cameraPreviewFrame = document.querySelector("#camera-preview-frame");
const cameraDetectionOverlay = document.querySelector("#camera-detection-overlay");
const cameraDirection = document.querySelector("#camera-direction");
const cameraPositionMarker = document.querySelector("#camera-position-marker");
const cameraPreviewMarker = document.querySelector("#camera-preview-marker");
const cameraPositionReadout = document.querySelector("#camera-position-readout");
const backgroundLayers = [...document.querySelectorAll(".scene-background")];
const stopSnow = startSnow(document.querySelector("#snow-canvas"));
const wildlife = new ChristmasWildlife(document.querySelector("#wildlife-canvas"));
const santaPopup = new SantaPopup(
  document.querySelector("#santa-popup"),
  () => dismissSantaGreeting(),
  () => startFromStandby(),
);
const CONFIRMATION_SECONDS = 3;
const CONFIRMATION_DURATION_MS = CONFIRMATION_SECONDS * 1000;
const RESULT_DISPLAY_MS = 10000;
const BACKGROUND_ROTATION_MS = 30000;
const SANTA_POPUP_DURATION_MS = 6500;
const SANTA_POPUP_COOLDOWN_MS = 10000;
const BACKGROUND_IMAGES = [
  "/assets/backgrounds/sleigh-village.jpg",
  "/assets/backgrounds/winter-tree.jpg",
  "/assets/backgrounds/tree-in-snow.jpg",
  "/assets/backgrounds/warm-village.jpg",
  "/assets/backgrounds/santa-and-children.jpg",
  "/assets/backgrounds/classic-santa.jpg",
  "/assets/backgrounds/christmas-village.jpg",
  "/assets/backgrounds/snowy-neighborhood.jpg",
  "/assets/backgrounds/winter-village-portrait.jpg",
  "/assets/backgrounds/cartoon-santa.jpg",
];

let backendState = "STANDBY";
let appMode = "mock";
let cameraStatus = "mock";
let cameraPreviewTimer = null;
let menuIndex = 0;
let game = null;
let gameHudTimer = null;
let gameSession = null;
let playerName = "PLAYER";
let result = null;
let selectedActionKey = null;
let selectedActionLabel = "";
let selectedAction = null;
let handRaised = false;
let gameStartPending = false;
let confirmationStartedAt = null;
let confirmationTimer = null;
let resultReturnTimer = null;
let resultStartedAt = null;
let browserCamera = null;
let backgroundRotationTimer = null;
let backgroundIndex = -1;
let activeBackgroundLayer = 0;
let santaDismissTimer = null;
let santaNextAllowedAt = 0;

// Render the offline standby screen immediately while the backend state loads.
renderStandby();

function activity() {
  api("/api/state/activity", { method: "POST" }).catch(() => {});
}

function render() {
  if (backendState !== "STANDBY") dismissSantaGreeting(true);
  if (backendState !== "PLAYING") stopGame();
  if (backendState !== "RESULT") stopResultReturnTimer();
  wildlife.setActive(backendState === "STANDBY");
  if (backendState !== "STANDBY") stopBackgroundRotation();
  if (backendState === "STANDBY") renderStandby();
  else if (backendState === "MENU") renderMenu();
  else if (backendState === "PLAYING") renderGame();
  else if (backendState === "RESULT") renderResult();
  else if (backendState === "LEADERBOARD") renderLeaderboard();
}

function rotateBackground() {
  const nextIndex = (backgroundIndex + 1) % BACKGROUND_IMAGES.length;
  const nextLayerIndex = 1 - activeBackgroundLayer;
  const nextLayer = backgroundLayers[nextLayerIndex];
  nextLayer.style.backgroundImage = `url("${BACKGROUND_IMAGES[nextIndex]}")`;
  nextLayer.classList.add("is-visible");
  backgroundLayers[activeBackgroundLayer].classList.remove("is-visible");
  activeBackgroundLayer = nextLayerIndex;
  backgroundIndex = nextIndex;
}

function startBackgroundRotation() {
  if (backgroundRotationTimer !== null) return;
  rotateBackground();
  backgroundRotationTimer = setInterval(rotateBackground, BACKGROUND_ROTATION_MS);
}

function stopGame() {
  game?.stop();
  if (gameHudTimer !== null) clearInterval(gameHudTimer);
  gameHudTimer = null;
}

function stopBackgroundRotation() {
  if (backgroundRotationTimer !== null) clearInterval(backgroundRotationTimer);
  backgroundRotationTimer = null;
}

function showSantaGreeting() {
  const now = performance.now();
  if (
    backendState !== "STANDBY"
    || santaPopup.isVisible
    || now < santaNextAllowedAt
  ) return;

  santaNextAllowedAt = now + SANTA_POPUP_COOLDOWN_MS;
  santaPopup.show();
  if (santaDismissTimer !== null) clearTimeout(santaDismissTimer);
  santaDismissTimer = setTimeout(() => {
    santaDismissTimer = null;
    santaPopup.hide();
  }, SANTA_POPUP_DURATION_MS);
}

function dismissSantaGreeting(immediate = false) {
  if (santaDismissTimer !== null) clearTimeout(santaDismissTimer);
  santaDismissTimer = null;
  santaPopup.hide(immediate);
}

function startFromStandby() {
  dismissSantaGreeting(true);
  transition("MENU");
}

function brandMarkup(section) {
  return `
    <header class="brand-mark">
      <span class="brand-flourish" aria-hidden="true">❄ ✦ ❄</span>
      <span class="brand-name">CHRISTMAS STATION</span>
      <span class="brand-section">${section}</span>
    </header>`;
}

function selectionMarkup() {
  return `
    <div class="selection-confirmation" aria-live="polite">
      <strong class="selection-choice">MOVE TO PRESELECT</strong>
      <div class="selection-progress"><span class="selection-progress-fill"></span></div>
      <p class="selection-instruction"></p>
    </div>`;
}

function renderStandby() {
  startBackgroundRotation();
  wildlife.setActive(true);
  const hint = appMode === "mock"
    ? "Tap or use the keyboard to explore the Christmas world"
    : "Move left or right to guide the winter friends. Raise a hand to start the game.";
  screen.innerHTML = `
    <div class="panel standby-panel">
      ${brandMarkup("WINTER WELCOME")}
      <div class="snow-village" aria-hidden="true">🏠 🎄</div>
      <h1 class="title">MERRY<br>CHRISTMAS</h1>
      <p class="subtitle">A little holiday magic is waiting.</p>
      <div class="welcome-ribbon">WELCOME TO THE CHRISTMAS GAME</div>
      <p class="hint">${hint}</p>
    </div>`;
}
function renderMenu() {
  const items = [
    { name: "CATCH SANTA'S GIFT", icon: menuGiftIcon(), detail: "Catch gifts in Santa's basket" },
    { name: "TOP 10 PLAYERS", icon: menuTrophyIcon(), detail: "See the Christmas champions" },
    { name: "BACK TO HOME", icon: menuHomeIcon(), detail: "Return to the snowy welcome" },
  ];
  screen.innerHTML = `
    <div class="panel menu-panel">
      ${brandMarkup("MAIN MENU")}
      <h1 class="section-title">SELECT YOUR GAME</h1>
      <div class="menu-list">
        ${items.map((item, i) => `
          <button class="menu-item ${i === menuIndex ? "selected" : ""}" data-index="${i}" aria-pressed="${i === menuIndex}">
            <span class="menu-icon" aria-hidden="true">${item.icon}</span>
            <span class="menu-copy"><strong>${item.name}</strong><small>${item.detail}</small></span>
            <span class="menu-choice">${["LEFT", "CENTER", "RIGHT"][i]}</span>
          </button>`).join("")}
      </div>
      ${selectionMarkup()}
    </div>`;
  screen.querySelectorAll(".menu-item").forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.index);
        if (appMode === "mock") {
          chooseMenu(index);
        } else if (index !== menuIndex) {
          menuIndex = index;
          renderMenu();
        }
      });
  });
  setSelectedAction(
    `menu-${menuIndex}`,
    items[menuIndex].name,
    () => chooseMenu(menuIndex),
  );
}
function chooseMenu(index) {
  activity();
  menuIndex = index;
  if (index === 0) startGame();
  else if (index === 1) showLeaderboard();
  else transition("STANDBY");
}
async function transition(to) {
  try {
    const response = await api("/api/state/transition", { method: "POST", body: JSON.stringify({ to }) });
    const nextState = response.state.state;
    if (backendState !== nextState) {
      backendState = nextState;
      render();
    }
  } catch (error) {
    console.warn(error);
  }
}
async function startGame() {
  if (gameStartPending) return;
  gameStartPending = true;
  activity();
  try {
    const response = await api("/api/game/start", { method: "POST", body: "{}" });
    gameSession = response.session_key;
    if (backendState !== "PLAYING") {
      backendState = "PLAYING";
      render();
    }
  } catch (error) {
    console.warn(error);
  } finally {
    gameStartPending = false;
  }
}
function renderGame() {
  screen.innerHTML = `
    <div class="game-shell">
      <div class="game-hud">
        <div>Score<strong id="game-score">0</strong></div>
        <div>Time<strong id="game-time">30</strong></div>
        <div>Missed<strong id="game-missed">0</strong></div>
      </div>
      <canvas id="game-canvas" aria-label="Catch Santa's Gift game"></canvas>
    </div>`;
  stopGame();
  const canvas = document.querySelector("#game-canvas");
  const activeGame = new CatchSantaGift(canvas, finishGame, syncGameScore);
  game = activeGame;
  activeGame.start();
  const hudTimer = setInterval(() => {
    if (!activeGame.running || game !== activeGame) {
      clearInterval(hudTimer);
      if (gameHudTimer === hudTimer) gameHudTimer = null;
      return;
    }
    const timeDisplay = document.querySelector("#game-time");
    const missedDisplay = document.querySelector("#game-missed");
    if (!timeDisplay || !missedDisplay) {
      clearInterval(hudTimer);
      if (gameHudTimer === hudTimer) gameHudTimer = null;
      return;
    }
    timeDisplay.textContent = Math.ceil(activeGame.remaining);
    missedDisplay.textContent = activeGame.missed;
  }, 100);
  gameHudTimer = hudTimer;
}
function syncGameScore(score) {
  const scoreDisplay = document.querySelector("#game-score");
  if (scoreDisplay) scoreDisplay.textContent = score;
}
function stopGameHudTimer() {
  if (gameHudTimer !== null) clearInterval(gameHudTimer);
  gameHudTimer = null;
}
function stopResultReturnTimer() {
  if (resultReturnTimer !== null) clearInterval(resultReturnTimer);
  resultReturnTimer = null;
  resultStartedAt = null;
}
function startResultReturnTimer() {
  if (resultReturnTimer !== null) return;
  resultStartedAt = performance.now();
  resultReturnTimer = setInterval(() => {
    const elapsed = performance.now() - resultStartedAt;
    const remaining = Math.max(0, Math.ceil((RESULT_DISPLAY_MS - elapsed) / 1000));
    const countdown = screen.querySelector("#result-countdown");
    const progress = screen.querySelector("#result-progress");
    if (countdown) countdown.textContent = `NEXT PLAYER IN ${remaining}s`;
    if (progress) progress.style.width = `${Math.min(100, (elapsed / RESULT_DISPLAY_MS) * 100)}%`;
    if (elapsed >= RESULT_DISPLAY_MS) {
      stopResultReturnTimer();
      if (backendState === "RESULT") transition("STANDBY");
    }
  }, 100);
}
async function finishGame(data) {
  if (!gameSession) return;
  stopGameHudTimer();
  syncGameScore(data.score);
  try {
    const response = await api("/api/game/finish", {
      method: "POST",
      body: JSON.stringify({ session_key: gameSession, player_name: playerName, score: data.score, missed_gifts: data.missed_gifts })
    });
    gameSession = null;
    result = response.result;
  } catch (error) {
    result = { player_name: playerName, score: data.score, rank: "N/A", created_at: new Date().toISOString() };
  }
  backendState = "RESULT";
  render();
}
function renderResult() {
  clearSelectedAction();
  if (!result) result = { player_name: playerName, score: 0, rank: "N/A" };
  screen.innerHTML = `
    <div class="panel result-panel">
      ${brandMarkup("DIGITAL SOUVENIR")}
      <div class="souvenir">
        <span class="souvenir-flourish" aria-hidden="true">🎄 ✦ 🎄</span>
        <h2>MERRY CHRISTMAS!</h2>
        <p class="souvenir-player">${escapeHtml(result.player_name)}</p>
        <div class="score">${result.score}<small>POINTS</small></div>
        <p>GAME: CATCH SANTA'S GIFT</p>
        <strong>RANK #${escapeHtml(result.rank)}</strong>
        <span class="souvenir-flourish" aria-hidden="true">🎁 ❄ 🎁</span>
      </div>
      <section class="result-leaderboard" aria-label="Top five players">
        <h3>TOP 5 PLAYERS</h3>
        <table class="leaderboard result-top-players">
          <thead><tr><th>#</th><th>PLAYER</th><th>SCORE</th></tr></thead>
          <tbody id="result-top-players"><tr><td colspan="3">Loading scores...</td></tr></tbody>
        </table>
      </section>
      <div class="result-next-player">
        <strong id="result-countdown">NEXT PLAYER IN 10s</strong>
        <div class="result-progress"><span id="result-progress"></span></div>
      </div>
    </div>`;
  const topPlayers = screen.querySelector("#result-top-players");
  api("/api/leaderboard").then(({ scores }) => {
    if (backendState !== "RESULT" || !screen.contains(topPlayers)) return;
    topPlayers.innerHTML = scores.length
      ? scores.slice(0, 5).map((row, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(row.player_name)}</td><td>${row.score}</td></tr>`
      ).join("")
      : `<tr><td colspan="3">No scores yet</td></tr>`;
  }).catch((error) => {
    if (backendState === "RESULT" && screen.contains(topPlayers)) {
      topPlayers.innerHTML = `<tr><td colspan="3">Scores unavailable</td></tr>`;
    }
    console.warn("Could not load result leaderboard", error);
  });
  startResultReturnTimer();
}
async function showLeaderboard() {
  activity();
  try {
    await transition("LEADERBOARD");
  } catch {}
}
async function renderLeaderboard() {
  let scores = [];
  try { scores = (await api("/api/leaderboard")).scores; } catch {}
  screen.innerHTML = `
    <div class="panel leaderboard-panel">
      ${brandMarkup("CHRISTMAS MEMORY MAKERS")}
      <h1 class="section-title">TOP 10 PLAYERS</h1>
      <table class="leaderboard">
        <thead><tr><th>#</th><th>PLAYER</th><th>SCORE</th></tr></thead>
        <tbody>${scores.length ? scores.map((row, i) =>
          `<tr><td>${i + 1}</td><td>${escapeHtml(row.player_name)}</td><td>${row.score}</td></tr>`
        ).join("") : `<tr><td colspan="3">No scores yet</td></tr>`}</tbody>
      </table>
      <button class="back-button" id="leaderboard-back">BACK</button>
      ${selectionMarkup()}
    </div>`;
  document.querySelector("#leaderboard-back").addEventListener("click", () => {
    if (appMode === "mock") transition("MENU");
    else setSelectedAction("leaderboard-back", "BACK TO MENU", () => transition("MENU"));
  });
  setSelectedAction("leaderboard-back", "BACK TO MENU", () => transition("MENU"));
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function menuGiftIcon() {
  return `<svg viewBox="0 0 32 32" role="img" aria-label="Gift">
    <rect x="5" y="12" width="22" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>
    <path d="M3 12h26v5H3zm13-1v16" fill="none" stroke="currentColor" stroke-width="2"/>
    <path d="M16 12C7 12 7 5 11 5c4 0 5 7 5 7zm0 0c9 0 9-7 5-7-4 0-5 7-5 7z" fill="none" stroke="currentColor" stroke-width="2"/>
  </svg>`;
}

function menuTrophyIcon() {
  return `<svg viewBox="0 0 32 32" role="img" aria-label="Trophy">
    <path d="M9 4h14v7c0 6-3 10-7 10S9 17 9 11V4zm0 3H4v3c0 5 3 8 7 8m10-11h5v3c0 5-3 8-7 8M16 21v5m-6 3h12m-9-3h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

function menuHomeIcon() {
  return `<svg viewBox="0 0 32 32" role="img" aria-label="Home">
    <path d="M3 16L16 4l13 12M7 13v14h18V13M12 27v-8h8v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

function setCameraStatus(status) {
  cameraStatus = status;
  if (status !== "ready") handleHandRaised(false);
  if (appMode === "browser") {
    const messages = {
      permission_required: "Click Enable PC camera to start the local camera test.",
      requesting: "Waiting for camera permission...",
      ready: "Camera and detection models active. Video is processed locally and never sent to the server.",
      permission_denied: "Camera permission denied. Allow camera access in your browser settings, then retry.",
      unavailable: "Camera or local detection model unavailable. Check permissions, then retry.",
      stopped: "Camera stopped. Click Enable PC camera to restart the test.",
    };
    const directionMessages = {
      permission_required: "WAITING",
      requesting: "ALLOW ACCESS",
      ready: "NO FACE",
      permission_denied: "DENIED",
      unavailable: "NO CAMERA",
      stopped: "STOPPED",
    };
    cameraWarning.hidden = ["permission_required", "requesting", "ready", "stopped"].includes(status);
    cameraWarning.textContent = messages[status] || "Browser camera test is starting.";
    cameraControl.hidden = false;
    cameraControl.disabled = status === "requesting";
    cameraControl.textContent = status === "ready" ? "Stop Mac Camera" : "Enable PC camera";
    cameraMonitor.hidden = status !== "ready";
    cameraDirection.textContent = directionMessages[status] || "CAMERA";
    if (status !== "ready") {
      cameraPositionMarker.hidden = true;
      cameraPreviewMarker.hidden = true;
      cameraPositionReadout.textContent = "Move into the camera view to detect your face.";
    }
    return;
  }
  if (appMode === "camera") {
    cameraMonitor.hidden = status !== "ready";
    cameraControl.hidden = true;
    cameraWarning.hidden = status === "ready";
    cameraWarning.textContent = "USB webcam unavailable. Connect it, then restart Christmas Station.";
    cameraDirection.textContent = status === "ready" ? "LIVE CAMERA" : "NO CAMERA";
    if (status === "ready") {
      cameraPreview.hidden = true;
      cameraPreviewFrame.hidden = false;
      if (cameraPreviewTimer === null) {
        const refreshPreview = () => {
          cameraPreviewFrame.src = `/api/camera/preview.jpg?t=${Date.now()}`;
        };
        refreshPreview();
        cameraPreviewTimer = setInterval(refreshPreview, 200);
      }
      cameraPositionReadout.textContent = "Live USB webcam preview.";
    } else {
      if (cameraPreviewTimer !== null) {
        clearInterval(cameraPreviewTimer);
        cameraPreviewTimer = null;
      }
      cameraPreviewFrame.hidden = true;
      cameraPreviewFrame.removeAttribute("src");
      cameraPositionReadout.textContent = "USB webcam unavailable.";
    }
    return;
  }
  cameraMonitor.hidden = true;
  cameraControl.hidden = true;
  cameraWarning.hidden = appMode !== "camera" || status === "ready";
  cameraWarning.textContent = status === "ready"
    ? ""
    : "USB webcam unavailable. Connect it, then restart Christmas Station.";
}

function stopConfirmationTimer() {
  if (confirmationTimer !== null) clearInterval(confirmationTimer);
  confirmationTimer = null;
}

function updateSelectionConfirmation() {
  const confirmation = screen.querySelector(".selection-confirmation");
  if (!confirmation) return;

  const choice = confirmation.querySelector(".selection-choice");
  const fill = confirmation.querySelector(".selection-progress-fill");
  const instruction = confirmation.querySelector(".selection-instruction");
  const cameraMode = appMode === "camera" || appMode === "browser";
  const elapsed = confirmationStartedAt === null
    ? 0
    : performance.now() - confirmationStartedAt;
  const progress = Math.min(1, elapsed / CONFIRMATION_DURATION_MS);
  choice.textContent = selectedActionLabel || "MOVE TO PRESELECT";
  fill.style.width = `${progress * 100}%`;

  if (!cameraMode) {
    instruction.textContent = "Use the keyboard or tap a choice to select.";
  } else if (confirmationStartedAt !== null) {
    const remaining = Math.max(0, Math.ceil((CONFIRMATION_DURATION_MS - elapsed) / 1000));
    instruction.textContent = `Keep your hand raised: ${remaining}s`;
  } else if (handRaised) {
    instruction.textContent = "Lower your hand, then raise it again to confirm.";
  } else {
    instruction.textContent = `Move or tap to preselect. Raise one hand above your head for ${CONFIRMATION_SECONDS} seconds to confirm.`;
  }

  if (progress >= 1 && selectedAction) {
    const action = selectedAction;
    selectedAction = null;
    selectedActionKey = null;
    selectedActionLabel = "";
    confirmationStartedAt = null;
    stopConfirmationTimer();
    updateSelectionConfirmation();
    action();
  }
}

function setSelectedAction(key, label, action) {
  if (key !== selectedActionKey) {
    selectedActionKey = key;
    selectedActionLabel = label;
    selectedAction = action;
    confirmationStartedAt = null;
    stopConfirmationTimer();
  } else {
    selectedActionLabel = label;
    selectedAction = action;
  }
  updateSelectionConfirmation();
}

function clearSelectedAction() {
  selectedActionKey = null;
  selectedActionLabel = "";
  selectedAction = null;
  confirmationStartedAt = null;
  stopConfirmationTimer();
  updateSelectionConfirmation();
}

function handleHandRaised(raised) {
  if (typeof raised !== "boolean" || raised === handRaised) return;
  handRaised = raised;
  if (raised && backendState === "STANDBY" && appMode !== "mock") {
    startGame();
    return;
  }
  if (raised && selectedAction && appMode !== "mock") {
    confirmationStartedAt = performance.now();
    if (confirmationTimer === null) {
      confirmationTimer = setInterval(updateSelectionConfirmation, 100);
    }
  } else if (!raised) {
    confirmationStartedAt = null;
    stopConfirmationTimer();
  }
  if (appMode === "browser") {
    cameraDirection.textContent = raised ? "HAND RAISED" : "WAITING";
  }
  updateSelectionConfirmation();
}

function updateCameraPosition(x) {
  const direction = x < 1 / 3 ? "LEFT" : x > 2 / 3 ? "RIGHT" : "CENTER";
  const percent = Math.round(x * 100);
  cameraDirection.textContent = direction;
  cameraPositionReadout.textContent = `${direction} - ${percent}%`;
  cameraPositionMarker.style.left = `${percent}%`;
  cameraPreviewMarker.style.left = `${percent}%`;
  cameraPositionMarker.hidden = false;
  cameraPreviewMarker.hidden = false;
}

function updateCameraDetection({ face, hands, handRaised }) {
  const context = cameraDetectionOverlay.getContext("2d");
  context.clearRect(0, 0, cameraDetectionOverlay.width, cameraDetectionOverlay.height);

  if (face) {
  context.strokeStyle = "#35ed9b";
  context.lineWidth = 2;
  context.strokeRect(face.x, face.y, face.width, face.height);
  }
  for (const hand of hands) {
  context.strokeStyle = handRaised ? "#ffd66b" : "#65d6ff";
  context.lineWidth = 2;
  context.strokeRect(hand.x, hand.y, hand.width, hand.height);
  }

  if (!face) {
  cameraDirection.textContent = "NO FACE";
  cameraPositionMarker.hidden = true;
  cameraPreviewMarker.hidden = true;
  cameraPositionReadout.textContent = "No face detected. Move into the camera view.";
  return;
  }

  const x = (face.x + face.width / 2) / cameraDetectionOverlay.width;
  updateCameraPosition(x);
  if (handRaised) cameraDirection.textContent = "HAND RAISED";
  cameraPositionReadout.textContent = handRaised
  ? "Face and raised hand detected."
  : "Face tracked. Raise one hand above your head to confirm.";
}

function reportBrowserCameraStatus(status) {
  setCameraStatus(status);
  api("/api/camera/status", {
    method: "POST",
    body: JSON.stringify({ status }),
  }).catch((error) => console.warn("Could not update camera status", error));
}

function reportBrowserCameraEvent(event) {
  if (Number.isFinite(event.x)) updateCameraPosition(event.x);
  api("/api/camera/event", {
    method: "POST",
    body: JSON.stringify(event),
  }).catch((error) => console.warn("Could not send camera event", error));
}

cameraControl.addEventListener("click", async () => {
  if (appMode !== "browser") return;
  if (browserCamera && cameraStatus === "ready") {
    browserCamera.stop();
    browserCamera = null;
    return;
  }

  browserCamera = new BrowserMotionCamera(
    cameraPreview,
    reportBrowserCameraStatus,
    reportBrowserCameraEvent,
    updateCameraDetection,
  );
  setCameraStatus("requesting");
  try {
    await browserCamera.start();
  } catch (error) {
    browserCamera = null;
    const status = ["NotAllowedError", "PermissionDeniedError"].includes(error.name)
      ? "permission_denied"
      : "unavailable";
    reportBrowserCameraStatus(status);
    console.warn("Browser camera could not start", error);
  }
});

window.addEventListener("pagehide", () => {
  if (santaDismissTimer !== null) clearTimeout(santaDismissTimer);
  santaDismissTimer = null;
  stopResultReturnTimer();
  browserCamera?.stop(false);
  santaPopup.destroy();
  controls.destroy();
});

function handleBodyPosition(data) {
  const x = Math.min(1, Math.max(0, Number(data.x)));
  if (!Number.isFinite(x)) return;
  if (backendState === "STANDBY") {
    wildlife.updatePersonPosition(x);
    return;
  }
  if (backendState === "PLAYING" && game) {
    game.setPosition(x);
    return;
  }
  if (backendState === "MENU") {
    const selected = Math.min(2, Math.floor(x * 3));
    if (selected !== menuIndex) {
      menuIndex = selected;
      renderMenu();
    }
  } else if (backendState === "LEADERBOARD" && x < 0.28) {
    setSelectedAction("leaderboard-back", "BACK TO MENU", () => transition("MENU"));
  } else if (backendState === "LEADERBOARD") {
    clearSelectedAction();
  }
}

const controls = new Controls((button) => {
  activity();
  if (backendState === "STANDBY") {
    if (button === "A") startFromStandby();
    else if (santaPopup.isVisible) dismissSantaGreeting();
  } else if (backendState === "MENU") {
    if (button === "B") { menuIndex = (menuIndex + 2) % 3; render(); }
    if (button === "C") { menuIndex = (menuIndex + 1) % 3; render(); }
    if (button === "A") chooseMenu(menuIndex);
    if (button === "D") transition("STANDBY");
  } else if (backendState === "PLAYING" && game) {
    if (button === "A") game.resume();
    if (button === "B" && !game.paused) game.setMove(-1);
    if (button === "C" && !game.paused) game.setMove(1);
    if (button === "D") game.pause();
  } else if (backendState === "LEADERBOARD") {
    if (button === "D") transition("MENU");
  }
});
window.addEventListener("keyup", (event) => {
  if (backendState === "PLAYING" && game && ["ArrowLeft", "ArrowRight", "b", "c"].includes(event.key)) game.stopMove();
});

api("/api/health").then((data) => {
  appMode = data.mode;
  backendState = data.state.state;
  setCameraStatus(data.camera);
  render();
}).catch(renderStandby);

const events = new EventSource("/api/events");
events.addEventListener("state_changed", (event) => {
  const data = JSON.parse(event.data);
  if (data.to === backendState) return;
  backendState = data.to;
  clearSelectedAction();
  render();
});
events.addEventListener("motion_detected", () => {
  showSantaGreeting();
});
events.addEventListener("body_position", (event) => handleBodyPosition(JSON.parse(event.data)));
events.addEventListener("hand_raised", (event) => {
  handleHandRaised(JSON.parse(event.data).raised);
});
events.addEventListener("camera_status", (event) => setCameraStatus(JSON.parse(event.data).status));
