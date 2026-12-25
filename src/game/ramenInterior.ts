import * as THREE from 'three';
import { buildLantern } from './assets';
import type { ProceduralTextures } from './textures';

interface SteamWisp {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
  angle: number;
}

export class RamenInteriorWorld {
  public readonly scene = new THREE.Scene();
  public readonly chefHeadAnchor = new THREE.Object3D();

  private chefGroup = new THREE.Group();
  private chefRightArm = new THREE.Group();
  private chefLeftArm = new THREE.Group();
  private chefHead = new THREE.Group();
  private bowlGroup = new THREE.Group();
  private lanterns: THREE.Group[] = [];
  private steamWisps: SteamWisp[] = [];
  private rainOverlay!: THREE.Mesh;
  private elapsed = 0;
  private bowlProgress = 0; // 0 = chef side, 1 = seated right in front of player
  private waveTimer = 1.8;

  constructor(tex: ProceduralTextures, envMap: THREE.Texture) {
    this.scene.background = new THREE.Color(0x1b0e0a);
    this.scene.fog = new THREE.FogExp2(0x1e0f0a, 0.045);
    this.scene.environment = envMap;

    this.setupLighting();
    this.buildRoom(tex);
    this.buildCounterAndProps(tex);
    this.buildChef();
    this.buildSteamingBowl(tex);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xffcf86, 0x3b1a14, 0.52);
    this.scene.add(hemi);

    // Warm golden overhead pendant lights
    const mainLamp = new THREE.PointLight(0xffb554, 8.5, 14, 1.7);
    mainLamp.position.set(0, 3.0, 0.4);
    this.scene.add(mainLamp);

    const counterLamp = new THREE.PointLight(0xff8c42, 5.2, 11, 1.7);
    counterLamp.position.set(1.4, 2.35, -0.4);
    this.scene.add(counterLamp);

