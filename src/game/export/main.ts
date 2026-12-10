import "./style.css";
import {
  checkCollision,
  createInitialState,
  stepGame,
} from "@/game/engine/gameEngine";
import type { GameState } from "@/game/types/whiskerRunner";
import {
  CAT_RENDER_HEIGHT,
  CAT_RENDER_WIDTH,
  CAT_X,
  CAT_WIDTH,
} from "@/game/types/whiskerRunner";
import { getBestScore, setBestScoreIfHigher } from "@/game/services/highScoreStorage";

function getElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing game element: ${selector}`);
  return element;
}

const canvas = getElement<HTMLCanvasElement>("#game-canvas");
const context = canvas.getContext("2d");
const overlay = getElement<HTMLElement>("#game-overlay");
const overlayKicker = getElement<HTMLElement>("#overlay-kicker");
const overlayTitle = getElement<HTMLElement>("#overlay-title");
const overlayCopy = getElement<HTMLElement>("#overlay-copy");
const playButton = getElement<HTMLButtonElement>("#play-button");
const jumpButton = getElement<HTMLButtonElement>("#jump-button");
const scoreElement = getElement<HTMLElement>("#current-score");
const bestElement = getElement<HTMLElement>("#best-score");

if (!context) throw new Error("Whisker Runner could not initialize its canvas.");

const TRACK_WIDTH = canvas.width;
const TRACK_HEIGHT = canvas.height;
const GROUND_LINE = 332;
const CAT_DRAW_WIDTH = CAT_RENDER_WIDTH;
const CAT_DRAW_HEIGHT = CAT_RENDER_HEIGHT;
const OBSTACLE_COLORS = ["#d58b54", "#65a68a", "#e7b44d"];

let state: GameState = createInitialState(getBestScore());
let lastFrameTime = 0;
let jumpRequested = false;
let rafId = 0;
let groundOffset = 0;

bestElement.textContent = formatScore(state.bestScore);
drawScene();

function formatScore(score: number): string {
  return Math.floor(score).toString().padStart(5, "0");
}

function startRun(): void {
  state = { ...createInitialState(getBestScore()), status: "running" };
  jumpRequested = false;
  lastFrameTime = 0;
  scoreElement.textContent = formatScore(0);
  overlay.hidden = true;
  jumpButton.disabled = false;
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(frame);
}

function requestJump(): void {
  if (state.status === "idle") {
    startRun();
    jumpRequested = true;
    return;
  }
  if (state.status === "running") jumpRequested = true;
}

function frame(timestamp: number): void {
  if (state.status !== "running") return;
  const deltaMs = lastFrameTime === 0 ? 0 : timestamp - lastFrameTime;
  lastFrameTime = timestamp;

  state = stepGame(state, deltaMs, {
    jumpPressed: jumpRequested,
    isDucking: false,
  });
  jumpRequested = false;
  groundOffset = (groundOffset + (state.speed * Math.min(deltaMs, 100)) / 1000) % 42;
  scoreElement.textContent = formatScore(state.score);
  drawScene();

  if (checkCollision(state)) {
    finishRun();
    return;
  }
  rafId = requestAnimationFrame(frame);
}

function finishRun(): void {
  const result = setBestScoreIfHigher(state.score);
  state = { ...state, status: "ended", bestScore: result.best };
  bestElement.textContent = formatScore(result.best);
  jumpButton.disabled = true;
  overlayKicker.textContent = result.isNewHighScore ? "NEW PERSONAL BEST!" : "NICE RUN!";
  overlayTitle.textContent = `You scored ${formatScore(state.score)}`;
  overlayCopy.textContent = `Best score: ${formatScore(result.best)}. Ready for another run?`;
  playButton.textContent = "Play again";
  overlay.hidden = false;
}

function drawScene(): void {
  const ctx = context;
  if (!ctx) return;

  ctx.clearRect(0, 0, TRACK_WIDTH, TRACK_HEIGHT);
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_LINE);
  sky.addColorStop(0, "#8bdcff");
  sky.addColorStop(1, "#e0f8ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TRACK_WIDTH, GROUND_LINE);

  drawCloud(ctx, 175, 92, 1);
  drawCloud(ctx, 505, 66, 0.75);
  drawCloud(ctx, 790, 120, 0.9);
  drawHill(ctx, 0, GROUND_LINE, "#9cd28d", 0.2);
  drawHill(ctx, 0, GROUND_LINE + 15, "#79bd79", 0.75);

  ctx.fillStyle = "#83c96d";
  ctx.fillRect(0, GROUND_LINE, TRACK_WIDTH, TRACK_HEIGHT - GROUND_LINE);
  ctx.fillStyle = "#5eac5c";
  ctx.fillRect(0, GROUND_LINE, TRACK_WIDTH, 8);
  ctx.fillStyle = "#d2a65e";
  for (let x = -groundOffset; x < TRACK_WIDTH; x += 42) {
    ctx.fillRect(x, GROUND_LINE + 21, 21, 5);
  }

  for (const obstacle of state.obstacles) drawObstacle(ctx, obstacle);
  drawCat(ctx);
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.fillStyle = "rgb(255 255 255 / 82%)";
  ctx.beginPath();
  ctx.arc(x, y, 22 * scale, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x + 24 * scale, y - 10 * scale, 26 * scale, Math.PI, 0);
  ctx.arc(x + 51 * scale, y, 20 * scale, Math.PI * 1.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawHill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  phase: number,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let px = 0; px <= TRACK_WIDTH; px += 40) {
    ctx.lineTo(px, y - 28 - Math.sin((px / TRACK_WIDTH) * Math.PI * 3 + phase) * 20);
  }
  ctx.lineTo(TRACK_WIDTH, TRACK_HEIGHT);
  ctx.lineTo(0, TRACK_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawCat(ctx: CanvasRenderingContext2D): void {
  const baseX = CAT_X - (CAT_DRAW_WIDTH - CAT_WIDTH) / 2;
  const baseY = GROUND_LINE - state.catY;
  const bob = state.status === "running" && state.catY === 0
    ? Math.sin(state.elapsedMs / 90) * 3
    : 0;
  const x = baseX;
  const y = baseY - CAT_DRAW_HEIGHT + bob;

  ctx.save();
  ctx.translate(x, y);

  // A friendly tabby runner with a little striped tail.
  ctx.strokeStyle = "#a85d43";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(20, 112);
  ctx.quadraticCurveTo(-3, 92, 14, 78);
  ctx.stroke();
  ctx.fillStyle = "#e9a1bd";
  ctx.fillRect(5, 76, 11, 12);

  ctx.fillStyle = "#dc8b56";
  ctx.beginPath();
  ctx.roundRect(18, 54, 91, 67, 25);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(74, 25, 55, 55, 21);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(78, 42);
  ctx.lineTo(82, 8);
  ctx.lineTo(99, 32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(105, 31);
  ctx.lineTo(128, 9);
  ctx.lineTo(126, 46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f7c7b5";
  ctx.beginPath();
  ctx.moveTo(84, 31);
  ctx.lineTo(84, 19);
  ctx.lineTo(94, 31);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(113, 30);
  ctx.lineTo(123, 19);
  ctx.lineTo(122, 34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fff4d8";
  ctx.beginPath();
  ctx.ellipse(103, 65, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#493328";
  ctx.beginPath();
  ctx.ellipse(91, 50, 3.2, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(115, 50, 3.2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#bc6955";
  ctx.beginPath();
  ctx.moveTo(100, 61);
  ctx.lineTo(107, 61);
  ctx.lineTo(103.5, 65);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#80503e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(104, 65);
  ctx.lineTo(104, 69);
  ctx.quadraticCurveTo(100, 73, 96, 69);
  ctx.moveTo(104, 69);
  ctx.quadraticCurveTo(108, 73, 112, 69);
  ctx.stroke();

  ctx.strokeStyle = "#a85d43";
  ctx.lineWidth = 4;
  for (const stripeX of [31, 48, 65]) {
    ctx.beginPath();
    ctx.moveTo(stripeX, 58);
    ctx.lineTo(stripeX - 7, 77);
    ctx.stroke();
  }

  ctx.fillStyle = "#f8e6bd";
  ctx.beginPath();
  ctx.roundRect(27, 105, 18, 25, 8);
  ctx.roundRect(75, 105, 18, 25, 8);
  ctx.fill();
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obstacle: GameState["obstacles"][number],
): void {
  const x = obstacle.x;
  const y = GROUND_LINE - obstacle.height;
  const width = obstacle.width;
  const height = obstacle.height;
  const color = OBSTACLE_COLORS[Math.abs(Math.floor(x / 113)) % OBSTACLE_COLORS.length];

  ctx.fillStyle = "rgb(73 51 40 / 15%)";
  ctx.beginPath();
  ctx.ellipse(x + width / 2, GROUND_LINE + 2, width * 0.8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 5);
  ctx.fill();
  ctx.fillStyle = "rgb(255 255 255 / 30%)";
  ctx.fillRect(x + 5, y + 6, Math.max(3, width * 0.2), height * 0.45);
  ctx.fillStyle = "#80503e";
  ctx.font = "bold 15px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("✿", x + width / 2, y + height * 0.68);
}

function jumpFromKeyboard(event: KeyboardEvent): void {
  if (event.code !== "Space" && event.code !== "ArrowUp") return;
  event.preventDefault();
  if (!event.repeat) requestJump();
}

playButton.addEventListener("click", startRun);
jumpButton.addEventListener("click", requestJump);
canvas.addEventListener("pointerdown", requestJump);
window.addEventListener("keydown", jumpFromKeyboard);
window.addEventListener("pagehide", () => cancelAnimationFrame(rafId));
