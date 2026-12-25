import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AlleyWorld } from './alleyWorld';
import {
  buildDataShard,
  buildObstacle,
  type ObstacleInstance,
  type ObstacleKind,
  type ShardInstance,
} from './assets';
import { AlleyAudio } from './audio';
import { getBreakLocation } from './breakLocations';
import { RamenInteriorWorld } from './ramenInterior';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type { CameraPreset, DialogueCategory, GamePhase, HudSnapshot } from './types';
import { WormholeScene } from './wormholeEffect';

const HIGH_SCORE_KEY = 'yokocho_run_high_score_v1';

interface SphericalAngles {
  theta: number; // horizontal angle around runner (0 = +X, PI/2 = +Z side view)
  phi: number; // elevation angle from +Y zenith
  radius: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

const CAMERA_PRESETS: Record<CameraPreset, SphericalAngles> = {
  // Chrome Dino inspired side view with subtle 3/4 peek into the Neon Ramen Shop
  side: {
    theta: Math.PI / 2 - 0.14,
    phi: 1.38,
    radius: 10.8,
    targetX: 2.0,
    targetY: 1.55,
    targetZ: -0.5,
    fov: 46,
  },
  // Over-the-shoulder chase view down the rainy alley
  chase: {
    theta: Math.PI + 0.08,
    phi: 1.24,
    radius: 7.4,
    targetX: 3.4,
    targetY: 1.65,
    targetZ: -0.2,
    fov: 54,
  },
  // High diorama top-down overview showing glowing warning strips & neon pools
  top: {
    theta: Math.PI / 2 + 0.12,
    phi: 0.36,
    radius: 14.5,
    targetX: 1.8,
    targetY: 0.6,
    targetZ: -0.6,
    fov: 50,
  },
};

// Reusable math temporaries (zero per-frame GC allocations)
const _projVec = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class YokochoGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextures;
  private envMap: THREE.Texture;

  private alleyWorld: AlleyWorld;
  private interiorWorld: RamenInteriorWorld;
  private wormholeScene: WormholeScene;
  private alleyCamera: THREE.PerspectiveCamera;
  private interiorCamera: THREE.PerspectiveCamera;
  public readonly audio = new AlleyAudio();

  // Game state
  private phase: GamePhase = 'title';
  private distance = 0;
  private shards = 0;
  private highScore = 0;
  private isNewBest = false;
  private speed = 10.5;
  private runTime = 0;

  // Player physics
  private playerY = 0;
  private playerVy = 0;
  private jumpsUsed = 0;
  private isSliding = false;
  private slideTimer = 0;
  private doubleJumpSpin = 0;
  private shakeTimer = 0;
  private hitPauseTimer = 0;

  // Entities
  private obstacles: ObstacleInstance[] = [];
  private shardItems: ShardInstance[] = [];
  private spawnObstacleTimer = 1.6;
  private spawnShardTimer = 1.1;

  // Camera state (damped spherical orbit around runner)
  private cameraPreset: CameraPreset = 'side';
  private orbitTarget: SphericalAngles = { ...CAMERA_PRESETS.side };
  private orbitCurrent: SphericalAngles = { ...CAMERA_PRESETS.side };
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchStartY = 0;
  private touchStartX = 0;

  // Countdown & Wormhole
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private wormholeTimer = 0;
  private readonly wormholeDuration = 1.5;

  // Break room state
  private activeBreakId = 'neon-ramen';
  private breakTimerRemaining = 170;
  private chefLine = '';
  private lastChefCategoryIndex: Record<string, number> = {};

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = 0;
  private lastHudEmitMs = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      this.highScore = 0;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Zero-dependency procedural studio environment map for crisp metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.alleyCamera = new THREE.PerspectiveCamera(46, width / height, 0.15, 160);
    this.interiorCamera = new THREE.PerspectiveCamera(50, width / height, 0.1, 40);
    this.interiorCamera.position.set(0.05, 1.78, 2.02);
    this.interiorCamera.lookAt(0.05, 1.48, -0.95);

