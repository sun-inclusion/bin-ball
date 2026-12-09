"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";

// --- 型定義 ---
type GamePhase =
  | "title"
  | "stage_intro"
  | "playing"
  | "stage_clear"
  | "game_over"
  | "epilogue";

type SlotSymbol = "7️⃣" | "💵" | "🍙" | "👻";

interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  inLane: boolean;
  active: boolean;
  trail: { x: number; y: number }[];
}

interface Bumper {
  id: string;
  x: number;
  y: number;
  r: number;
  type: "can" | "chawan" | "satsutaba";
  points: number;
  hitAnim: number;
}

interface BonusSpot {
  active: boolean;
  x: number;
  y: number;
  r: number;
  timer: number;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

interface ShojiHole {
  x: number;
  y: number;
  r: number;
  seed: number;
  cooldown: number;
}

interface Puddle {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

interface DebtCollector {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
}

interface StageConfig {
  chapter: number;
  stage: number;
  chapterTitle: string;
  stageName: string;
  mode: "target" | "survival";
  targetScore: number;
  timeLimit: number;
  bumpers: Omit<Bumper, "hitAnim">[];
  holes: ShojiHole[];
  puddles: Puddle[];
  collectors: DebtCollector[];
}

const CHAPTER_TITLES = [
  "第1章：隙間風の四畳半",
  "第2章：雨漏りボロアパート",
  "第3章：借金取りの玄関先",
  "第4章：質屋の蔵の奥",
  "第5章：逆転！成金御殿",
];

const HOLE_CANDIDATES = [
  { x: 65, y: 155 },
  { x: 230, y: 165 },
  { x: 60, y: 270 },
  { x: 235, y: 270 },
  { x: 148, y: 100 },
  { x: 112, y: 295 },
  { x: 185, y: 295 },
];

const SLOT_SYMBOLS: SlotSymbol[] = ["7️⃣", "💵", "🍙", "👻"];

function generateRandomHoles(chapter: number, stage: number): ShojiHole[] {
  const count = chapter === 1 ? 1 : chapter <= 3 ? 2 : 3;
  const pool = [...HOLE_CANDIDATES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const baseR = 11 + Math.min(3, stage * 0.4);
  return pool.slice(0, count).map((pos, idx) => ({
    x: pos.x + (Math.random() * 12 - 6),
    y: pos.y + (Math.random() * 12 - 6),
    r: baseR,
    seed: 1.1 + idx * 1.7 + Math.random(),
    cooldown: 0,
  }));
}

function generateStageBumpers(
  chapter: number,
  stage: number
): Omit<Bumper, "hitAnim">[] {
  const bumpers: Omit<Bumper, "hitAnim">[] = [
    {
      id: "b1",
      x: 92,
      y: 145,
      r: 23,
      type: chapter === 5 ? "satsutaba" : "can",
      points: chapter === 5 ? 400 : 180,
    },
    {
      id: "b2",
      x: 188,
      y: 150,
      r: 23,
      type: chapter === 5 ? "satsutaba" : "can",
      points: chapter === 5 ? 400 : 180,
    },
    {
      id: "b3",
      x: 142,
      y: 205,
      r: 25,
      type: chapter === 5 ? "satsutaba" : "chawan",
      points: chapter === 5 ? 550 : 280,
    },
  ];

  if (stage >= 2 || chapter >= 2) {
    bumpers.push({
      id: "b4",
      x: 75,
      y: 235,
      r: 20,
      type: chapter === 5 ? "satsutaba" : "can",
      points: chapter === 5 ? 450 : 200,
    });
    bumpers.push({
      id: "b5",
      x: 215,
      y: 235,
      r: 20,
      type: chapter === 5 ? "satsutaba" : "can",
      points: chapter === 5 ? 450 : 200,
    });
  }
  return bumpers;
}

function buildStageConfig(chapter: number, stage: number): StageConfig {
  const idx = (chapter - 1) * 5 + (stage - 1);
  const isSurvival = chapter >= 4;
  const targetScore = 500 + idx * 250;
  const timeLimit = isSurvival ? 25 + (stage - 1) * 3 : 60;

  const bumpers = generateStageBumpers(chapter, stage);
  const holes = generateRandomHoles(chapter, stage);

  const puddles: Puddle[] = [];
  if (chapter === 2 || chapter === 4) {
    puddles.push({ x: 148, y: 255, rx: 34, ry: 18 });
    if (stage >= 3) puddles.push({ x: 92, y: 185, rx: 25, ry: 15 });
  }

  const collectors: DebtCollector[] = [];
  if (chapter >= 3) {
    collectors.push({
      x: 118,
      y: 250,
      w: 56,
      h: 20,
      vx: 1.05 + stage * 0.18 + (chapter - 3) * 0.25,
      minX: 48,
      maxX: 248,
    });
  }

  const stageThemeNames = [
    "破れ障子",
    "雨漏り障子",
    "借金取りの格子戸",
    "質屋のなまこ壁",
    "黄金の成金御殿",
  ];

  return {
    chapter,
    stage,
    chapterTitle: CHAPTER_TITLES[chapter - 1],
    stageName: `${chapter}-${stage}：${stageThemeNames[chapter - 1]}`,
    mode: isSurvival ? "survival" : "target",
    targetScore,
    timeLimit,
    bumpers,
    holes,
    puddles,
    collectors,
  };
}

// --- Web Audio API サウンドエンジン ---
class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx() {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  playFlipper() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(180, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(520, this.ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.24, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  playSpringTick(power: number) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180 + power * 240, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.005, this.ctx.currentTime + 0.03);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.03);
  }

  playLaunch(power: number) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(130, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      280 + power * 420,
      this.ctx.currentTime + 0.22
    );
    gain.gain.setValueAtTime(0.24, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.24);
  }

  playHoleWarp() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(190, this.ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playBumper(type: "can" | "chawan" | "satsutaba", combo = 1) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchBoost = Math.min(combo * 35, 500);
    if (type === "can") {
      osc.type = "square";
      osc.frequency.setValueAtTime(520 + pitchBoost, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, this.ctx.currentTime + 0.1);
    } else if (type === "chawan") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1180 + pitchBoost, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(980, this.ctx.currentTime + 0.16);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880 + pitchBoost, this.ctx.currentTime);
      osc.frequency.setValueAtTime(1380 + pitchBoost, this.ctx.currentTime + 0.06);
    }
    gain.gain.setValueAtTime(0.24, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.17);
  }

  playSlotTrigger() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.05);
      gain.gain.setValueAtTime(0.18, this.ctx.currentTime + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + i * 0.05 + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + i * 0.05);
      osc.stop(this.ctx.currentTime + i * 0.05 + 0.13);
    });
  }

  playReelStop(isMatch: boolean) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isMatch ? 880 : 320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isMatch ? 1320 : 180, this.ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.28, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.14);
  }

  playJackpot() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.07);
      gain.gain.setValueAtTime(0.22, this.ctx.currentTime + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + i * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + i * 0.07);
      osc.stop(this.ctx.currentTime + i * 0.07 + 0.26);
    });
  }

  playLost() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(340, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, this.ctx.currentTime + 0.45);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.46);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.46);
  }

  playClear() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.09);
      gain.gain.setValueAtTime(0.22, this.ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(
        0.01,
        this.ctx.currentTime + i * 0.09 + 0.22
      );
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + i * 0.09);
      osc.stop(this.ctx.currentTime + i * 0.09 + 0.23);
    });
  }
}

const sfx = new SoundFX();

const W = 340;
const H = 540;
const LANE_X = 296;
const BALL_R = 8.5;
// 玉の動きを「狙い打ちしやすく爽快」なちょうどいい速度にチューニング
const GRAVITY = 0.115;

