import * as THREE from 'three';
import {
  buildAlleyBuilding,
  buildCrateStack,
  buildHeroRamenShop,
  buildLantern,
  buildRunnerRig,
  type RamenShopHandle,
  type RunnerRig,
} from './assets';
import type { ProceduralTextures } from './textures';

interface AlleyChunk {
  group: THREE.Group;
  width: number;
  ramenShop?: RamenShopHandle;
  lanterns: THREE.Group[];
}

interface SteamParticle {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  parent: THREE.Object3D;
  age: number;
  maxAge: number;
  driftX: number;
  speedY: number;
}

const _coolRain = new THREE.Color(0x6fb3c8);
const _warmRain = new THREE.Color(0xffb552);
const _tmpRainCol = new THREE.Color();

export class AlleyWorld {
  public readonly scene = new THREE.Scene();
  public readonly runner: RunnerRig;
  public readonly dynamicRoot = new THREE.Group();

  private chunks: AlleyChunk[] = [];
  private readonly chunkWidth = 24;
  private readonly numChunks = 4; // 96m continuous corridor
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainColors!: Float32Array;
  private readonly rainCount = 920;
  private steamParticles: SteamParticle[] = [];
  private acFans: THREE.Object3D[] = [];
  private elapsed = 0;

  constructor(tex: ProceduralTextures, envMap: THREE.Texture) {
    // Deep stormy slate-blue / dark teal diorama atmosphere
    this.scene.background = new THREE.Color(0x0d1e2a);
    this.scene.fog = new THREE.FogExp2(0x0d1e2a, 0.021);
    this.scene.environment = envMap;

    this.setupLighting();

    // Runner stays at X=0, Z=0 while alley scrolls along -X
    this.runner = buildRunnerRig(tex);
    this.scene.add(this.runner.root);
    this.scene.add(this.dynamicRoot);

    this.buildBackdropSkyline();

    // Create scrolling chunks (Chunk 1 starts right behind runner so hero ramen shop shines immediately)
    for (let i = 0; i < this.numChunks; i++) {
      const isHero = i === 1 || i === 3;
      const chunk = this.createChunk(tex, i, isHero);
      chunk.group.position.x = (i - 1) * this.chunkWidth;
      this.scene.add(chunk.group);
      this.chunks.push(chunk);
    }

    this.buildRain();
    this.initSteam(tex);
  }

  private setupLighting(): void {
    // Deep stormy slate-blue sky / dark cool teal ground bounce
    const hemi = new THREE.HemisphereLight(0x2d536b, 0x0d1e2a, 0.42);
    this.scene.add(hemi);

    // Subtle cool ambient fill matching stormy night palette
    const amb = new THREE.AmbientLight(0x0d1e2a, 0.24);
    this.scene.add(amb);

    // Cool moonlight key casting crisp soft shadows across the alley
    const key = new THREE.DirectionalLight(0x88bdd6, 0.58);
    key.position.set(10, 18, 14);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 48;
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    // Warm golden-amber rim light behind the runner to separate silhouette from misty teal background
    const rim = new THREE.DirectionalLight(0xff9436, 0.48);
    rim.position.set(-10, 6, -8);
    this.scene.add(rim);

    // Tight local warm bounce on the hooded runner
    const runnerFill = new THREE.PointLight(0xffb566, 2.0, 10, 1.8);
    runnerFill.position.set(0.8, 3.0, 2.2);
    this.scene.add(runnerFill);
  }

  private buildBackdropSkyline(): void {
    const skylineMat = new THREE.MeshStandardMaterial({
      color: 0x0b1822,
      roughness: 0.92,
      metalness: 0.1,
    });
    const litMatA = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const litMatB = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const litMatC = new THREE.MeshBasicMaterial({ color: 0xff5a26 });

    for (let i = 0; i < 24; i++) {
      const w = 5 + (i % 4) * 2.4;
      const h = 14 + ((i * 7) % 16);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), skylineMat);
      b.position.set(-48 + i * 4.8, h / 2 - 1, -18 - (i % 3) * 4);
      this.scene.add(b);