    // Cool stormy teal rim spilling in from the rain-streaked alley window on the left
    const windowCool = new THREE.DirectionalLight(0x5ec8d8, 0.58);
    windowCool.position.set(-6, 2.8, 0.6);
    this.scene.add(windowCool);
  }

  private buildRoom(tex: ProceduralTextures): void {
    const tileMat = new THREE.MeshStandardMaterial({
      map: tex.ramenTileMap,
      roughnessMap: tex.ramenTileRoughness,
      roughness: 0.52,
      metalness: 0.06,
    });
    const darkCeilingMat = new THREE.MeshStandardMaterial({
      color: 0x221714,
      roughness: 0.85,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex.asphaltMap,
      color: 0x382822,
      roughness: 0.65,
    });
    const woodTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3e2214,
      roughness: 0.72,
    });
    const pipeCopperMat = new THREE.MeshStandardMaterial({
      color: 0xb97045,
      roughness: 0.28,
      metalness: 0.85,
    });
    const pipeSteelMat = new THREE.MeshStandardMaterial({
      color: 0x455664,
      roughness: 0.38,
      metalness: 0.78,
    });

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 9), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Back tiled kitchen wall
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 4.6), tileMat);
    backWall.position.set(0, 2.3, -2.55);
    this.scene.add(backWall);

    // Right warm tiled wall
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), tileMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(4.5, 2.3, 1.0);
    this.scene.add(rightWall);

    // Ceiling
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(11, 9), darkCeilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 4.25;
    this.scene.add(ceiling);

    // Exposed overhead pipes running across ceiling & back wall
    [
      { y: 3.75, z: -2.0, r: 0.09, mat: pipeCopperMat },
      { y: 3.5, z: -1.65, r: 0.06, mat: pipeSteelMat },
      { y: 3.92, z: -0.35, r: 0.075, mat: pipeCopperMat },
      { y: 3.62, z: 0.2, r: 0.05, mat: pipeSteelMat },
    ].forEach((p) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 9.6, 12), p.mat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, p.y, p.z);
      this.scene.add(pipe);
    });

    // Hanging glowing yellow & red paper lanterns
    const lanternDefs: [number, number, number, number, 'yellow' | 'red'][] = [
      [-2.1, 3.65, 0.25, 0xffd15c, 'yellow'],
      [0.0, 3.72, -0.3, 0xff5a26, 'red'],
      [2.05, 3.65, 0.15, 0xffd15c, 'yellow'],
    ];
    lanternDefs.forEach(([lx, ly, lz, col, variant]) => {
      const l = buildLantern(tex, col, variant);
      l.position.set(lx, ly, lz);
      l.scale.setScalar(1.22);
      this.scene.add(l);
      this.lanterns.push(l);
    });

    // Back wall wooden shelf with sake bottles & ceramic bowls
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 0.45), woodTrimMat);
    shelf.position.set(0.3, 2.35, -2.28);
    this.scene.add(shelf);

    for (let i = 0; i < 6; i++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, 0.36 + (i % 2) * 0.08, 10),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xf6e6c4 : 0x2d6a6a,
          roughness: 0.25,
          metalness: 0.15,
        }),
      );
      bottle.position.set(-1.35 + i * 0.56, 2.58, -2.26);
      this.scene.add(bottle);
    }

    // Small menu sign plaque mounted on back wall
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.55),
      new THREE.MeshStandardMaterial({
        map: tex.menuBoardMap,
        emissiveMap: tex.menuBoardMap,
        emissive: 0xffb866,
        emissiveIntensity: 0.35,
        roughness: 0.55,
      }),
    );
    plaque.position.set(2.45, 2.15, -2.5);
    this.scene.add(plaque);

    // Rain-streaked left window framing the dark teal rainy back-alley outside!
    const winWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 6.2), woodTrimMat);
    winWallTop.position.set(-3.45, 3.8, 0.3);
    this.scene.add(winWallTop);

    const winWallBot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 6.2), woodTrimMat);
    winWallBot.position.set(-3.45, 0.52, 0.3);
    this.scene.add(winWallBot);

    // Exterior dark teal alley backdrop behind window
    const outsideBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 4.4),
      new THREE.MeshBasicMaterial({ color: 0x091c26 }),
    );
    outsideBackdrop.rotation.y = Math.PI / 2;
    outsideBackdrop.position.set(-4.6, 2.2, 0.2);
    this.scene.add(outsideBackdrop);

    // Distant warm glowing lantern blur outside window for nostalgic depth
    const outsideGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: tex.radialGlowMap,
        color: 0xff7b29,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      }),
    );
    outsideGlow.rotation.y = Math.PI / 2;
    outsideGlow.position.set(-4.45, 2.35, -0.8);
    this.scene.add(outsideGlow);

    const outsideTeal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.6),
      new THREE.MeshBasicMaterial({
        map: tex.radialGlowMap,
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
      }),
    );
    outsideTeal.rotation.y = Math.PI / 2;
    outsideTeal.position.set(-4.45, 2.1, 1.1);
    this.scene.add(outsideTeal);

    // Animated rain-streaked glass plane
    const rainMat = new THREE.MeshBasicMaterial({
      map: tex.rainWindowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.rainOverlay = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.6), rainMat);
    this.rainOverlay.rotation.y = Math.PI / 2;
    this.rainOverlay.position.set(-3.4, 2.25, 0.2);
    this.scene.add(this.rainOverlay);
  }

  private buildCounterAndProps(tex: ProceduralTextures): void {
    const woodMat = new THREE.MeshStandardMaterial({
      map: tex.woodCounterMap,
      roughness: 0.36,
      metalness: 0.05,
    });
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x3b2113,
      roughness: 0.72,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xbac7d4,
      roughness: 0.22,
      metalness: 0.9,
    });
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc3528,
      roughness: 0.34,
      metalness: 0.12,
    });

    // Warm glossy cedar bar counter
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 1.12), woodMat);
    counterTop.position.set(0.3, 1.05, 0.05);
    this.scene.add(counterTop);

    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.0, 0.88), baseMat);
    counterBase.position.set(0.3, 0.5, -0.05);
    this.scene.add(counterBase);

    // Three red vinyl stools along the counter
    [-1.45, 0.0, 1.45].forEach((sx) => {
      const stool = new THREE.Group();
      stool.position.set(sx, 0, 1.02);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 10), chromeMat);
      leg.position.y = 0.34;
      stool.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 14), chromeMat);
      foot.position.y = 0.025;
      stool.add(foot);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16), redMat);
      seat.position.y = 0.71;
      stool.add(seat);
      this.scene.add(stool);
    });

    // Condiment set (soy sauce, chili oil, chopstick cup)
    const soyBottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.065, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b1812, roughness: 0.2 }),
    );
    soyBottle.position.set(0.95, 1.24, -0.18);
    this.scene.add(soyBottle);
    const soyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.06, 10), redMat);
    soyCap.position.set(0.95, 1.37, -0.18);
    this.scene.add(soyCap);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.65 }),
    );
    cup.position.set(1.22, 1.23, -0.2);
    this.scene.add(cup);
  }

  private buildChef(): void {
    this.chefGroup.position.set(0.05, 0, -1.08);
    this.scene.add(this.chefGroup);

    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.78 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xede3d2, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.62 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfaf5eb, roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x241c1a, roughness: 0.88 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xdc3528, roughness: 0.7 });

    // Torso
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.9, 14), shirtMat);
    body.position.y = 1.25;
    this.chefGroup.add(body);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.34), apronMat);
    apron.position.set(0, 1.2, 0.14);
    this.chefGroup.add(apron);

    const redTie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.08), accentMat);
    redTie.position.set(0, 1.56, 0.28);
    this.chefGroup.add(redTie);

    // Head
    this.chefHead.position.set(0, 1.96, 0);
    this.chefGroup.add(this.chefHead);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), skinMat);
    this.chefHead.add(headSphere);

    // Hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.292, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hair.position.y = 0.04;
    this.chefHead.add(hair);

    // Crisp white hachimaki headband
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.042, 8, 22), bandMat);
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.11;
    this.chefHead.add(headband);

    // Friendly eyes + warm rosy cheeks + gentle smile
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1d130f });
    [-0.1, 0.1].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeMat);
      eye.position.set(ex, 0.01, 0.255);
      this.chefHead.add(eye);
      const cheek = new THREE.Mesh(
        new THREE.CircleGeometry(0.045, 10),
        new THREE.MeshBasicMaterial({ color: 0xf08c7a, transparent: true, opacity: 0.48 }),
      );
      cheek.position.set(ex * 1.45, -0.055, 0.242);
      cheek.rotation.y = ex * 0.6;
      this.chefHead.add(cheek);
    });

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.014, 6, 14, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x542c22 }),
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.07, 0.255);
    this.chefHead.add(smile);

    // Anchor right above chef's head for crisp DOM speech bubble projection
    this.chefHeadAnchor.position.set(0, 0.56, 0);
    this.chefHead.add(this.chefHeadAnchor);

    // Arms
    const makeArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.4, 1.52, 0.05);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.44, 10), shirtMat);
      sleeve.position.y = -0.2;
      arm.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skinMat);
      hand.position.y = -0.44;
      arm.add(hand);
      this.chefGroup.add(arm);
      return arm;
    };
    this.chefLeftArm = makeArm(-1);
    this.chefRightArm = makeArm(1);
  }

  private buildSteamingBowl(tex: ProceduralTextures): void {
    this.bowlGroup.position.set(0.05, 1.13, -0.34);
    this.scene.add(this.bowlGroup);

    const bowlOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.14, 0.2, 20),
      new THREE.MeshStandardMaterial({ color: 0xc92a22, roughness: 0.26, metalness: 0.08 }),
    );
    bowlOuter.position.y = 0.1;
    this.bowlGroup.add(bowlOuter);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.265, 0.018, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0x1e1412, roughness: 0.3 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.195;
    this.bowlGroup.add(rim);

    // Glossy amber yuzu shoyu broth
    const broth = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 20),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0x92400e,
        emissiveIntensity: 0.35,
        roughness: 0.14,
      }),
    );
    broth.rotation.x = -Math.PI / 2;
    broth.position.y = 0.185;
    this.bowlGroup.add(broth);

    // Noodles swirl + toppings (soft-boiled egg, chashu slices, green scallions, narutomaki)
    const noodle = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.036, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.55 }),
    );
    noodle.rotation.x = Math.PI / 2;
    noodle.position.set(-0.02, 0.192, 0.02);
    this.bowlGroup.add(noodle);

    // Egg half
    const eggWhite = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfdf8ee, roughness: 0.35 }),
    );
    eggWhite.scale.set(1.15, 0.55, 0.9);
    eggWhite.position.set(0.09, 0.195, -0.05);
    this.bowlGroup.add(eggWhite);
    const yolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.25 }),
    );
    yolk.scale.set(1, 0.65, 1);
    yolk.position.set(0.09, 0.22, -0.05);
    this.bowlGroup.add(yolk);

    // Chashu slices
    const chashuMat = new THREE.MeshStandardMaterial({ color: 0x8d4a32, roughness: 0.55 });
    [-0.1, -0.03].forEach((cx, i) => {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 12), chashuMat);
      slice.position.set(cx, 0.198, -0.07 + i * 0.05);
      this.bowlGroup.add(slice);
    });

    // Narutomaki pink-swirl fish cake
    const naruto = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.4 }),
    );
    naruto.position.set(0.08, 0.2, 0.09);
    this.bowlGroup.add(naruto);

    // Chopsticks resting neatly across bowl rim
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xe6b57e, roughness: 0.5 });
    [0.015, -0.015].forEach((off) => {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.68, 6), stickMat);
      stick.rotation.z = Math.PI / 2;
      stick.rotation.y = 0.25;
      stick.position.set(0.04, 0.215, 0.18 + off);
      this.bowlGroup.add(stick);
    });

    // Cozy rising steam wisps directly above the bowl
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex.steamSpriteMap,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        }),
      );
      this.bowlGroup.add(sp);
      this.steamWisps.push({
        sprite: sp,
        age: (i / 8) * 2.1,
        maxAge: 2.1 + Math.random() * 0.4,
        angle: i * 1.1,
      });
    }
  }

  public onEnterShop(): void {
    this.bowlProgress = 0;
    this.waveTimer = 1.9;
  }

  public triggerCheer(): void {
    this.waveTimer = 1.2;
  }

  public get isBowlReady(): boolean {
    return this.bowlProgress > 0.92;
  }

  public update(dt: number): void {
    this.elapsed += dt;

    // Gentle sway of lanterns
    this.lanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(this.elapsed * 1.5 + i * 1.2) * 0.04;
    });

    // Rain streak glass slowly drifting downward
    const map = (this.rainOverlay.material as THREE.MeshBasicMaterial).map;
    if (map) {
      map.offset.y = (map.offset.y + dt * 0.16) % 1;
    }

    // Smoothly slide steaming bowl from chef toward the player seat
    this.bowlProgress = Math.min(1, this.bowlProgress + dt * 0.65);
    const eased = 1 - Math.pow(1 - this.bowlProgress, 3);
    this.bowlGroup.position.z = THREE.MathUtils.lerp(-0.42, 0.34, eased);

    // Rising cozy bowl steam
    for (const w of this.steamWisps) {
      w.age += dt;
      if (w.age >= w.maxAge) w.age = 0;
      const t = w.age / w.maxAge;
      w.sprite.position.set(
        Math.sin(t * 4.5 + w.angle) * 0.09,
        0.24 + t * 0.68,
        Math.cos(t * 3.5 + w.angle) * 0.07,
      );
      const s = 0.18 + t * 0.42;
      w.sprite.scale.set(s, s, s);
      (w.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.42;
    }

    // Chef idle breathing, head bob & friendly greeting wave
    this.chefGroup.position.y = Math.sin(this.elapsed * 2.1) * 0.02;
    this.chefHead.rotation.y = Math.sin(this.elapsed * 0.9) * 0.1;
    this.chefHead.rotation.z = Math.sin(this.elapsed * 1.4) * 0.035;

    if (this.waveTimer > 0) {
      this.waveTimer -= dt;
      this.chefRightArm.rotation.z = -2.35 + Math.sin(this.elapsed * 9.5) * 0.25;
      this.chefRightArm.rotation.x = -0.35;
    } else {
      this.chefRightArm.rotation.z = THREE.MathUtils.damp(this.chefRightArm.rotation.z, -0.18, 6, dt);
      this.chefRightArm.rotation.x = THREE.MathUtils.damp(this.chefRightArm.rotation.x, -0.35 + Math.sin(this.elapsed * 2.2) * 0.08, 6, dt);
    }
    this.chefLeftArm.rotation.z = 0.18;
    this.chefLeftArm.rotation.x = -0.25 + Math.cos(this.elapsed * 2.0) * 0.06;
  }

  public dispose(): void {
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });
  }
}