// --- SVG主人公イラストコンポーネント ---
function ProtagonistIllustration({
  mood,
}: {
  mood: "poor" | "rich" | "panic";
}) {
  return (
    <svg
      width="196"
      height="104"
      viewBox="0 0 196 104"
      style={{
        borderRadius: "12px",
        border: "3px solid #78350f",
        backgroundColor: mood === "rich" ? "#fef08a" : "#faf6eb",
      }}
    >
      {mood !== "rich" ? (
        <>
          <line x1="65" y1="0" x2="65" y2="104" stroke="#854d0e" strokeWidth="2.5" />
          <line x1="130" y1="0" x2="130" y2="104" stroke="#854d0e" strokeWidth="2.5" />
          <line x1="0" y1="35" x2="196" y2="35" stroke="#854d0e" strokeWidth="2.5" />
          <line x1="0" y1="70" x2="196" y2="70" stroke="#854d0e" strokeWidth="2.5" />
          <polygon
            points="158,28 174,23 169,41 180,52 162,56 151,48 144,34"
            fill="#334155"
          />
        </>
      ) : (
        <>
          <g transform="translate(20,16) rotate(-15)">
            <rect width="26" height="14" rx="2" fill="#dcfce7" stroke="#15803d" strokeWidth="1.5" />
            <rect x="10" y="0" width="5" height="14" fill="#fef08a" />
          </g>
          <g transform="translate(152,20) rotate(18)">
            <rect width="26" height="14" rx="2" fill="#dcfce7" stroke="#15803d" strokeWidth="1.5" />
            <rect x="10" y="0" width="5" height="14" fill="#fef08a" />
          </g>
          <g transform="translate(146,66) rotate(-10)">
            <rect width="28" height="15" rx="2" fill="#dcfce7" stroke="#15803d" strokeWidth="1.5" />
            <rect x="11" y="0" width="5" height="15" fill="#fef08a" />
          </g>
        </>
      )}

      <g transform="translate(98, 56)">
        <path
          d="M-26,48 L-18,14 L18,14 L26,48 Z"
          fill={mood === "rich" ? "#7e22ce" : "#78350f"}
          stroke="#292524"
          strokeWidth="2"
        />
        <path
          d="M-10,14 L0,28 L10,14"
          fill="none"
          stroke={mood === "rich" ? "#facc15" : "#d6d3d1"}
          strokeWidth="3"
        />
        {mood !== "rich" && (
          <g transform="translate(6, 28)">
            <rect width="10" height="8" fill="#a8a29e" stroke="#44403c" strokeWidth="1" />
            <line x1="2" y1="-1" x2="2" y2="2" stroke="#44403c" strokeWidth="1" />
            <line x1="8" y1="-1" x2="8" y2="2" stroke="#44403c" strokeWidth="1" />
          </g>
        )}

        <circle cx="0" cy="-2" r="17" fill="#fed7aa" stroke="#292524" strokeWidth="2" />
        <path
          d="M-17,-4 C-18,-22 18,-22 17,-4 C12,-10 -12,-10 -17,-4 Z"
          fill="#1c1917"
        />
        {mood === "rich" ? (
          <polygon
            points="-12,-18 -8,-30 0,-22 8,-30 12,-18"
            fill="#facc15"
            stroke="#a16207"
            strokeWidth="1.5"
          />
        ) : (
          <path d="M-3,-19 Q-8,-28 -1,-26 Q4,-31 5,-19" fill="none" stroke="#1c1917" strokeWidth="2" />
        )}

        {mood === "poor" && (
          <>
            <circle cx="-6" cy="-2" r="2" fill="#1c1917" />
            <circle cx="6" cy="-2" r="2" fill="#1c1917" />
            <path d="M-5,6 Q0,10 5,6" fill="none" stroke="#1c1917" strokeWidth="2" />
          </>
        )}
        {mood === "rich" && (
          <>
            <path d="M-9,-3 Q-6,-7 -3,-3" fill="none" stroke="#1c1917" strokeWidth="2" />
            <path d="M3,-3 Q6,-7 9,-3" fill="none" stroke="#1c1917" strokeWidth="2" />
            <path d="M-7,4 Q0,13 7,4 Z" fill="#ef4444" stroke="#1c1917" strokeWidth="1.5" />
          </>
        )}
        {mood === "panic" && (
          <>
            <circle cx="-6" cy="-2" r="3" fill="#ffffff" stroke="#1c1917" strokeWidth="1.5" />
            <circle cx="6" cy="-2" r="3" fill="#ffffff" stroke="#1c1917" strokeWidth="1.5" />
            <ellipse cx="0" cy="7" rx="4" ry="5" fill="#1c1917" />
            <path d="M14,-10 Q18,-4 14,0 Q11,-4 14,-10" fill="#38bdf8" />
          </>
        )}
      </g>

      <g transform="translate(34, 68)">
        <circle r="11" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
        <path d="M-4,-5 Q3,0 -3,6" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="-3" cy="-4" r="2.5" fill="#ffffff" />
      </g>
    </svg>
  );
}

