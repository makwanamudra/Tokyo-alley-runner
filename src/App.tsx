import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BREAK_LOCATIONS, getBreakLocation } from './game/breakLocations';
import { YokochoGameEngine } from './game/gameEngine';
import type { CameraPreset, HudSnapshot } from './game/types';

function formatTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  distance: 0,
  shards: 0,
  highScore: 0,
  speed: 10.6,
  cameraPreset: 'side',
  countdownValue: 3,
  muted: false,
  isNewBest: false,
  activeBreakId: BREAK_LOCATIONS[0].id,
  breakTimerRemaining: BREAK_LOCATIONS[0].durationSeconds,
  chefLine: '',
  chefBubbleScreen: { x: 0, y: 0, visible: false },
  bowlReady: false,
};

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'side', label: 'Side' },
  { id: 'chase', label: 'Chase' },
  { id: 'top', label: 'Top-Down' },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<YokochoGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [typedLength, setTypedLength] = useState(0);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const engine = new YokochoGameEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Gentle crisp typewriter reveal for floating chef speech bubbles (no voiceover)
  useEffect(() => {
    if (hud.phase !== 'break_room' || !hud.chefLine) {
      setTypedLength(0);
      return;
    }
    setTypedLength(0);
    const id = window.setInterval(() => {
      setTypedLength((prev) => {
        if (prev >= hud.chefLine.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [hud.phase, hud.chefLine]);

  const activeShop = getBreakLocation(hud.activeBreakId);
  const currentScore = hud.distance + hud.shards * 5;
  const visibleChefText = hud.chefLine.slice(0, typedLength);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#08121b] text-slate-100">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top minimal retro-futuristic HUD (hidden during wormhole rush and inside break room) */}
      {(hud.phase === 'playing' ||
        hud.phase === 'paused' ||
        hud.phase === 'countdown' ||
        hud.phase === 'gameover') && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-[#08121b]/82 px-4 py-2.5 border border-slate-700/60">
            <div>
              <div className="text-[11px] font-medium tracking-wider text-slate-400">
                Distance
              </div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-amber-400">
                {hud.distance}
                <span className="ml-0.5 text-xs font-medium text-amber-200/80">m</span>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-700/70" aria-hidden="true" />

            <div>
              <div className="text-[11px] font-medium tracking-wider text-slate-400">
                Shards
              </div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-teal-300">
                {hud.shards}
              </div>
            </div>

            <div className="hidden sm:block h-7 w-px bg-slate-700/70" aria-hidden="true" />

            <div className="hidden sm:block">
              <div className="text-[11px] font-medium tracking-wider text-slate-400">
                Best
              </div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-slate-100">
                {hud.highScore}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#08121b]/82 border border-slate-700/60 text-slate-200 hover:border-amber-400/70 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>

            {(hud.phase === 'playing' || hud.phase === 'paused') && (
              <button
                type="button"
                onClick={() =>
                  hud.phase === 'playing'
                    ? engineRef.current?.pauseGame()
                    : engineRef.current?.resumeGame()
                }
                aria-label={hud.phase === 'playing' ? 'Pause game' : 'Resume game'}
                className="flex h-11 items-center gap-2 rounded-lg bg-[#08121b]/85 px-4 border border-slate-700/60 text-sm font-semibold text-slate-100 hover:border-amber-400/80 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hud.phase === 'playing' ? (
                  <>
                    <Pause className="h-4 w-4 text-amber-400" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 text-amber-400" />
                    <span>Resume</span>
                  </>
                )}
              </button>
            )}
          </div>
        </header>
      )}

      {/* Title Screen overlay (centered cleanly over live rainy Neon Ramen Shop diorama) */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 py-10">
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#08121b]/80 border border-slate-700/60 text-slate-200 hover:border-amber-400/70 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          <div className="flex flex-col items-center text-center">
            <p className="text-xs font-medium tracking-[0.26em] text-amber-300/95 mb-2 drop-shadow">
              ネオン屋台 · Rainy Back-Alley Runner
            </p>
            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              Yokocho Run
            </h1>
            <p className="mt-3 max-w-md text-sm sm:text-base text-slate-200/92 drop-shadow">
              Jump, slide, and collect glowing shards through wet midnight lanes. Pause anytime to orbit the diorama or slip inside the Neon Ramen Shop.
            </p>

            <button
              type="button"
              onClick={() => engineRef.current?.startRun()}
              className="pointer-events-auto mt-7 flex items-center gap-2.5 rounded-lg bg-amber-500 px-8 py-3.5 font-display text-lg font-bold text-[#140c06] shadow-[0_10px_32px_rgba(245,158,11,0.38)] hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Start Run</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-200/85 bg-[#08121b]/75 px-4 py-2 rounded-lg border border-slate-700/50">
            <span>Space / ↑ Jump (×2)</span>
            <span aria-hidden="true">·</span>
            <span>S / ↓ Slide</span>
            <span aria-hidden="true">·</span>
            <span>P / Esc Pause &amp; Orbit</span>
            {hud.highScore > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-mono-num">Best {hud.highScore}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile / Touch controls during active gameplay */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex items-center justify-between px-5 sm:hidden">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.triggerSlide();
            }}
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-xl bg-[#08121b]/82 border border-teal-400/50 text-teal-200 active:bg-teal-500/30"
            aria-label="Slide"
          >
            <ArrowDown className="h-7 w-7" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.triggerJump();
            }}
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-xl bg-[#08121b]/82 border border-amber-400/60 text-amber-300 active:bg-amber-500/30"
            aria-label="Jump"
          >
            <ArrowUp className="h-7 w-7" />
          </button>
        </div>
      )}

      {/* Pause Mode Bottom Dock: Seamless Spherical Orbit stays 100% open across the center viewport */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center gap-2.5 px-4">
          <div className="text-xs font-medium text-slate-200 bg-[#08121b]/82 px-3.5 py-1.5 rounded-lg border border-slate-700/60">
            Drag anywhere to orbit the 3D alley · Scroll to zoom
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-xl bg-[#08121b]/92 px-3.5 py-3 border border-slate-700/75 shadow-[0_14px_40px_rgba(0,0,0,0.55)] max-w-[94vw]">
            {/* 3 Quick Camera Presets */}
            <div className="flex items-center gap-1 rounded-lg bg-[#0d1c28] p-1 border border-slate-700/60">
              {CAMERA_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => engineRef.current?.setCameraPreset(opt.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.cameraPreset === opt.id
                      ? 'bg-amber-500 text-[#140c06]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="hidden sm:block h-7 w-px bg-slate-700/70" aria-hidden="true" />

            {/* Prominent "Take a Break" button leading into the wormhole -> Neon Ramen Shop */}
            <button
              type="button"
              onClick={() => engineRef.current?.enterBreakRoom(BREAK_LOCATIONS[0].id)}
              className="flex items-center gap-2 rounded-lg bg-[#dc3528] hover:bg-[#e54336] px-5 py-2.5 text-sm font-bold text-amber-50 shadow-[0_6px_22px_rgba(220,53,40,0.42)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Coffee className="h-4 w-4 text-amber-200" />
              <span>Take a Break</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.resumeGame()}
              className="flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-white px-5 py-2.5 text-sm font-bold text-[#0b1622] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Resume</span>
            </button>
          </div>
        </div>
      )}

      {/* 3-2-1 Resume Countdown */}
      {hud.phase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="font-display text-8xl sm:text-9xl font-bold text-amber-300 drop-shadow-[0_10px_36px_rgba(245,158,11,0.65)]">
            {hud.countdownValue}
          </div>
        </div>
      )}

      {/* Wormhole Transition Banner */}
      {(hud.phase === 'wormhole_in' || hud.phase === 'wormhole_out') && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="text-center px-6 py-3 rounded-lg bg-[#08121b]/60 border border-amber-400/35">
            <p className="font-display text-lg sm:text-xl font-semibold tracking-wide text-amber-200">
              {hud.phase === 'wormhole_in'
                ? `Stepping into ${activeShop.name}...`
                : 'Returning to the rainy alley...'}
            </p>
          </div>
        </div>
      )}

      {/* Cozy Neon Ramen Shop Interior UI: Crisp floating speech bubble above Chef NPC + Quick-Choice Replies + Ambient Timer */}
      {hud.phase === 'break_room' && (
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Top-left quiet shop label & ambient break timer */}
          <div className="absolute top-4 left-5 sm:top-5 sm:left-7 flex items-center gap-3 rounded-lg bg-[#1d0e09]/88 px-4 py-2 border border-amber-500/35">
            <div>
              <div className="text-sm font-bold text-amber-200 leading-tight">
                {activeShop.name}
              </div>
              <div className="text-[11px] text-amber-100/70">
                {activeShop.japaneseName} · {activeShop.drinkName}
              </div>
            </div>
            <div className="h-6 w-px bg-amber-500/30" aria-hidden="true" />
            <div className="font-mono-num text-base font-bold text-amber-400">
              {formatTimer(hud.breakTimerRemaining)}
            </div>
          </div>

          <div className="pointer-events-auto absolute top-4 right-5 sm:top-5 sm:right-7">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#1d0e09]/88 border border-amber-500/35 text-amber-100 hover:border-amber-400 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>

          {/* Floating Speech Bubble anchored right above Chef Kenji's head */}
          {hud.chefBubbleScreen.visible && (
            <div
              className="speech-bubble-tail absolute w-[min(340px,88vw)] -translate-x-1/2 -translate-y-full rounded-2xl bg-[#fff8ec]/96 px-5 py-3.5 text-[#2c150c] border-2 border-amber-500/55 shadow-[0_14px_38px_rgba(0,0,0,0.45)]"
              style={{
                left: `${hud.chefBubbleScreen.x}px`,
                top: `${Math.max(175, hud.chefBubbleScreen.y - 16)}px`,
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold tracking-wide text-[#b83222]">
                  {activeShop.npcName}
                </span>
                <span className="text-[11px] text-[#7c4d3a]">{activeShop.npcRole}</span>
              </div>
              <p className="text-[14px] leading-relaxed font-medium text-[#2c150c] min-h-[2.8em]">
                {visibleChefText}
              </p>
            </div>
          )}

          {/* Bottom conversation choice dock + Return to Alley action */}
          <div className="pointer-events-auto absolute inset-x-0 bottom-5 flex flex-col items-center gap-3 px-4">
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl">
              {activeShop.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => engineRef.current?.chooseBreakDialogue(choice.category)}
                  className="rounded-lg bg-[#2a140d]/92 hover:bg-[#3c1d13] px-4 py-2.5 text-sm font-medium text-amber-50 border border-amber-400/45 hover:border-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {choice.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.leaveBreakRoom()}
              className="flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-3 text-sm font-bold text-[#1d0e06] shadow-[0_8px_28px_rgba(245,158,11,0.38)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Back to Alley (Time to go!)</span>
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.phase === 'gameover' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center px-5">
          <div className="w-full max-w-sm rounded-2xl bg-[#08121b]/94 p-7 text-center border border-slate-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
            <p className="text-xs font-medium tracking-[0.22em] text-amber-400 mb-1.5">
              {hud.isNewBest ? 'New Alley Record' : 'Run Ended'}
            </p>
            <h2 className="font-display text-3xl font-bold text-white">
              Caught in the Rain
            </h2>

            <div className="mt-6 grid grid-cols-3 gap-3 border-y border-slate-800 py-4">
              <div>
                <div className="text-[11px] text-slate-400">Distance</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">{hud.distance}m</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Shards</div>
                <div className="font-mono-num text-lg font-bold text-teal-300">{hud.shards}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono-num text-lg font-bold text-white">{currentScore}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startRun()}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-3 font-display text-base font-bold text-[#140c06] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Run Again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