      if (i % 2 === 0) {
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 2.9),
          i % 3 === 0 ? litMatC : i % 4 === 0 ? litMatB : litMatA,
        );
        sign.position.set(b.position.x, 6 + (i % 5) * 1.9, b.position.z + 2.05);
        this.scene.add(sign);
      }
    }
  }

  private createChunk(tex: ProceduralTextures, index: number, hasRamenShop: boolean): AlleyChunk {
    const group = new THREE.Group();
    const lanterns: THREE.Group[] = [];

    // Wet dark asphalt road with normal map & near-zero puddle roughness
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(this.chunkWidth, 5.4),
      new THREE.MeshStandardMaterial({
        map: tex.asphaltMap,
        roughnessMap: tex.asphaltRoughness,
        normalMap: tex.asphaltNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.62,
        metalness: 0.36,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0;
    road.receiveShadow = true;
    group.add(road);

    // Back dark tiled sidewalk with normal & roughness map
    const backSidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(this.chunkWidth, 0.16, 2.5),
      new THREE.MeshStandardMaterial({
        map: tex.sidewalkMap,
        roughnessMap: tex.sidewalkRoughness,
        normalMap: tex.sidewalkNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.55,
        metalness: 0.24,
      }),
    );
    backSidewalk.position.set(0, 0.08, -3.55);
    backSidewalk.receiveShadow = true;
    group.add(backSidewalk);

    // Front low sidewalk curb (kept low so Side View stays unobstructed)
    const frontCurb = new THREE.Mesh(
      new THREE.BoxGeometry(this.chunkWidth, 0.14, 1.8),
      new THREE.MeshStandardMaterial({
        map: tex.sidewalkMap,
        roughnessMap: tex.sidewalkRoughness,
        normalMap: tex.sidewalkNormal,
        roughness: 0.58,
        metalness: 0.2,
      }),
    );
    frontCurb.position.set(0, 0.07, 3.3);
    frontCurb.receiveShadow = true;
    group.add(frontCurb);

    // Low foreground safety bollards with warm amber beacon caps
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x263542, roughness: 0.45, metalness: 0.7 });
    for (let px = -9; px <= 9; px += 9) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 8), poleMat);
      bollard.position.set(px, 0.44, 3.75);
      group.add(bollard);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.086, 0.086, 0.08, 8),
        new THREE.MeshBasicMaterial({ color: 0xffad33 }),
      );
      cap.position.set(px, 0.76, 3.75);
      group.add(cap);
    }

    // Glossy additive puddle reflections catching warm orange / red / teal neon bleed
    const puddleColors = [0xff7b29, 0xe63928, 0x2dd4bf, 0xffb703];
    for (let p = 0; p < 4; p++) {
      const puddle = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4 + (p % 2) * 1.6, 1.65),
        new THREE.MeshBasicMaterial({
          map: tex.radialGlowMap,
          color: puddleColors[(index + p) % puddleColors.length],
          transparent: true,
          opacity: p % 2 === 0 ? 0.12 : 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(-8.6 + p * 5.8, 0.018, p % 2 === 0 ? -0.95 : 1.05);
      group.add(puddle);
    }

    // Background street architecture
    let ramenShop: RamenShopHandle | undefined;
    if (hasRamenShop) {
      ramenShop = buildHeroRamenShop(tex);
      ramenShop.group.position.set(0, 0.16, -4.4);
      group.add(ramenShop.group);
      lanterns.push(...ramenShop.lanterns);
      this.acFans.push(...ramenShop.acFans);

      const leftB = buildAlleyBuilding(tex, 7.8, 10.6, index * 2, this.acFans);
      leftB.position.set(-8.1, 0.16, -4.6);
      group.add(leftB);

      const rightB = buildAlleyBuilding(tex, 7.8, 9.8, index * 2 + 1, this.acFans);
      rightB.position.set(8.1, 0.16, -4.6);
      group.add(rightB);
    } else {
      const b1 = buildAlleyBuilding(tex, 7.6, 11.4, index * 3, this.acFans);
      b1.position.set(-8.0, 0.16, -4.6);
      group.add(b1);

      const b2 = buildAlleyBuilding(tex, 8.2, 9.6, index * 3 + 1, this.acFans);
      b2.position.set(0.0, 0.16, -4.6);
      group.add(b2);

      const b3 = buildAlleyBuilding(tex, 7.6, 12.2, index * 3 + 2, this.acFans);
      b3.position.set(8.0, 0.16, -4.6);
      group.add(b3);

      // Lived-in red & orange milk crates stacked on sidewalk edge
      const redCrates = buildCrateStack(2, 0xd63226);
      redCrates.position.set(-3.2, 0.16, -3.15);
      group.add(redCrates);

      const orangeCrates = buildCrateStack(1, 0xea580c);
      orangeCrates.position.set(-2.3, 0.16, -3.28);
      group.add(orangeCrates);

      // Warm hanging chōchin lantern pair + tight amber puddle light
      const l1 = buildLantern(tex, 0xffd15c, 'yellow');
      l1.position.set(-2.6, 4.15, -1.75);
      group.add(l1);
      lanterns.push(l1);

      const l2 = buildLantern(tex, 0xff5a26, 'red');
      l2.position.set(2.6, 4.25, -1.75);
      group.add(l2);
      lanterns.push(l2);

      const laneLight = new THREE.PointLight(0xff8c2b, 3.8, 9, 1.9);
      laneLight.position.set(0, 3.6, -1.8);
      group.add(laneLight);
    }

    // Overhead utility pole, junction box & dense tangled catenary power cables
    const utilityPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 8.4, 8), poleMat);
    utilityPole.position.set(-10.5, 4.2, -2.55);
    group.add(utilityPole);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.35), poleMat);
    crossArm.position.set(-10.5, 6.85, -2.2);
    group.add(crossArm);

    const junctionBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.62, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x2a3b47, roughness: 0.6, metalness: 0.55 }),
    );
    junctionBox.position.set(-10.5, 4.8, -2.35);
    group.add(junctionBox);

    const wireMat = new THREE.LineBasicMaterial({ color: 0x0a131c, transparent: true, opacity: 0.94 });
    for (let w = 0; w < 7; w++) {
      const pts: THREE.Vector3[] = [];
      const yBase = 4.9 + (w % 4) * 0.52;
      const zOff = -3.1 + w * 0.36;
      const sag = 0.5 + (w % 3) * 0.34;
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const x = -this.chunkWidth / 2 + t * this.chunkWidth;
        const y = yBase - Math.sin(t * Math.PI) * sag;
        pts.push(new THREE.Vector3(x, y, zOff));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      group.add(new THREE.Line(lineGeo, wireMat));
    }

    return { group, width: this.chunkWidth, ramenShop, lanterns };
  }

  private buildRain(): void {
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainColors = new Float32Array(this.rainCount * 6);

    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - 0.35) * 44;
      const y = Math.random() * 15;
      const z = (Math.random() - 0.5) * 16;
      const len = 0.72 + Math.random() * 0.68;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - len * 0.27;
      this.rainPositions[idx + 4] = y - len;
      this.rainPositions[idx + 5] = z;

      // Default cool slate-teal rain color
      this.rainColors[idx] = _coolRain.r;
      this.rainColors[idx + 1] = _coolRain.g;
      this.rainColors[idx + 2] = _coolRain.b;
      this.rainColors[idx + 3] = _coolRain.r * 0.7;
      this.rainColors[idx + 4] = _coolRain.g * 0.7;
      this.rainColors[idx + 5] = _coolRain.b * 0.7;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.rainColors, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private initSteam(tex: ProceduralTextures): void {
    const matBase = new THREE.SpriteMaterial({
      map: tex.steamSpriteMap,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });

    this.chunks.forEach((chunk) => {
      if (!chunk.ramenShop) return;
      chunk.ramenShop.steamAnchors.forEach((anchor) => {
        for (let k = 0; k < 6; k++) {
          const sp = new THREE.Sprite(matBase.clone());
          sp.scale.setScalar(0.48);
          chunk.ramenShop!.group.add(sp);
          this.steamParticles.push({
            sprite: sp,
            origin: anchor.clone(),
            parent: chunk.ramenShop!.group,
            age: (k / 6) * 2.4,
            maxAge: 2.3 + Math.random() * 0.9,
            driftX: (Math.random() - 0.5) * 0.34,
            speedY: 0.68 + Math.random() * 0.32,
          });
        }
      });
    });
  }

  public updateEnvironment(dt: number, scrollSpeed: number, animateWorld: boolean): void {
    if (animateWorld) {
      this.elapsed += dt;
    }

    // Scroll chunks infinitely when running
    if (scrollSpeed > 0) {
      for (const chunk of this.chunks) {
        chunk.group.position.x -= scrollSpeed * dt;
      }
      const leftLimit = -this.chunkWidth * 1.65;
      for (const chunk of this.chunks) {
        if (chunk.group.position.x < leftLimit) {
          let maxX = -Infinity;
          for (const other of this.chunks) {
            if (other.group.position.x > maxX) maxX = other.group.position.x;
          }
          chunk.group.position.x = maxX + this.chunkWidth;
        }
      }
    }

    // Gentle sway of noren curtains & paper lanterns
    for (const chunk of this.chunks) {
      if (chunk.ramenShop) {
        chunk.ramenShop.norenPanels.forEach((panel, idx) => {
          panel.rotation.x = Math.sin(this.elapsed * 2.6 + idx * 0.7) * 0.1 + 0.04;
        });
      }
      chunk.lanterns.forEach((l, idx) => {
        l.rotation.z = Math.sin(this.elapsed * 1.9 + idx * 1.3) * 0.07;
      });
    }

    if (animateWorld) {
      // Spin A/C condenser unit fan blades continuously
      for (let i = 0; i < this.acFans.length; i++) {
        this.acFans[i].rotation.z -= dt * (5.5 + (i % 3) * 2.2);
      }

      // Gather active ramen shop world X coordinates to warm up nearby raindrops!
      const shopXs: number[] = [];
      for (const chunk of this.chunks) {
        if (chunk.ramenShop) shopXs.push(chunk.group.position.x);
      }

      // Dense angled rain streaks illuminated warm amber near ramen shops
      const fallSpeed = 20.5;
      const windX = -5.2 - scrollSpeed * 0.17;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let x = this.rainPositions[idx] + windX * dt;
        let y = this.rainPositions[idx + 1] - fallSpeed * dt;
        const z = this.rainPositions[idx + 2];
        if (y < -0.2 || x < -22) {
          x = Math.random() * 44 - 8;
          y = 11 + Math.random() * 5;
        }
        const len = 0.78 + (i % 5) * 0.14;
        this.rainPositions[idx] = x;
        this.rainPositions[idx + 1] = y;
        this.rainPositions[idx + 2] = z;
        this.rainPositions[idx + 3] = x - len * 0.27;
        this.rainPositions[idx + 4] = y - len;
        this.rainPositions[idx + 5] = z;

        // Compute proximity warmth glow from nearest Neon Ramen Shop
        let warmth = 0;
        if (y < 6.4 && z < 2.2 && z > -6.5) {
          for (let s = 0; s < shopXs.length; s++) {
            const dx = Math.abs(x - shopXs[s]);
            if (dx < 6.2) {
              const w = (1 - dx / 6.2) * (1 - Math.max(0, y - 2.0) / 4.4);
              if (w > warmth) warmth = w;
            }
          }
        }
        _tmpRainCol.lerpColors(_coolRain, _warmRain, Math.min(1, warmth * 1.15));
        this.rainColors[idx] = _tmpRainCol.r;
        this.rainColors[idx + 1] = _tmpRainCol.g;
        this.rainColors[idx + 2] = _tmpRainCol.b;
        this.rainColors[idx + 3] = _tmpRainCol.r * 0.55;
        this.rainColors[idx + 4] = _tmpRainCol.g * 0.55;
        this.rainColors[idx + 5] = _tmpRainCol.b * 0.55;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
      this.rainLines.geometry.attributes.color.needsUpdate = true;

      // Soft rising steam puffs from ramen pots & rooftop exhaust vents
      for (const p of this.steamParticles) {
        p.age += dt;
        if (p.age >= p.maxAge) p.age = 0;
        const t = p.age / p.maxAge;
        p.sprite.position.set(
          p.origin.x + p.driftX * t - scrollSpeed * 0.015 * t,
          p.origin.y + p.speedY * p.age,
          p.origin.z + Math.sin(t * 5 + p.origin.x) * 0.1,
        );
        const s = 0.36 + t * 1.05;
        p.sprite.scale.set(s, s, s);
        (p.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.38;
      }
    }
  }

  public reset(): void {
    this.chunks.forEach((c, i) => {
      c.group.position.x = (i - 1) * this.chunkWidth;
    });
  }

  public dispose(): void {
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }
}