export default function BinBallPage() {
  const [phase, setPhase] = useState<GamePhase>("title");
  const [chapter, setChapter] = useState<number>(1);
  const [stage, setStage] = useState<number>(1);
  const [isEndless, setIsEndless] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [ballsLeft, setBallsLeft] = useState<number>(3);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [comboDisplay, setComboDisplay] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [clearedMax, setClearedMax] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string>("");

  // --- 🎰 ビンボースロット用のUIステート ---
  const [slotOpen, setSlotOpen] = useState<boolean>(false);
  const [slotReels, setSlotReels] = useState<SlotSymbol[]>(["7️⃣", "7️⃣", "7️⃣"]);
  const [slotStopped, setSlotStopped] = useState<boolean[]>([false, false, false]);
  const [slotResultMsg, setSlotResultMsg] = useState<string>("");

  // --- 🎉 目標達成カットイン／全消しフラッシュ ---
  const [bannerCutin, setBannerCutin] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slotOpenRef = useRef<boolean>(false);
  slotOpenRef.current = slotOpen;

  const activePointersRef = useRef<
    Map<
      number,
      { role: "left" | "right" | "plunger"; startY: number; lastTickStep: number }
    >
  >(new Map());

  const createLaneBall = (): Ball => ({
    id: Date.now() + Math.random(),
    x: 316,
    y: 452,
    vx: 0,
    vy: 0,
    inLane: true,
    active: false,
    trail: [],
  });

  const gameStateRef = useRef({
    balls: [createLaneBall()] as Ball[],
    plungerPower: 0,
    springRecoilAnim: 0,
    charging: false,
    leftFlipperAngle: 0.42,
    rightFlipperAngle: -0.42,
    leftPressed: false,
    rightPressed: false,
    bumpers: [] as Bumper[],
    holes: [] as ShojiHole[],
    puddles: [] as Puddle[],
    collectors: [] as DebtCollector[],
    bonusSpot: { active: false, x: 148, y: 175, r: 22, timer: 420 } as BonusSpot,
    bonusSpawnCooldown: 180,
    floatingTexts: [] as FloatingText[],
    particles: [] as Particle[],
    shakeFrames: 0,
    hitStopFrames: 0,
    flashAlpha: 0,
    combo: 0,
    score: 0,
    ballsLeft: 3,
    timeLeft: 60,
    goalAchieved: false,
    slowMoFrames: 0,
    config: buildStageConfig(1, 1),
    stageFinished: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedHi = localStorage.getItem("binball_highscore");
    if (savedHi) setHighScore(Number(savedHi) || 0);
    const savedClear = localStorage.getItem("binball_cleared_max");
    if (savedClear) setClearedMax(Number(savedClear) || 0);

    const params = new URLSearchParams(window.location.search);
    if (params.get("key") === "sun777bin") {
      setIsAdmin(true);
    }
  }, []);

  // 忍者AdMax 広告スクリプトの動的挿入（タイトル・リザルト画面復帰時にも対応）
  useEffect(() => {
    if (phase === "playing") return;
    const slot = document.getElementById("ad-banner-slot");
    if (!slot) return;
    if (slot.querySelector("script")) return;

    slot.innerHTML = "";
    const script = document.createElement("script");
    script.src = "https://adm.shinobi.jp/s/3cd1205cf0c5a1d17195c614c7fc7925";
    script.async = true;
    slot.appendChild(script);
  }, [phase]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 1400);
  };

  const triggerBanner = (msg: string, duration = 1100) => {
    setBannerCutin(msg);
    setTimeout(() => setBannerCutin(""), duration);
  };

  const spawnParticles = (x: number, y: number, color: string, count = 12) => {
    const gs = gameStateRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 4.2;
      gs.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        color,
        size: 3 + Math.random() * 3,
        life: 24 + Math.floor(Math.random() * 10),
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    gameStateRef.current.floatingTexts.push({
      id: Date.now() + Math.random(),
      x,
      y,
      text,
      color,
      life: 36,
    });
  };

  // 🎰 スロットの回転アニメーション制御
  useEffect(() => {
    if (!slotOpen) return;
    const interval = setInterval(() => {
      setSlotReels((prev) =>
        prev.map((sym, idx) => {
          if (slotStopped[idx]) return sym;
          const nextIdx = (SLOT_SYMBOLS.indexOf(sym) + 1) % SLOT_SYMBOLS.length;
          return SLOT_SYMBOLS[nextIdx];
        })
      );
    }, 75);
    return () => clearInterval(interval);
  }, [slotOpen, slotStopped]);

  // 🎰 スロットを1リールずつタップで止める処理
  const handleSlotTap = () => {
    if (!slotOpen || slotResultMsg) return;

    const nextIdx = slotStopped.findIndex((s) => !s);
    if (nextIdx === -1) return;

    // プレイヤーが気持ちよく当たりやすいように少しアシスト補正（1リール目と揃えやすくする）
    const updatedReels = [...slotReels];
    if (nextIdx > 0 && Math.random() < 0.42) {
      updatedReels[nextIdx] = updatedReels[0];
      setSlotReels(updatedReels);
    }

    const updatedStopped = [...slotStopped];
    updatedStopped[nextIdx] = true;
    setSlotStopped(updatedStopped);

    const isMatchSoFar =
      nextIdx > 0 && updatedReels[nextIdx] === updatedReels[0];
    sfx.playReelStop(isMatchSoFar);

    // 3リールすべて止まったら結果判定！
    if (nextIdx === 2) {
      const [r1, r2, r3] = updatedReels;
      const gs = gameStateRef.current;

      let spawnCount = 0;
      let bonusPts = 0;
      let msg = "";

      if (r1 === r2 && r2 === r3) {
        sfx.playJackpot();
        if (r1 === "7️⃣") {
          spawnCount = 10; // 倍増！10球追加降下（計11球の嵐）
          bonusPts = 2000;
          msg = "🎊 777大当たり！玉10個降下＋2,000pt！";
        } else if (r1 === "💵") {
          spawnCount = 6; // 倍増！6球追加降下
          bonusPts = 1000;
          msg = "💰 札束揃い！玉6個降下＋1,000pt！";
        } else if (r1 === "🍙") {
          spawnCount = 2; // 小当たりでも2球追加＋ライフ回復
          bonusPts = 500;
          gs.ballsLeft += 1;
          setBallsLeft(gs.ballsLeft);
          msg = "🍙 おにぎり揃い！残機＋1＆玉2個追加！";
        } else {
          spawnCount = 2;
          bonusPts = 300;
          msg = "👻 貧乏神揃い！逆転玉2個追加！";
        }
      } else if (r1 === r2 || r2 === r3 || r1 === r3) {
        // リーチ惜しい賞（2つ揃いでも2球サービス！）
        sfx.playClear();
        spawnCount = 2;
        bonusPts = 300;
        msg = "✨ 2つ揃いサービス！玉2個追加＋300pt！";
      } else {
        sfx.playBumper("can", 1);
        bonusPts = 100;
        msg = "参加賞 +100pt！";
      }

      setSlotResultMsg(msg);

      setTimeout(() => {
        gs.score += bonusPts;
        setScore(gs.score);
        if (gs.score > highScore) {
          setHighScore(gs.score);
          localStorage.setItem("binball_highscore", String(gs.score));
        }

        // 上空から大量のラムネビー玉をジャラジャラ降らせる！
        for (let i = 0; i < spawnCount; i++) {
          gs.balls.push({
            id: Date.now() + Math.random() + i,
            x: 65 + (i % 5) * 42 + (Math.random() * 14 - 7),
            y: 42 + Math.floor(i / 5) * 24,
            vx: (Math.random() - 0.5) * 4.5,
            vy: 1.5 + Math.random() * 2.0,
            inLane: false,
            active: true,
            trail: [],
          });
        }

        if (spawnCount > 0) {
          gs.flashAlpha = 0.65;
          gs.shakeFrames = 14;
          spawnParticles(148, 120, "#facc15", 28);
        }

        setSlotOpen(false);
        setSlotResultMsg("");

        // スロットのボーナス点で目標達成した場合のチェック
        if (
          !isEndless &&
          !gs.stageFinished &&
          !gs.goalAchieved &&
          gs.score >= gs.config.targetScore
        ) {
          handleGoalReached();
        }
      }, 1150);
    }
  };

  const setupStage = useCallback(
    (ch: number, st: number, endlessMode = false) => {
      const cfg = buildStageConfig(ch, st);
      const gs = gameStateRef.current;
      gs.config = cfg;
      gs.balls = [createLaneBall()];
      gs.plungerPower = 0;
      gs.springRecoilAnim = 0;
      gs.charging = false;
      gs.leftFlipperAngle = 0.42;
      gs.rightFlipperAngle = -0.42;
      gs.leftPressed = false;
      gs.rightPressed = false;
      gs.bumpers = cfg.bumpers.map((b) => ({ ...b, hitAnim: 0 }));
      gs.holes = cfg.holes.map((h) => ({ ...h }));
      gs.puddles = cfg.puddles.map((p) => ({ ...p }));
      gs.collectors = cfg.collectors.map((c) => ({ ...c }));
      gs.bonusSpot = { active: false, x: 148, y: 175, r: 22, timer: 420 };
      gs.bonusSpawnCooldown = 160;
      gs.floatingTexts = [];
      gs.particles = [];
      gs.shakeFrames = 0;
      gs.hitStopFrames = 0;
      gs.flashAlpha = 0;
      gs.combo = 0;
      gs.score = 0;
      gs.ballsLeft = 3;
      gs.timeLeft = endlessMode ? 999 : cfg.timeLimit;
      gs.goalAchieved = false;
      gs.slowMoFrames = 0;
      gs.stageFinished = false;
      activePointersRef.current.clear();

      setSlotOpen(false);
      setSlotResultMsg("");
      setBannerCutin("");
      setChapter(ch);
      setStage(st);
      setIsEndless(endlessMode);
      setScore(0);
      setComboDisplay(0);
      setBallsLeft(3);
      setTimeLeft(endlessMode ? 999 : cfg.timeLimit);
    },
    []
  );

  const releasePlunger = useCallback(() => {
    const gs = gameStateRef.current;
    const laneBall = gs.balls.find((b) => b.inLane && !b.active);
    if (laneBall && gs.plungerPower > 0.12) {
      const p = Math.max(0.15, gs.plungerPower);
      laneBall.vy = -(10.2 + p * 7.8);
      laneBall.vx = -0.35;
      laneBall.active = true;
      gs.springRecoilAnim = 1.0;
      sfx.playLaunch(p);
    }
    gs.charging = false;
    gs.plungerPower = 0;
  }, []);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const syncFlipperPointerState = () => {
    let hasLeft = false;
    let hasRight = false;
    activePointersRef.current.forEach((v) => {
      if (v.role === "left") hasLeft = true;
      if (v.role === "right") hasRight = true;
    });
    gameStateRef.current.leftPressed = hasLeft;
    gameStateRef.current.rightPressed = hasRight;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== "playing" || slotOpenRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = getCanvasCoords(e);
    const gs = gameStateRef.current;
    const laneBall = gs.balls.find((b) => b.inLane && !b.active);

    if (laneBall && x >= 265 && y >= 330) {
      activePointersRef.current.set(e.pointerId, {
        role: "plunger",
        startY: y,
        lastTickStep: 0,
      });
      gs.charging = true;
      gs.plungerPower = 0.15;
      return;
    }

    if (x < LANE_X / 2) {
      activePointersRef.current.set(e.pointerId, {
        role: "left",
        startY: y,
        lastTickStep: 0,
      });
      if (!gs.leftPressed) sfx.playFlipper();
    } else {
      activePointersRef.current.set(e.pointerId, {
        role: "right",
        startY: y,
        lastTickStep: 0,
      });
      if (!gs.rightPressed) sfx.playFlipper();
    }
    syncFlipperPointerState();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const info = activePointersRef.current.get(e.pointerId);
    if (!info || info.role !== "plunger") return;
    const { y } = getCanvasCoords(e);
    const pullDist = Math.max(0, y - info.startY);
    const power = Math.min(1, Math.max(0.15, pullDist / 85));
    gameStateRef.current.plungerPower = power;

    const step = Math.floor(power * 6);
    if (step !== info.lastTickStep) {
      info.lastTickStep = step;
      sfx.playSpringTick(power);
    }

    const laneBall = gameStateRef.current.balls.find((b) => b.inLane && !b.active);
    if (laneBall) {
      laneBall.y = 452 + power * 52;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const info = activePointersRef.current.get(e.pointerId);
    if (!info) return;
    activePointersRef.current.delete(e.pointerId);

    if (info.role === "plunger") {
      releasePlunger();
      const laneBall = gameStateRef.current.balls.find((b) => b.inLane && !b.active);
      if (laneBall) {
        laneBall.y = 452;
      }
    } else {
      syncFlipperPointerState();
    }
  };

  const handleStageClearSuccess = useCallback(() => {
    const currentIdx = (chapter - 1) * 5 + stage;
    if (currentIdx > clearedMax) {
      setClearedMax(currentIdx);
      localStorage.setItem("binball_cleared_max", String(currentIdx));
    }
    if (chapter === 5 && stage === 5) {
      setPhase("epilogue");
    } else {
      setPhase("stage_clear");
    }
  }, [chapter, stage, clearedMax]);

  // 🎉 目標スコア到達時のスローモーション＆黄金カットイン演出
  const handleGoalReached = useCallback(() => {
    const gs = gameStateRef.current;
    if (gs.goalAchieved || gs.stageFinished) return;
    gs.goalAchieved = true;
    gs.flashAlpha = 0.8;
    gs.shakeFrames = 16;
    sfx.playClear();
    spawnParticles(150, 220, "#facc15", 32);

    if (gs.config.mode === "target") {
      // 第1〜3章：0.85秒スローモーション余韻を見せてからクリア画面へ
      gs.slowMoFrames = 48;
      triggerBanner("🎉 目標達成！成金大逆転！！", 950);
      setTimeout(() => {
        if (!gs.stageFinished) {
          gs.stageFinished = true;
          handleStageClearSuccess();
        }
      }, 850);
    } else {
      // 第4〜5章（サバイバル）：達成後は背景が黄金の成金ラッシュに変化！
      triggerBanner("👑 目標突破！成金ゴールデンラッシュ！", 1400);
    }
  }, [handleStageClearSuccess]);

  useEffect(() => {
    if (phase !== "playing" || isEndless) return;
    const timer = setInterval(() => {
      const gs = gameStateRef.current;
      if (gs.stageFinished || slotOpenRef.current) return;
      gs.timeLeft -= 1;
      setTimeLeft(gs.timeLeft);

      if (gs.timeLeft <= 0) {
        gs.stageFinished = true;
        if (
          gs.config.mode === "survival" &&
          gs.score >= gs.config.targetScore
        ) {
          sfx.playClear();
          handleStageClearSuccess();
        } else {
          sfx.playLost();
          setPhase("game_over");
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, isEndless, handleStageClearSuccess]);

  // メイン物理＆ベクターイラスト描画ループ
  useEffect(() => {
    if (phase !== "playing") return;
    let animId: number;

    const updateAndDraw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const gs = gameStateRef.current;

      // スロット回転中は物理演算を一時停止して描画だけ維持
      const isPaused = slotOpenRef.current;

      if (!isPaused) {
        if (gs.hitStopFrames > 0) {
          gs.hitStopFrames -= 1;
        } else {
          const timeScale = gs.slowMoFrames > 0 ? 0.32 : 1.0;
          if (gs.slowMoFrames > 0) gs.slowMoFrames -= 1;

          if (gs.springRecoilAnim > 0) {
            gs.springRecoilAnim = Math.max(0, gs.springRecoilAnim - 0.06);
          }

          gs.holes.forEach((h) => {
            if (h.cooldown > 0) h.cooldown -= 1;
          });

          // 🎰 ランダムボーナススポットの出現・消滅管理
          if (!gs.bonusSpot.active) {
            gs.bonusSpawnCooldown -= 1;
            if (gs.bonusSpawnCooldown <= 0) {
              const spots = [
                { x: 148, y: 170 },
                { x: 105, y: 195 },
                { x: 190, y: 195 },
                { x: 148, y: 120 },
              ];
              const pick = spots[Math.floor(Math.random() * spots.length)];
              gs.bonusSpot = {
                active: true,
                x: pick.x,
                y: pick.y,
                r: 22,
                timer: 480, // 約8秒間出現
              };
            }
          } else {
            gs.bonusSpot.timer -= 1;
            if (gs.bonusSpot.timer <= 0) {
              gs.bonusSpot.active = false;
              gs.bonusSpawnCooldown = 260;
            }
          }

          const leftTarget = gs.leftPressed ? -0.56 : 0.42;
          const rightTarget = gs.rightPressed ? 0.56 : -0.42;
          gs.leftFlipperAngle += (leftTarget - gs.leftFlipperAngle) * 0.48;
          gs.rightFlipperAngle += (rightTarget - gs.rightFlipperAngle) * 0.48;

          gs.collectors.forEach((c) => {
            c.x += c.vx * timeScale;
            if (c.x < c.minX || c.x + c.w > c.maxX) {
              c.vx *= -1;
            }
          });

          const checkSlantWall = (
            b: Ball,
            x1: number,
            y1: number,
            x2: number,
            y2: number,
            boost = 0.84
          ) => {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const lenSq = dx * dx + dy * dy;
            const t = Math.max(
              0,
              Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / lenSq)
            );
            const cx = x1 + t * dx;
            const cy = y1 + t * dy;
            const distX = b.x - cx;
            const distY = b.y - cy;
            const dist = Math.hypot(distX, distY);
            if (dist < BALL_R + 3 && dist > 0.001) {
              const nx = distX / dist;
              const ny = distY / dist;
              b.x = cx + nx * (BALL_R + 3);
              b.y = cy + ny * (BALL_R + 3);
              const dot = b.vx * nx + b.vy * ny;
              if (dot < 0) {
                b.vx = (b.vx - 2 * dot * nx) * boost;
                b.vy = (b.vy - 2 * dot * ny) * boost;
              }
            }
          };

          // 全アクティブボールの物理更新
          const survivingBalls: Ball[] = [];

          for (const b of gs.balls) {
            if (!b.active) {
              survivingBalls.push(b);
              continue;
            }

            // 残像トレイル更新
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 7) b.trail.shift();

            const steps = 4;
            for (let s = 0; s < steps; s++) {
              b.vy += (GRAVITY * timeScale) / steps;
              b.x += (b.vx * timeScale) / steps;
              b.y += (b.vy * timeScale) / steps;

              if (b.x - BALL_R < 16) {
                b.x = 16 + BALL_R;
                b.vx = Math.abs(b.vx) * 0.8;
              }
              if (b.y - BALL_R < 16) {
                b.y = 16 + BALL_R;
                b.vy = Math.abs(b.vy) * 0.8;
              }

              checkSlantWall(b, 255, 16, 332, 85, 0.94);

              if (b.inLane) {
                if (b.x + BALL_R > W - 12) {
                  b.x = W - 12 - BALL_R;
                  b.vx = -Math.abs(b.vx) * 0.7;
                }
                if (b.x - BALL_R < LANE_X && b.y > 102) {
                  b.x = LANE_X + BALL_R;
                  b.vx = Math.abs(b.vx) * 0.7;
                }
                if (b.x < LANE_X - 8) {
                  b.inLane = false;
                  b.vx = Math.min(b.vx, -4.6);
                }
              } else {
                if (b.x + BALL_R > LANE_X) {
                  b.x = LANE_X - BALL_R;
                  b.vx = -Math.abs(b.vx) * 0.8;
                }
              }

              if (!b.inLane) {
                checkSlantWall(b, 16, 405, 86, 468, 0.86);
                checkSlantWall(b, LANE_X, 405, 226, 468, 0.86);

                // 左しゃもじフリッパー（根元と先端で打ち分け可能）
                const lPivotX = 88;
                const lPivotY = 470;
                const fLen = 54;
                const lx2 = lPivotX + Math.cos(gs.leftFlipperAngle) * fLen;
                const ly2 = lPivotY + Math.sin(gs.leftFlipperAngle) * fLen;
                checkSlantWall(
                  b,
                  lPivotX,
                  lPivotY,
                  lx2,
                  ly2,
                  gs.leftPressed ? 1.55 : 0.8
                );
                if (
                  gs.leftPressed &&
                  Math.hypot(b.x - (lPivotX + lx2) / 2, b.y - (lPivotY + ly2) / 2) <
                    36
                ) {
                  const hitRatio = Math.max(0, Math.min(1, (b.x - lPivotX) / fLen));
                  b.vy = -(8.6 + hitRatio * 2.2);
                  b.vx = (hitRatio - 0.35) * 7.5;
                }

                // 右しゃもじフリッパー
                const rPivotX = 224;
                const rPivotY = 470;
                const rx2 = rPivotX - Math.cos(-gs.rightFlipperAngle) * fLen;
                const ry2 = rPivotY + Math.sin(-gs.rightFlipperAngle) * fLen;
                checkSlantWall(
                  b,
                  rPivotX,
                  rPivotY,
                  rx2,
                  ry2,
                  gs.rightPressed ? 1.55 : 0.8
                );
                if (
                  gs.rightPressed &&
                  Math.hypot(b.x - (rPivotX + rx2) / 2, b.y - (rPivotY + ry2) / 2) <
                    36
                ) {
                  const hitRatio = Math.max(0, Math.min(1, (rPivotX - b.x) / fLen));
                  b.vy = -(8.6 + hitRatio * 2.2);
                  b.vx = -(hitRatio - 0.35) * 7.5;
                }

                // 🎰 ボーナススポット判定（ヒットしたらスロット発動！）
                if (
                  gs.bonusSpot.active &&
                  !slotOpenRef.current &&
                  Math.hypot(b.x - gs.bonusSpot.x, b.y - gs.bonusSpot.y) <
                    BALL_R + gs.bonusSpot.r
                ) {
                  gs.bonusSpot.active = false;
                  gs.bonusSpawnCooldown = 360;
                  b.vy = -6.5;
                  sfx.playSlotTrigger();
                  spawnParticles(gs.bonusSpot.x, gs.bonusSpot.y, "#facc15", 20);
                  setSlotReels(["7️⃣", "💵", "🍙"]);
                  setSlotStopped([false, false, false]);
                  setSlotResultMsg("");
                  setSlotOpen(true);
                  break;
                }
              }

              // バンパー衝突判定
              let hitBumperIndex = -1;
              for (let i = 0; i < gs.bumpers.length; i++) {
                const bmp = gs.bumpers[i];
                if (bmp.hitAnim > 0) bmp.hitAnim -= 0.04;
                const dx = b.x - bmp.x;
                const dy = b.y - bmp.y;
                const dist = Math.hypot(dx, dy);
                if (dist < BALL_R + bmp.r && dist > 0.001) {
                  const nx = dx / dist;
                  const ny = dy / dist;
                  b.x = bmp.x + nx * (BALL_R + bmp.r + 1);
                  b.y = bmp.y + ny * (BALL_R + bmp.r + 1);
                  const bounceSpeed = bmp.type === "chawan" ? 6.0 : 5.2;
                  b.vx = nx * bounceSpeed;
                  b.vy = ny * bounceSpeed - 0.8;

                  gs.combo += 1;
                  setComboDisplay(gs.combo);

                  const mult =
                    gs.combo >= 10 ? 2.0 : gs.combo >= 5 ? 1.5 : gs.combo >= 2 ? 1.2 : 1.0;
                  const gained = Math.round(bmp.points * mult);

                  sfx.playBumper(bmp.type, gs.combo);
                  gs.score += gained;
                  gs.shakeFrames = gs.combo >= 10 ? 7 : 4;
                  gs.hitStopFrames = 2; // 気持ちいいヒットストップ

                  const pColor =
                    bmp.type === "satsutaba"
                      ? "#22c55e"
                      : bmp.type === "chawan"
                      ? "#38bdf8"
                      : "#facc15";
                  spawnParticles(bmp.x, bmp.y, pColor, gs.combo >= 10 ? 16 : 10);
                  addFloatingText(
                    bmp.x,
                    bmp.y - 10,
                    gs.combo >= 10 ? `🔥+${gained}!!` : `+${gained}!`,
                    gs.combo >= 10 ? "#dc2626" : "#b45309"
                  );

                  hitBumperIndex = i;
                  break;
                }
              }

              if (hitBumperIndex !== -1) {
                gs.bumpers.splice(hitBumperIndex, 1);
                if (gs.bumpers.length === 0) {
                  gs.score += 1000;
                  gs.flashAlpha = 0.75;
                  gs.shakeFrames = 14;
                  sfx.playJackpot();
                  triggerBanner("🎊 全消し大当たり！ +1,000pt 🎊", 1100);
                  spawnParticles(150, 200, "#facc15", 30);
                  gs.bumpers = generateStageBumpers(
                    gs.config.chapter,
                    gs.config.stage
                  ).map((item) => ({ ...item, hitAnim: 1 }));
                }
                setScore(gs.score);
                if (gs.score > highScore) {
                  setHighScore(gs.score);
                  localStorage.setItem("binball_highscore", String(gs.score));
                }

                if (
                  !isEndless &&
                  !gs.stageFinished &&
                  !gs.goalAchieved &&
                  gs.score >= gs.config.targetScore
                ) {
                  handleGoalReached();
                }
              }

              // 破れ穴ワープ
              if (!b.inLane) {
                for (const h of gs.holes) {
                  if (h.cooldown <= 0 && Math.hypot(b.x - h.x, b.y - h.y) < h.r + 3) {
                    h.cooldown = 35;
                    sfx.playHoleWarp();
                    const randAngle = (Math.random() - 0.5) * Math.PI * 1.4;
                    const spd = Math.max(4.0, Math.hypot(b.vx, b.vy) * 0.85);
                    b.vx = Math.sin(randAngle) * spd;
                    b.vy = Math.cos(randAngle) * spd;
                    break;
                  }
                }
              }

              // 借金取りブロック
              gs.collectors.forEach((c) => {
                if (
                  b.x + BALL_R > c.x &&
                  b.x - BALL_R < c.x + c.w &&
                  b.y + BALL_R > c.y &&
                  b.y - BALL_R < c.y + c.h
                ) {
                  b.vy = Math.abs(b.vy) + 1.8;
                  b.y = c.y + c.h + BALL_R + 2;
                  sfx.playBumper("can", 1);
                }
              });

              // 雨漏り水たまり減速
              gs.puddles.forEach((p) => {
                const norm =
                  ((b.x - p.x) * (b.x - p.x)) / (p.rx * p.rx) +
                  ((b.y - p.y) * (b.y - p.y)) / (p.ry * p.ry);
                if (norm < 1) {
                  b.vx *= 0.96;
                  b.vy *= 0.96;
                }
              });

              // 最高速度リミッター（9.8に抑えて目で追いやすく）
              if (!b.inLane) {
                const maxSpd = 9.8;
                const curSpd = Math.hypot(b.vx, b.vy);
                if (curSpd > maxSpd) {
                  b.vx = (b.vx / curSpd) * maxSpd;
                  b.vy = (b.vy / curSpd) * maxSpd;
                }
              }
            }

            if (b.y <= H + 12) {
              survivingBalls.push(b);
            }
          }

          gs.balls = survivingBalls;

          // すべての玉が溝に落ちた場合のみ残機減少
          if (gs.balls.length === 0 && !gs.stageFinished) {
            sfx.playLost();
            gs.combo = 0;
            setComboDisplay(0);
            showToast("溝に落ちた！");
            gs.ballsLeft -= 1;
            setBallsLeft(gs.ballsLeft);

            if (gs.ballsLeft <= 0) {
              gs.stageFinished = true;
              setPhase("game_over");
            } else {
              gs.balls = [createLaneBall()];
            }
          }
        }
      }

      // パーティクル＆フローティング文字の更新
      gs.particles = gs.particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.life -= 1;
        return p.life > 0;
      });

      gs.floatingTexts = gs.floatingTexts.filter((ft) => {
        ft.y -= 0.9;
        ft.life -= 1;
        return ft.life > 0;
      });

      if (gs.flashAlpha > 0) {
        gs.flashAlpha = Math.max(0, gs.flashAlpha - 0.04);
      }

      // --- 描画処理 ---
      ctx.save();
      if (gs.shakeFrames > 0) {
        gs.shakeFrames -= 1;
        const sx = (Math.random() - 0.5) * 7;
        const sy = (Math.random() - 0.5) * 7;
        ctx.translate(sx, sy);
      }

      ctx.clearRect(-10, -10, W + 20, H + 20);

      // サバイバル目標達成後は成金ゴールド背景に変化！
      const isGoldenRush = gs.goalAchieved && gs.config.mode === "survival";
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      if (chapter === 5 || isGoldenRush) {
        bgGrad.addColorStop(0, "#fef08a");
        bgGrad.addColorStop(0.5, "#facc15");
        bgGrad.addColorStop(1, "#eab308");
      } else if (chapter === 1) {
        bgGrad.addColorStop(0, "#faf6eb");
        bgGrad.addColorStop(1, "#e6d5b8");
      } else if (chapter === 2) {
        bgGrad.addColorStop(0, "#e2e8f0");
        bgGrad.addColorStop(1, "#cbd5e1");
      } else if (chapter === 3) {
        bgGrad.addColorStop(0, "#78350f");
        bgGrad.addColorStop(1, "#451a03");
      } else {
        bgGrad.addColorStop(0, "#f8fafc");
        bgGrad.addColorStop(1, "#e2e8f0");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 障子・格子背景
      if (chapter === 4 && !isGoldenRush) {
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2;
        for (let gx = 40; gx < LANE_X; gx += 48) {
          for (let gy = 50; gy < H - 80; gy += 48) {
            ctx.beginPath();
            ctx.moveTo(gx, gy - 18);
            ctx.lineTo(gx + 18, gy);
            ctx.lineTo(gx, gy + 18);
            ctx.lineTo(gx - 18, gy);
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else {
        const barColor =
          chapter === 3 && !isGoldenRush
            ? "#292524"
            : chapter === 5 || isGoldenRush
            ? "#b45309"
            : "#854d0e";
        ctx.strokeStyle = barColor;
        ctx.lineWidth = chapter === 3 && !isGoldenRush ? 6 : 4;
        for (let gx = 62; gx < LANE_X; gx += 58) {
          ctx.beginPath();
          ctx.moveTo(gx, 16);
          ctx.lineTo(gx, H - 16);
          ctx.stroke();
        }
        for (let gy = 85; gy < H; gy += 74) {
          ctx.beginPath();
          ctx.moveTo(16, gy);
          ctx.lineTo(LANE_X, gy);
          ctx.stroke();
        }
      }

      if (chapter === 5 || isGoldenRush) {
        ctx.save();
        ctx.fillStyle = "rgba(180, 83, 9, 0.16)";
        ctx.font = "44px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("💰", 95, 110);
        ctx.fillText("🐱", 210, 110);
        ctx.fillText("🏯", 152, 290);
        ctx.restore();
      }

      // 左右タップハイライト
      const halfW = LANE_X / 2;
      if (gs.leftPressed) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
        ctx.fillRect(16, 16, halfW - 16, H - 32);
      }
      if (gs.rightPressed) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
        ctx.fillRect(halfW, 16, halfW, H - 32);
      }

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle =
        chapter === 3 && !isGoldenRush
          ? "rgba(254, 243, 199, 0.28)"
          : "rgba(120, 53, 15, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(halfW, 330);
      ctx.lineTo(halfW, H - 20);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle =
        chapter === 3 && !isGoldenRush
          ? "rgba(254, 243, 199, 0.55)"
          : "rgba(120, 53, 15, 0.45)";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("◀ 左半分タップ", 82, 355);
      ctx.fillText("右半分タップ ▶", 224, 355);

      // 雨漏り水たまり
      gs.puddles.forEach((p) => {
        ctx.fillStyle = "rgba(56, 189, 248, 0.42)";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const ripple = (Date.now() / 500) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 - ripple * 0.6})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(
          p.x,
          p.y,
          p.rx * (0.25 + ripple * 0.5),
          p.ry * (0.25 + ripple * 0.5),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      });

      // 破れ穴ギミック
      gs.holes.forEach((h) => {
        const spikes = 10;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const rad = (i * Math.PI) / spikes + h.seed;
          const r = i % 2 === 0 ? h.r + 5 : h.r + 1;
          const px = h.x + Math.cos(rad) * r;
          const py = h.y + Math.sin(rad) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = h.cooldown > 0 ? "#f59e0b" : "#334155";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🌀", h.x, h.y + 3);
      });

      // 🎰 招き猫ボーナススポット描画
      if (gs.bonusSpot.active) {
        const pulse = Math.sin(Date.now() / 110) * 3;
        ctx.save();
        ctx.translate(gs.bonusSpot.x, gs.bonusSpot.y);

        ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
        ctx.beginPath();
        ctx.arc(0, 0, gs.bonusSpot.r + 7 + pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#dc2626";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, gs.bonusSpot.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🎰SLOT", 0, -2);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px sans-serif";
        ctx.fillText("当てろ!", 0, 10);
        ctx.restore();
      }

      // 外枠・レーン壁・右上カーブガイド
      const hasLaneBall = gs.balls.some((b) => b.inLane);
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, W - 24, H - 16);

      ctx.beginPath();
      ctx.moveTo(LANE_X, hasLaneBall ? 102 : 16);
      ctx.lineTo(LANE_X, H - 8);
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(255, 16);
      ctx.lineTo(332, 85);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(16, 405);
      ctx.lineTo(86, 468);
      ctx.moveTo(LANE_X, 405);
      ctx.lineTo(226, 468);
      ctx.stroke();

      // バンパー描画
      gs.bumpers.forEach((bmp) => {
        const scale = 1 + Math.max(0, bmp.hitAnim) * 0.22;
        ctx.save();
        ctx.translate(bmp.x, bmp.y);
        ctx.scale(scale, scale);

        if (bmp.type === "can") {
          ctx.rotate(-0.22);
          const canGrad = ctx.createLinearGradient(-14, -18, 14, 18);
          canGrad.addColorStop(0, "#e2e8f0");
          canGrad.addColorStop(0.5, "#94a3b8");
          canGrad.addColorStop(1, "#475569");
          ctx.fillStyle = canGrad;
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;

          ctx.beginPath();
          ctx.moveTo(-12, -16);
          ctx.lineTo(12, -16);
          ctx.lineTo(13, -5);
          ctx.quadraticCurveTo(5, 0, 13, 6);
          ctx.lineTo(12, 16);
          ctx.lineTo(-12, 16);
          ctx.lineTo(-13, 5);
          ctx.quadraticCurveTo(-6, -1, -13, -7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#cbd5e1";
          ctx.beginPath();
          ctx.ellipse(0, -16, 12, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(2, -16, 4, 1.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#dc2626";
          ctx.fillRect(-10, -4, 20, 8);
          ctx.strokeStyle = "rgba(255,255,255,0.7)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, -11);
          ctx.lineTo(-7, 11);
          ctx.stroke();
        } else if (bmp.type === "chawan") {
          ctx.fillStyle = "#cbd5e1";
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.fillRect(-7, 11, 14, 5);
          ctx.strokeRect(-7, 11, 14, 5);

          const bowlGrad = ctx.createLinearGradient(-18, -10, 18, 12);
          bowlGrad.addColorStop(0, "#ffffff");
          bowlGrad.addColorStop(1, "#bae6fd");
          ctx.fillStyle = bowlGrad;

          ctx.beginPath();
          ctx.moveTo(-19, -8);
          ctx.lineTo(6, -8);
          ctx.lineTo(9, -2);
          ctx.lineTo(13, -5);
          ctx.lineTo(15, 0);
          ctx.lineTo(19, -4);
          ctx.quadraticCurveTo(17, 12, 0, 12);
          ctx.quadraticCurveTo(-17, 12, -19, -8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.quadraticCurveTo(0, 4, 15, 1);
          ctx.stroke();

          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(9, -2);
          ctx.lineTo(5, 4);
          ctx.lineTo(8, 8);
          ctx.stroke();
        } else {
          ctx.rotate(-0.15);
          ctx.fillStyle = "#86efac";
          ctx.strokeStyle = "#14532d";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-19, -8, 38, 22, 3);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#166534";
          ctx.lineWidth = 1;
          for (let ly = 6; ly <= 11; ly += 2.5) {
            ctx.beginPath();
            ctx.moveTo(-18, ly);
            ctx.lineTo(18, ly);
            ctx.stroke();
          }

          ctx.fillStyle = "#dcfce7";
          ctx.strokeStyle = "#15803d";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(-19, -13, 38, 18, 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.2;
          ctx.fillRect(-4, -13, 8, 26);
          ctx.strokeRect(-4, -13, 8, 26);

          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(0, -4, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#14532d";
          ctx.font = "bold 8px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("1万", -11, -2);
          ctx.fillText("1万", 11, -2);
        }
        ctx.restore();
      });

      // 借金取り描画
      gs.collectors.forEach((c) => {
        ctx.save();
        ctx.translate(c.x + c.w / 2, c.y + c.h / 2);

        ctx.fillStyle = "#18181b";
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-26, -6, 52, 18, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(5, -6);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(-1.5, -4, 3, 10);

        ctx.fillStyle = "#fdba74";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-12, -16, 24, 18, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#09090b";
        ctx.fillRect(-12, -18, 24, 5);

        ctx.fillStyle = "#09090b";
        ctx.fillRect(-10, -11, 8, 5);
        ctx.fillRect(2, -11, 8, 5);
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-10, -11, 8, 5);
        ctx.strokeRect(2, -11, 8, 5);
        ctx.beginPath();
        ctx.moveTo(-2, -9);
        ctx.lineTo(2, -9);
        ctx.stroke();

        ctx.fillStyle = "#dc2626";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("💢返せ!", 0, -21);

        ctx.restore();
      });

      // 木製しゃもじフリッパー描画
      const drawShamojiFlipper = (
        px: number,
        py: number,
        angle: number,
        isRight: boolean
      ) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(isRight ? Math.PI + angle : angle);

        const woodGrad = ctx.createLinearGradient(0, -8, 56, 8);
        woodGrad.addColorStop(0, "#d97706");
        woodGrad.addColorStop(0.5, "#f59e0b");
        woodGrad.addColorStop(1, "#fde68a");

        ctx.fillStyle = woodGrad;
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(-4, -4);
        ctx.lineTo(22, -4);
        ctx.quadraticCurveTo(42, -11, 56, -7);
        ctx.quadraticCurveTo(60, 0, 56, 7);
        ctx.quadraticCurveTo(42, 11, 22, 4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "rgba(120, 53, 15, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(26, -2);
        ctx.lineTo(50, -3);
        ctx.moveTo(26, 2);
        ctx.lineTo(50, 3);
        ctx.stroke();

        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      };
      drawShamojiFlipper(88, 470, gs.leftFlipperAngle, false);
      drawShamojiFlipper(224, 470, gs.rightFlipperAngle, true);

      // 発射バネ
      const recoilOffset =
        gs.springRecoilAnim > 0
          ? Math.sin(gs.springRecoilAnim * Math.PI * 6) * 14 * gs.springRecoilAnim
          : 0;
      const springTop = 462 + gs.plungerPower * 52 - recoilOffset;

      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(316, springTop);
      ctx.lineTo(316, 528);
      ctx.stroke();

      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const coils = 7;
      const springHeight = Math.max(8, 528 - springTop);
      for (let i = 0; i <= coils; i++) {
        const sy = springTop + (springHeight / coils) * i;
        const sx = i % 2 === 0 ? 304 : 328;
        if (i === 0) ctx.moveTo(316, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = "#b91c1c";
      ctx.strokeStyle = "#fef2f2";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(302, springTop - 5, 28, 10, 4);
      ctx.fill();
      ctx.stroke();

      if (gs.charging && gs.plungerPower > 0) {
        const gaugeH = 74;
        const gaugeY = 425;
        ctx.fillStyle = "rgba(28, 25, 23, 0.85)";
        ctx.beginPath();
        ctx.roundRect(280, gaugeY, 10, gaugeH, 4);
        ctx.fill();

        const fillH = gaugeH * gs.plungerPower;
        ctx.fillStyle =
          gs.plungerPower > 0.75
            ? "#ef4444"
            : gs.plungerPower > 0.45
            ? "#facc15"
            : "#22c55e";
        ctx.beginPath();
        ctx.roundRect(281, gaugeY + (gaugeH - fillH), 8, fillH, 3);
        ctx.fill();
      }

      const waitingLaneBall = gs.balls.find((b) => b.inLane && !b.active);
      if (waitingLaneBall && !gs.charging) {
        const pulse = Math.sin(Date.now() / 180) * 3;
        ctx.fillStyle = "rgba(220, 38, 38, 0.94)";
        ctx.beginPath();
        ctx.roundRect(230, 404 + pulse, 98, 28, 8);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("↓ 引いて離す", 279, 422 + pulse);
      }

      // パーティクル描画
      gs.particles.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life / 12);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // 全ラムネビー玉＆残像トレイル描画
      const isFeverBall = gs.combo >= 10 || gs.balls.length >= 2;
      gs.balls.forEach((b) => {
        // 光の尾（トレイル）
        b.trail.forEach((pt, idx) => {
          const ratio = (idx + 1) / b.trail.length;
          ctx.fillStyle = isFeverBall
            ? `rgba(250, 204, 21, ${ratio * 0.45})`
            : `rgba(56, 189, 248, ${ratio * 0.35})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, BALL_R * ratio * 0.85, 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.save();
        ctx.translate(b.x, b.y);

        if (isFeverBall) {
          ctx.fillStyle = "rgba(250, 204, 21, 0.45)";
          ctx.beginPath();
          ctx.arc(0, 0, BALL_R + 4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isFeverBall ? "#facc15" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.strokeStyle = isFeverBall ? "#dc2626" : "#fef08a";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-3, -4);
        ctx.quadraticCurveTo(3, 0, -2, 5);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-2.8, -2.8, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // フローティングスコア描画
      gs.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life / 14);
        ctx.font = "900 15px sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // 全消し／大当たりフラッシュ
      if (gs.flashAlpha > 0) {
        ctx.fillStyle = `rgba(254, 240, 138, ${gs.flashAlpha})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();

      animId = requestAnimationFrame(updateAndDraw);
    };

    animId = requestAnimationFrame(updateAndDraw);
    return () => cancelAnimationFrame(animId);
  }, [phase, chapter, highScore, isEndless, handleGoalReached]);

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  // LINEシェア（URL自動付与）
  const shareLine = () => {
    const gameUrl = "https://bin-ball.vercel.app/";
    const text = encodeURIComponent(
      `ボロボロ障子の貧乏ピンボール『びんぼ～る』でハイスコア ${highScore}pt を記録したよ！\n今すぐ遊ぶ👇\n${gameUrl}\n#びんぼーる #SUNミニゲーム`
    );
    window.open(`https://line.me/R/msg/text/?${text}`, "_blank");
  };

  const currentCfg = buildStageConfig(chapter, stage);

  // --- プレイ中はスマホ画面いっぱいのフルスクリーン表示 ---
  if (phase === "playing") {
    return (
      <div className="playing-fullscreen">
        <div className="playing-hud">
          <span>{currentCfg.stageName}</span>
          <span style={{ color: "#fbbf24" }}>
            {score}/{currentCfg.targetScore}pt
          </span>
          {comboDisplay >= 2 && (
            <span style={{ color: "#f87171", fontWeight: 900 }}>
              🔥{comboDisplay}連
            </span>
          )}
          <span>{"🔵".repeat(Math.max(0, ballsLeft))}</span>
          <span style={{ color: "#fb7185" }}>
            {isEndless ? "∞" : `${timeLeft}s`}
          </span>
          {isAdmin && (
            <button
              onClick={() => {
                gameStateRef.current.stageFinished = true;
                sfx.playClear();
                handleStageClearSuccess();
              }}
              style={{
                backgroundColor: "#e11d48",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                padding: "3px 6px",
                fontSize: "10px",
                fontWeight: 800,
              }}
            >
              クリア
            </button>
          )}
          <button
            onClick={toggleMute}
            style={{
              background: "#44403c",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              padding: "3px 6px",
              fontSize: "10px",
              fontWeight: 800,
            }}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>

        {/* 🎉 目標達成／全消しカットインバナー */}
        {bannerCutin && (
          <div
            style={{
              position: "fixed",
              top: "28%",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 60,
              background: "linear-gradient(90deg, #dc2626, #f59e0b, #dc2626)",
              color: "#fff",
              padding: "10px 18px",
              borderRadius: "16px",
              border: "3px solid #fef08a",
              fontSize: "15px",
              fontWeight: 900,
              whiteSpace: "nowrap",
              boxShadow: "0 8px 25px rgba(0,0,0,0.45)",
            }}
          >
            {bannerCutin}
          </div>
        )}

        {/* 🎰 ビンボースロット・オーバーレイ */}
        {slotOpen && (
          <div
            onPointerDown={handleSlotTap}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 70,
              backgroundColor: "rgba(0,0,0,0.72)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "330px",
                background: "linear-gradient(180deg, #fef08a, #f59e0b)",
                border: "4px solid #78350f",
                borderRadius: "24px",
                padding: "18px 14px",
                textAlign: "center",
                boxShadow: "0 12px 32px rgba(0,0,0,0.6)",
              }}
            >
              <div
                style={{
                  display: "inline-block",
                  backgroundColor: "#dc2626",
                  color: "#fff",
                  fontSize: "11px",
                  fontWeight: 900,
                  padding: "3px 12px",
                  borderRadius: "999px",
                  marginBottom: "6px",
                }}
              >
                🎰 ボーナススポット命中！
              </div>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: 900,
                  color: "#451a03",
                  marginBottom: "12px",
                }}
              >
                ビンボースロット発動！
              </div>

              {/* 3リール表示 */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "8px",
                  backgroundColor: "#451a03",
                  padding: "10px",
                  borderRadius: "16px",
                  marginBottom: "12px",
                }}
              >
                {slotReels.map((sym, idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: slotStopped[idx] ? "#ffffff" : "#fef3c7",
                      borderRadius: "12px",
                      height: "76px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "40px",
                      border: slotStopped[idx]
                        ? "3px solid #dc2626"
                        : "3px solid #d97706",
                    }}
                  >
                    {sym}
                  </div>
                ))}
              </div>

              {slotResultMsg ? (
                <div
                  style={{
                    backgroundColor: "#dc2626",
                    color: "#fef08a",
                    padding: "10px",
                    borderRadius: "12px",
                    fontSize: "14px",
                    fontWeight: 900,
                  }}
                >
                  {slotResultMsg}
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: "#15803d",
                    color: "#fff",
                    padding: "12px",
                    borderRadius: "14px",
                    fontSize: "15px",
                    fontWeight: 900,
                    boxShadow: "0 4px 0 #14532d",
                  }}
                >
                  👇 画面タップでリールを止めろ！
                </div>
              )}

              <div
                style={{
                  marginTop: "10px",
                  fontSize: "10px",
                  fontWeight: 800,
                  color: "#451a03",
                }}
              >
                7️⃣×3：玉10個降下 ／ 💵×3：玉6個降下 ／ 🍙×3：残機回復
              </div>
            </div>
          </div>
        )}

        {toastMsg && (
          <div
            style={{
              position: "fixed",
              top: "44px",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 50,
              backgroundColor: "#e11d48",
              color: "#fff",
              padding: "5px 12px",
              borderRadius: "999px",
              fontSize: "11px",
              fontWeight: 800,
              whiteSpace: "nowrap",
            }}
          >
            {toastMsg}
          </div>
        )}

        <div className="playing-canvas-box">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
          />
        </div>
      </div>
    );
  }

  // --- タイトル・イントロ・リザルト画面 ---
  return (
    <div className="page-wrap">
      <div className="console-bezel">
        <div className="console-top-bar">
          <span>
            {currentCfg.chapterTitle}（{currentCfg.mode === "target" ? "達成で即クリア！" : "サバイバル！"}）
          </span>
          <span>🥫🍚🕶️💵</span>
        </div>

        <div className="console-screen">
          <div className="screen-header">
            <div className="game-title-row">
              <span style={{ fontSize: "24px" }}>🏮</span>
              <h1 className="game-title">びんぼ～る</h1>
            </div>
            <span className="stage-badge">{currentCfg.stageName}</span>
          </div>

          {toastMsg && (
            <div
              style={{
                backgroundColor: "#e11d48",
                color: "#fff",
                textAlign: "center",
                padding: "6px 12px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 800,
              }}
            >
              {toastMsg}
            </div>
          )}

          {phase === "title" && (
            <>
              <div className="hero-card">
                <ProtagonistIllustration mood="poor" />

                <div className="prologue-title">
                  📖 プロローグ 〜貧乏からの大逆転〜
                </div>
                <p className="prologue-text">
                  破れ障子の四畳半から雨漏りアパート、借金取り、質屋の蔵を経て、
                  <br />
                  🎰スロット大当たりで目指せ札束風呂の成金御殿！
                </p>
              </div>

              <div className="chapter-strip">
                <div className="chapter-item">
                  <span className="chapter-icon">🏚️</span>
                  <span>1.四畳半</span>
                </div>
                <div className="chapter-item">
                  <span className="chapter-icon">💧</span>
                  <span>2.雨漏り</span>
                </div>
                <div className="chapter-item">
                  <span className="chapter-icon">🕶️</span>
                  <span>3.借金取り</span>
                </div>
                <div className="chapter-item">
                  <span className="chapter-icon">🏯</span>
                  <span>4.質屋の蔵</span>
                </div>
                <div className="chapter-item">
                  <span className="chapter-icon">💵</span>
                  <span>5.成金御殿</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setupStage(1, 1, false);
                  setPhase("stage_intro");
                }}
                className="btn-primary"
              >
                挑戦をスタートする！ →
              </button>

              {clearedMax >= 25 && (
                <button
                  onClick={() => {
                    setupStage(5, 5, true);
                    setPhase("playing");
                  }}
                  className="btn-sub"
                  style={{ backgroundColor: "#f3e8ff", borderColor: "#9333ea", color: "#6b21a8" }}
                >
                  ♾️ エンドレスモード（ライフ3制）
                </button>
              )}

              <button onClick={shareLine} className="btn-line">
                💬 LINEで友達にシェアする
              </button>

              <div className="mini-tools">
                <span className="mini-pill">🏆 最高 {highScore}pt</span>
                <button onClick={toggleMute} className="mini-pill">
                  {muted ? "🔇 消音" : "🔊 音ON"}
                </button>
                <Link href="/guide" className="mini-pill">
                  📖 遊び方・図鑑
                </Link>
              </div>

              {isAdmin && (
                <div
                  style={{
                    backgroundColor: "#ffe4e6",
                    border: "1.5px solid #e11d48",
                    borderRadius: "12px",
                    padding: "10px",
                    fontSize: "11px",
                  }}
                >
                  <div style={{ fontWeight: 800, color: "#be123c", marginBottom: "6px" }}>
                    🔧 管理者デバッグ（すーさん専用）
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "4px", marginBottom: "6px" }}>
                    {[1, 2, 3, 4, 5].map((ch) => (
                      <button
                        key={ch}
                        onClick={() => {
                          setupStage(ch, 1, false);
                          setPhase("stage_intro");
                        }}
                        style={{
                          padding: "6px 0",
                          backgroundColor: "#e11d48",
                          color: "#fff",
                          border: "none",
                          borderRadius: "6px",
                          fontWeight: 800,
                        }}
                      >
                        {ch}章
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setClearedMax(25);
                      localStorage.setItem("binball_cleared_max", "25");
                      showToast("全章解放＆エンドレス解禁！");
                    }}
                    style={{
                      width: "100%",
                      padding: "6px",
                      backgroundColor: "#b45309",
                      color: "#fff",
                      border: "none",
                      borderRadius: "6px",
                      fontWeight: 800,
                    }}
                  >
                    全章クリア済みにする
                  </button>
                </div>
              )}
            </>
          )}

          {phase === "stage_intro" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", textAlign: "center" }}>
              <div className="hero-card">
                <div className="prologue-title">{currentCfg.chapterTitle}</div>
                <div style={{ fontSize: "22px", fontWeight: 900, color: "#292524" }}>
                  {currentCfg.stageName}
                </div>
                <p className="prologue-text">
                  ルール：
                  <strong style={{ color: "#b45309" }}>
                    {currentCfg.mode === "target"
                      ? "目標スコア到達で即クリア！"
                      : "0秒まで目標スコア維持サバイバル！"}
                  </strong>
                  <br />
                  目標スコア：<strong style={{ color: "#059669" }}>{currentCfg.targetScore} pt</strong> ／ 制限時間：<strong>{currentCfg.timeLimit} 秒</strong>
                </p>
              </div>
              <button onClick={() => setPhase("playing")} className="btn-primary">
                ゲームスタート！ →
              </button>
              <button onClick={() => setPhase("title")} className="btn-sub">
                タイトルへ戻る
              </button>
            </div>
          )}

          {phase === "stage_clear" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", textAlign: "center" }}>
              <div className="hero-card">
                <ProtagonistIllustration mood="rich" />
                <div style={{ fontSize: "24px", fontWeight: 900, color: "#b45309" }}>
                  🎉 ステージクリア！
                </div>
                <p className="prologue-text">
                  獲得スコア：<strong>{score} pt</strong>
                </p>
              </div>
              <button
                onClick={() => {
                  const nextSt = stage < 5 ? stage + 1 : 1;
                  const nextCh = stage < 5 ? chapter : chapter + 1;
                  setupStage(nextCh, nextSt, false);
                  setPhase("stage_intro");
                }}
                className="btn-primary"
              >
                次のステージへ進む →
              </button>
              <button onClick={shareLine} className="btn-line">
                💬 LINEで友達にシェアする
              </button>
            </div>
          )}

          {phase === "game_over" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", textAlign: "center" }}>
              <div className="hero-card">
                <ProtagonistIllustration mood="panic" />
                <div style={{ fontSize: "22px", fontWeight: 900, color: "#e11d48" }}>
                  💸 破産！ゲームオーバー
                </div>
                <p className="prologue-text">
                  獲得スコア：<strong>{score} pt</strong>
                </p>
              </div>
              <button
                onClick={() => {
                  setupStage(chapter, stage, isEndless);
                  setPhase("playing");
                }}
                className="btn-primary"
              >
                もう一度挑戦する！ →
              </button>
              <button onClick={shareLine} className="btn-line">
                💬 LINEで友達にシェアする
              </button>
              <button onClick={() => setPhase("title")} className="btn-sub">
                タイトルへ戻る
              </button>
            </div>
          )}

          {phase === "epilogue" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", textAlign: "center" }}>
              <div className="hero-card">
                <ProtagonistIllustration mood="rich" />
                <div style={{ fontSize: "22px", fontWeight: 900, color: "#b45309" }}>
                  👑 祝・全章制覇！大富豪誕生！
                </div>
                <p className="prologue-text">
                  ボロボロ障子から始まった貧乏生活は、ついに成金御殿の分厚い札束を制覇して大逆転！
                  <br />
                  エンドレスモードが解放されたで！
                </p>
              </div>
              <button onClick={shareLine} className="btn-line">
                💬 LINEで友達にシェアする
              </button>
              <button onClick={() => setPhase("title")} className="btn-primary">
                タイトルへ戻る（エンドレス解放）
              </button>
            </div>
          )}
        </div>

        <div className="console-bottom-deco">
          <span>🏚️</span>
          <span>🥫</span>
          <span>🍚</span>
          <span>🕶️</span>
          <span>💵</span>
        </div>
      </div>

      <div
        id="ad-banner-slot"
        className="ad-slot-box"
        style={{
          minHeight: "54px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <iframe
          title="admax-banner"
          srcDoc={`<!DOCTYPE html><html><body style="margin:0;padding:0;display:flex;justify-content:center;align-items:center;background:#ffffff;"><script src="https://adm.shinobi.jp/s/3cd1205cf0c5a1d17195c614c7fc7925"></script></body></html>`}
          style={{
            width: "320px",
            height: "50px",
            border: "none",
            overflow: "hidden",
          }}
          scrolling="no"
        />
      </div>

      <a
        href="https://sun-minigames.vercel.app/"
        className="series-bar"
      >
        <span>🎮 SUN ミニゲーム広場</span>
        <span style={{ color: "#15803d" }}>他のゲームも遊ぶ →</span>
      </a>

      <div className="footer-links">
        <Link href="/guide">遊び方・図鑑</Link>
        <Link href="/privacy">運営者情報・プライバシーポリシー</Link>
        <span>© SUN</span>
      </div>
    </div>
  );
}