    this.alleyWorld = new AlleyWorld(this.textures, this.envMap);
    this.interiorWorld = new RamenInteriorWorld(this.textures, this.envMap);
    this.wormholeScene = new WormholeScene();
    this.wormholeScene.setAspect(width / height);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.alleyWorld.scene, this.alleyCamera);
      this.renderer.compile(this.interiorWorld.scene, this.interiorCamera);

      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.alleyWorld.scene, this.alleyCamera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.28, // subtle moody neon halo
        0.42, // tight glow radius
        0.9, // only brightest neon accents bloom
      );
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      this.composer = composer;
      this.renderPass = renderPass;
      this.bloomPass = bloomPass;
    }

    this.applyCameraImmediately();
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Start loop
    this.lastFrameMs = performance.now();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.handleKeyDown);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextRestored = (): void => {
    this.lastFrameMs = performance.now();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    this.alleyCamera.aspect = aspect;
    this.alleyCamera.updateProjectionMatrix();
    this.interiorCamera.aspect = aspect;
    this.interiorCamera.updateProjectionMatrix();
    this.wormholeScene.setAspect(aspect);
    this.renderer.setSize(width, height);
    if (this.composer && this.bloomPass) {
      this.composer.setSize(width, height);
      this.bloomPass.resolution.set(width, height);
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      } else if (this.phase === 'break_room') {
        this.leaveBreakRoom();
      }
      return;
    }

    if (this.phase === 'title') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        this.startRun();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
        this.startRun();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        this.triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        this.triggerSlide();
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;

    if (this.phase === 'paused') {
      this.isDragging = true;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase === 'paused' && this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.orbitTarget.theta -= dx * 0.0085;
      this.orbitTarget.phi = THREE.MathUtils.clamp(this.orbitTarget.phi - dy * 0.0065, 0.22, 1.48);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.phase === 'playing' && e.pointerType === 'touch') {
      const dy = e.clientY - this.touchStartY;
      const dx = e.clientX - this.touchStartX;
      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) {
        if (dy < 0) this.triggerJump();
        else this.triggerSlide();
      }
    }
    this.isDragging = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'paused') return;
    e.preventDefault();
    this.orbitTarget.radius = THREE.MathUtils.clamp(this.orbitTarget.radius + e.deltaY * 0.008, 4.8, 19.5);
  };

  // --- Public Controls for UI ---

  public startRun(): void {
    this.audio.unlock();
    this.clearDynamicEntities();
    this.distance = 0;
    this.shards = 0;
    this.isNewBest = false;
    this.speed = 10.6;
    this.runTime = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.jumpsUsed = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.doubleJumpSpin = 0;
    this.shakeTimer = 0;
    this.hitPauseTimer = 0;
    this.spawnObstacleTimer = 1.65;
    this.spawnShardTimer = 0.85;
    this.alleyWorld.reset();
    this.setCameraPreset('side');
    this.phase = 'playing';
    this.audio.setAmbience('alley');
    this.emitHud(true);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.jumpsUsed < 2) {
      const isDouble = this.jumpsUsed === 1;
      this.playerVy = isDouble ? 11.4 : 12.6;
      this.jumpsUsed += 1;
      this.isSliding = false;
      this.slideTimer = 0;
      if (isDouble) {
        this.doubleJumpSpin = Math.PI * 2;
      }
      this.audio.playJump(isDouble);
    }
  }

  public triggerSlide(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.playerY > 0.08) {
      // Fast-fall straight into a slide
      this.playerVy = Math.min(this.playerVy, -19);
    }
    this.isSliding = true;
    this.slideTimer = 0.62;
    this.audio.playSlide();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.audio.setAmbience('paused');
    // Keep camera smoothly centered where it currently is so user can immediately orbit
    this.orbitTarget = { ...this.orbitCurrent };
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    // Smoothly return camera to default Side View for crisp gameplay readability
    this.setCameraPreset('side');
    this.phase = 'countdown';
    this.countdownTimer = 2.99;
    this.lastCountdownInt = 4;
    this.audio.setAmbience('alley');
    this.emitHud(true);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
    this.orbitTarget = { ...CAMERA_PRESETS[preset] };
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public enterBreakRoom(locationId = 'neon-ramen'): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.activeBreakId = locationId;
    const loc = getBreakLocation(locationId);
    this.breakTimerRemaining = loc.durationSeconds;
    this.chefLine = this.pickDialogueLine('greeting');
    this.wormholeTimer = 0;
    this.phase = 'wormhole_in';
    this.audio.playWormhole(false);
    this.emitHud(true);
  }

  public leaveBreakRoom(): void {
    if (this.phase !== 'break_room') return;
    this.audio.unlock();
    this.wormholeTimer = 0;
    this.phase = 'wormhole_out';
    this.audio.playWormhole(true);
    this.emitHud(true);
  }

  public chooseBreakDialogue(category: Exclude<DialogueCategory, 'greeting' | 'idle'>): void {
    this.audio.unlock();
    this.audio.playChoice();
    this.chefLine = this.pickDialogueLine(category);
    this.interiorWorld.triggerCheer();
    this.emitHud(true);
  }

  private pickDialogueLine(category: DialogueCategory): string {
    const loc = getBreakLocation(this.activeBreakId);
    const pool = loc.dialogueLines[category];
    const key = `${this.activeBreakId}:${category}`;
    const last = this.lastChefCategoryIndex[key] ?? -1;
    let next = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && next === last) {
      next = (next + 1) % pool.length;
    }
    this.lastChefCategoryIndex[key] = next;
    return pool[next];
  }

  // --- Entity Spawning & Collision ---

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) {
      this.alleyWorld.dynamicRoot.remove(o.group);
    }
    this.obstacles = [];
    for (const s of this.shardItems) {
      this.alleyWorld.dynamicRoot.remove(s.group);
    }
    this.shardItems = [];
  }

  private spawnObstacle(): void {
    const pool: ObstacleKind[] =
      this.distance < 35
        ? ['crates', 'barrier', 'cable']
        : ['crates', 'barrier', 'cable', 'awning_beam', 'drone'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const obs = buildObstacle(this.textures, kind);
    obs.x = 24;
    obs.group.position.set(obs.x, obs.baseY, 0);
    this.alleyWorld.dynamicRoot.add(obs.group);
    this.obstacles.push(obs);

    // Pair a rewarding line of shards with jump/slide obstacles
    if (kind === 'crates' || kind === 'barrier') {
      this.spawnShardArc(obs.x, 2.35, 3);
    } else if (kind === 'cable' || kind === 'awning_beam' || kind === 'drone') {
      this.spawnShardArc(obs.x, 0.72, 2);
    }
  }

  private spawnShardArc(centerX: number, peakY: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const shard = buildDataShard(this.textures);
      const offset = (i - (count - 1) / 2) * 1.45;
      const arch = count === 3 ? (1 - Math.abs(i - 1) * 0.4) : 1;
      shard.x = centerX + offset;
      shard.y = peakY * arch;
      shard.group.position.set(shard.x, shard.y, 0);
      this.alleyWorld.dynamicRoot.add(shard.group);
      this.shardItems.push(shard);
    }
  }

  private spawnStandaloneShards(): void {
    const y = Math.random() < 0.55 ? 1.1 : 2.25;
    this.spawnShardArc(25, y, 2 + (Math.random() < 0.4 ? 1 : 0));
  }

  // --- Loop ---

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => this.tick(), 80);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterSoftwareDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    this.update(dt);
    this.render();

    if (now - this.lastHudEmitMs > 60 || this.phase === 'wormhole_in' || this.phase === 'wormhole_out') {
      this.emitHud(false);
      this.lastHudEmitMs = now;
    }

    if (this.isSoftwareGl) {
      this.afterSoftwareDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private update(dt: number): void {
    if (this.phase === 'title') {
      // Lively atmospheric attract mode on the title screen
      this.alleyWorld.updateEnvironment(dt, 4.2, true);
      this.animateRunnerIdle(dt * 1.4);
      this.updateAlleyCamera(dt, false);
      return;
    }

    if (this.phase === 'playing') {
      if (this.hitPauseTimer > 0) {
        this.hitPauseTimer -= dt;
        return;
      }

      this.runTime += dt;
      // Gradual satisfying speed ramp
      this.speed = Math.min(22.5, 10.6 + this.distance * 0.0155);
      this.distance += this.speed * dt * 0.65;

      this.alleyWorld.updateEnvironment(dt, this.speed, true);
      this.updatePlayerPhysics(dt);
      this.animateRunnerRun(dt);
      this.updateEntities(dt);
      this.updateAlleyCamera(dt, true);
      return;
    }

    if (this.phase === 'paused') {
      // Freeze exact gameplay state! Only smoothly damp the spherical orbit camera
      this.updateAlleyCamera(dt, false);
      return;
    }

    if (this.phase === 'countdown') {
      this.updateAlleyCamera(dt, false);
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num < this.lastCountdownInt && num >= 1) {
        this.lastCountdownInt = num;
        this.audio.playTick(num === 1);
        this.emitHud(true);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.emitHud(true);
      }
      return;
    }

    if (this.phase === 'wormhole_in' || this.phase === 'wormhole_out') {
      const entering = this.phase === 'wormhole_in';
      this.wormholeTimer += dt;
      const progress = Math.min(1, this.wormholeTimer / this.wormholeDuration);
      this.wormholeScene.update(dt, progress, !entering);

      if (progress >= 1) {
        if (entering) {
          this.phase = 'break_room';
          this.interiorWorld.onEnterShop();
          this.audio.setAmbience('interior');
          this.audio.playBowlSlide();
        } else {
          // Return straight back to exact paused alley moment with 3-2-1 countdown
          this.setCameraPreset('side');
          this.phase = 'countdown';
          this.countdownTimer = 2.99;
          this.lastCountdownInt = 4;
          this.audio.setAmbience('alley');
        }
        this.emitHud(true);
      }
      return;
    }

    if (this.phase === 'break_room') {
      this.interiorWorld.update(dt);
      // Gentle cozy camera breathe inside the ramen shop
      const t = performance.now() * 0.0005;
      this.interiorCamera.position.x = 0.05 + Math.sin(t) * 0.09;
      this.interiorCamera.position.y = 1.76 + Math.cos(t * 0.8) * 0.04;
      this.interiorCamera.lookAt(0.05, 1.5, -0.95);

      if (this.breakTimerRemaining > 0) {
        this.breakTimerRemaining = Math.max(0, this.breakTimerRemaining - dt);
        if (this.breakTimerRemaining === 0) {
          this.chefLine = 'Timer is up—broth bowl is spotless. Ready to hit the rain when you are!';
          this.emitHud(true);
        }
      }
      return;
    }

    if (this.phase === 'gameover') {
      this.alleyWorld.updateEnvironment(dt, 0, true);
      if (this.shakeTimer > 0) this.shakeTimer -= dt;
      this.updateAlleyCamera(dt, true);
    }
  }

  private updatePlayerPhysics(dt: number): void {
    const gravity = 33.5;
    if (this.playerY > 0 || this.playerVy > 0) {
      this.playerVy -= gravity * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.jumpsUsed = 0;
        this.doubleJumpSpin = 0;
      }
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    if (this.doubleJumpSpin > 0) {
      this.doubleJumpSpin = Math.max(0, this.doubleJumpSpin - dt * 11.5);
    }

    this.alleyWorld.runner.root.position.set(0, 0, 0);
    this.alleyWorld.runner.bodyPivot.position.y = this.playerY;

    // Grounded glowing shadow scales cleanly with jump height
    const s = Math.max(0.45, 1 - this.playerY * 0.14);
    this.alleyWorld.runner.shadowDisc.scale.set(s, s, 1);
    (this.alleyWorld.runner.shadowDisc.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.16,
      0.44 - this.playerY * 0.08,
    );
  }

  private animateRunnerIdle(dt: number): void {
    this.runTime += dt;
    const r = this.alleyWorld.runner;
    const stride = this.runTime * 9.5;
    r.bodyPivot.position.y = Math.abs(Math.sin(stride)) * 0.08;
    r.torso.rotation.z = -0.18;
    r.torso.rotation.x = 0;
    r.leftLeg.rotation.z = Math.sin(stride) * 0.65;
    r.rightLeg.rotation.z = -Math.sin(stride) * 0.65;
    r.leftArm.rotation.z = -Math.sin(stride) * 0.55;
    r.rightArm.rotation.z = Math.sin(stride) * 0.55;
    r.scarfTail.rotation.z = 0.15 + Math.sin(stride * 1.3) * 0.22;
  }

  private animateRunnerRun(dt: number): void {
    const r = this.alleyWorld.runner;
    const freq = 9.5 + (this.speed - 10.6) * 0.45;
    const stride = this.runTime * freq;

    if (this.isSliding) {
      r.torso.rotation.z = THREE.MathUtils.damp(r.torso.rotation.z, 1.05, 14, dt);
      r.torso.position.y = THREE.MathUtils.damp(r.torso.position.y, 0.48, 14, dt);
      r.leftLeg.position.y = THREE.MathUtils.damp(r.leftLeg.position.y, 0.34, 14, dt);
      r.rightLeg.position.y = THREE.MathUtils.damp(r.rightLeg.position.y, 0.34, 14, dt);
      r.leftLeg.rotation.z = 1.15;
      r.rightLeg.rotation.z = 0.85;
      r.leftArm.rotation.z = 0.55;
      r.rightArm.rotation.z = -0.35;
      r.scarfTail.rotation.z = 0.35 + Math.sin(this.runTime * 16) * 0.18;
    } else {
      r.torso.position.y = THREE.MathUtils.damp(r.torso.position.y, 1.02, 14, dt);
      r.leftLeg.position.y = THREE.MathUtils.damp(r.leftLeg.position.y, 0.72, 14, dt);
      r.rightLeg.position.y = THREE.MathUtils.damp(r.rightLeg.position.y, 0.72, 14, dt);
      if (this.playerY > 0.12) {
        // Tuck jump / double-jump somersault
        r.torso.rotation.z = this.doubleJumpSpin > 0 ? -this.doubleJumpSpin : -0.28;
        r.leftLeg.rotation.z = 0.55;
        r.rightLeg.rotation.z = -0.45;
        r.leftArm.rotation.z = -0.7;
        r.rightArm.rotation.z = 0.65;
      } else {
        r.torso.rotation.z = THREE.MathUtils.damp(r.torso.rotation.z, -0.22, 12, dt);
        r.leftLeg.rotation.z = Math.sin(stride) * 0.82;
        r.rightLeg.rotation.z = -Math.sin(stride) * 0.82;
        r.leftArm.rotation.z = -Math.sin(stride) * 0.7;
        r.rightArm.rotation.z = Math.sin(stride) * 0.7;
      }
      r.scarfTail.rotation.z = 0.2 + Math.sin(stride * 1.4) * 0.25;
    }
  }

  private updateEntities(dt: number): void {
    this.spawnObstacleTimer -= dt;
    if (this.spawnObstacleTimer <= 0) {
      this.spawnObstacle();
      const baseGap = Math.max(1.05, 1.95 - (this.speed - 10.6) * 0.055);
      this.spawnObstacleTimer = baseGap + Math.random() * 0.55;
    }

    this.spawnShardTimer -= dt;
    if (this.spawnShardTimer <= 0) {
      this.spawnStandaloneShards();
      this.spawnShardTimer = 2.6 + Math.random() * 1.5;
    }

    // Forgiving player hitbox bounds
    const pMinX = -0.24;
    const pMaxX = 0.24;
    const pMinY = this.playerY + 0.08;
    const pMaxY = this.playerY + (this.isSliding ? 0.86 : 1.72);

    // Move & test obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= this.speed * dt;
      obs.group.position.x = obs.x;

      if (obs.kind === 'drone') {
        obs.phase += dt * 4.5;
        obs.group.position.y = Math.sin(obs.phase) * 0.08;
        obs.rotors?.forEach((r) => {
          r.rotation.y += dt * 28;
        });
      }

      // Collision check
      const oMinX = obs.x - obs.width * 0.42;
      const oMaxX = obs.x + obs.width * 0.42;
      if (pMaxX > oMinX && pMinX < oMaxX && pMaxY > obs.hitMinY && pMinY < obs.hitMaxY) {
        this.handleCrash();
        return;
      }

      if (obs.x < -20) {
        this.alleyWorld.dynamicRoot.remove(obs.group);
        this.obstacles.splice(i, 1);
      }
    }

    // Move & test collectible data shards
    for (let i = this.shardItems.length - 1; i >= 0; i--) {
      const s = this.shardItems[i];
      s.x -= this.speed * dt;
      s.phase += dt * 3.8;
      s.group.position.set(s.x, s.y + Math.sin(s.phase) * 0.12, 0);
      s.crystal.rotation.y += dt * 2.8;
      s.ring.rotation.x += dt * 2.1;
      s.ring.rotation.z += dt * 1.4;

      if (!s.collected) {
        const dx = s.x;
        const dy = s.y - (this.playerY + (this.isSliding ? 0.45 : 0.92));
        if (dx * dx + dy * dy < 1.15) {
          s.collected = true;
          this.shards += 1;
          this.distance += 2;
          this.audio.playShard(this.shards);
          this.alleyWorld.dynamicRoot.remove(s.group);
          this.shardItems.splice(i, 1);
          continue;
        }
      }

      if (s.x < -20) {
        this.alleyWorld.dynamicRoot.remove(s.group);
        this.shardItems.splice(i, 1);
      }
    }
  }

  private handleCrash(): void {
    this.phase = 'gameover';
    this.shakeTimer = 0.42;
    this.audio.playHit();
    this.audio.setAmbience('paused');
    const score = Math.floor(this.distance) + this.shards * 5;
    if (score > this.highScore) {
      this.highScore = score;
      this.isNewBest = true;
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // Ignore storage quota errors
      }
    }
    this.emitHud(true);
  }

  private applyCameraImmediately(): void {
    const o = this.orbitCurrent;
    const sinPhi = Math.sin(o.phi);
    this.alleyCamera.position.set(
      o.targetX + o.radius * sinPhi * Math.cos(o.theta),
      o.targetY + o.radius * Math.cos(o.phi),
      o.targetZ + o.radius * sinPhi * Math.sin(o.theta),
    );
    this.alleyCamera.fov = o.fov;
    this.alleyCamera.updateProjectionMatrix();
    this.alleyCamera.lookAt(o.targetX, o.targetY, o.targetZ);
  }

  private updateAlleyCamera(dt: number, allowShake: boolean): void {
    const lambda = 7.5;
    const t = this.orbitTarget;
    const c = this.orbitCurrent;

    // Shortest-angle horizontal damping
    let dTheta = t.theta - c.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    c.theta += dTheta * (1 - Math.exp(-lambda * dt));

    c.phi = THREE.MathUtils.damp(c.phi, t.phi, lambda, dt);
    c.radius = THREE.MathUtils.damp(c.radius, t.radius, lambda, dt);
    c.targetX = THREE.MathUtils.damp(c.targetX, t.targetX, lambda, dt);
    c.targetY = THREE.MathUtils.damp(c.targetY, t.targetY, lambda, dt);
    c.targetZ = THREE.MathUtils.damp(c.targetZ, t.targetZ, lambda, dt);
    c.fov = THREE.MathUtils.damp(c.fov, t.fov, lambda, dt);

    const sinPhi = Math.sin(c.phi);
    _targetPos.set(
      c.targetX + c.radius * sinPhi * Math.cos(c.theta),
      c.targetY + c.radius * Math.cos(c.phi),
      c.targetZ + c.radius * sinPhi * Math.sin(c.theta),
    );

    if (allowShake && this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const mag = this.shakeTimer * 0.45;
      _targetPos.x += (Math.random() - 0.5) * mag;
      _targetPos.y += (Math.random() - 0.5) * mag;
    }

    this.alleyCamera.position.copy(_targetPos);
    if (Math.abs(this.alleyCamera.fov - c.fov) > 0.05) {
      this.alleyCamera.fov = c.fov;
      this.alleyCamera.updateProjectionMatrix();
    }
    _lookTarget.set(c.targetX, c.targetY, c.targetZ);
    this.alleyCamera.lookAt(_lookTarget);
  }

  private computeChefBubblePos(): { x: number; y: number; visible: boolean } {
    if (this.phase !== 'break_room') return { x: 0, y: 0, visible: false };
    this.interiorWorld.chefHeadAnchor.getWorldPosition(_projVec);
    _projVec.project(this.interiorCamera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const x = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * w, 175, w - 175);
    const y = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * h, 140, h - 180);
    return { x, y, visible: _projVec.z < 1 };
  }

  private render(): void {
    let activeScene: THREE.Scene;
    let activeCam: THREE.Camera;
    if (this.phase === 'wormhole_in' || this.phase === 'wormhole_out') {
      activeScene = this.wormholeScene.scene;
      activeCam = this.wormholeScene.camera;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.48;
        this.bloomPass.threshold = 0.72;
      }
    } else if (this.phase === 'break_room') {
      activeScene = this.interiorWorld.scene;
      activeCam = this.interiorCamera;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.2;
        this.bloomPass.threshold = 0.92;
      }
    } else {
      activeScene = this.alleyWorld.scene;
      activeCam = this.alleyCamera;
      if (this.bloomPass) {
        this.bloomPass.strength = 0.28;
        this.bloomPass.threshold = 0.9;
      }
    }

    if (this.composer && this.renderPass && !this.isSoftwareGl) {
      this.renderPass.scene = activeScene;
      this.renderPass.camera = activeCam;
      this.composer.render();
    } else {
      this.renderer.render(activeScene, activeCam);
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.disposed) return;
    this.onHudUpdate({
      phase: this.phase,
      distance: Math.floor(this.distance),
      shards: this.shards,
      highScore: this.highScore,
      speed: this.speed,
      cameraPreset: this.cameraPreset,
      countdownValue: Math.max(1, Math.ceil(this.countdownTimer)),
      muted: this.audio.isMuted,
      isNewBest: this.isNewBest,
      activeBreakId: this.activeBreakId,
      breakTimerRemaining: Math.ceil(this.breakTimerRemaining),
      chefLine: this.chefLine,
      chefBubbleScreen: this.computeChefBubblePos(),
      bowlReady: this.interiorWorld.isBowlReady,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.alleyWorld.dispose();
    this.interiorWorld.dispose();
    this.wormholeScene.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.audio.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
