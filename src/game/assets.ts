import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadowDisc: THREE.Mesh;
  scarfTail: THREE.Mesh;
}

/** Stylized hooded cyberpunk courier runner built as an articulated multi-part rig */
export function buildRunnerRig(tex: ProceduralTextures): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x203542,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
    roughness: 0.35,
    metalness: 0.25,
  });
  const redClothMat = new THREE.MeshStandardMaterial({
    color: 0xdc3528,
    roughness: 0.85,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x151e27,
    roughness: 0.82,
    metalness: 0.06,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.55,
    metalness: 0.08,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xff6a26,
    emissive: 0xff5a1f,
    emissiveIntensity: 0.3,
    roughness: 0.4,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x3b4856,
    roughness: 0.5,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.05,
    roughness: 0.15,
    metalness: 0.6,
  });

  // Torso group
  const torso = new THREE.Group();
  torso.position.set(0, 1.02, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.42), jacketMat);
  chest.position.y = 0.05;
  chest.castShadow = true;
  torso.add(chest);

  // Tapered rain poncho hem
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 8), jacketMat);
  hem.position.y = -0.22;
  hem.rotation.y = Math.PI / 8;
  hem.castShadow = true;
  torso.add(hem);

  // Amber front zipper stripe
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.44), trimMat);
  zip.position.set(0.21, 0.04, 0);
  torso.add(zip);

  // Courier backpack (back sits at -X since runner faces +X)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 0.38), packMat);
  pack.position.set(-0.32, 0.08, 0);
  pack.castShadow = true;
  torso.add(pack);

  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.24), trimMat);
  packGlow.position.set(-0.47, 0.08, 0);
  torso.add(packGlow);

  // Flowing vermilion scarf tail
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.16), redClothMat);
  scarfTail.position.set(-0.38, 0.3, 0.08);
  scarfTail.rotation.z = 0.2;
  torso.add(scarfTail);

  // Hooded head
  const head = new THREE.Group();
  head.position.set(0.04, 0.44, 0);
  torso.add(head);

  const hoodOuter = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), jacketMat);
  hoodOuter.scale.set(1.12, 1.04, 1.0);
  hoodOuter.position.set(-0.02, 0.14, 0);
  hoodOuter.castShadow = true;
  head.add(hoodOuter);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 16), redClothMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, -0.02, 0);
  head.add(collar);

  const faceDark = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x091118, roughness: 0.9 }),
  );
  faceDark.position.set(0.11, 0.12, 0);
  head.add(faceDark);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.22), visorMat);
  visor.position.set(0.24, 0.14, 0);
  head.add(visor);

  // Hood tip pointing backward
  const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 6), jacketMat);
  hoodTip.position.set(-0.24, 0.21, 0);
  hoodTip.rotation.z = Math.PI * 0.62;
  head.add(hoodTip);

  // Articulated legs helper
  const makeLeg = (zOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.72, zOffset);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.6, 0.17), pantsMat);
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    leg.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.18), shoeMat);
    shoe.position.set(0.06, -0.62, 0);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.045, 0.19), soleMat);
    sole.position.set(0.06, -0.7, 0);
    leg.add(sole);

    bodyPivot.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);

  // Articulated arms helper
  const makeArm = (zOffset: number) => {
    const arm = new THREE.Group();
    arm.position.set(0.02, 0.26, zOffset);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.15), jacketMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.16), trimMat);
    cuff.position.y = -0.44;
    arm.add(cuff);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(0.28);
  const rightArm = makeArm(-0.28);

  // Clear glowing contact shadow disc underneath the runner (stays at y = 0.03)
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.35);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.radialGlowMap,
    color: 0xffaa3b,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.035;
  root.add(shadowDisc);

  // Dark inner ground shadow for crisp contact grounding
  const darkDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.9),
    new THREE.MeshBasicMaterial({
      map: tex.radialShadowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  darkDisc.rotation.x = -Math.PI / 2;
  darkDisc.position.y = 0.025;
  root.add(darkDisc);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    shadowDisc,
    scarfTail,
  };
}

/** Build hanging paper chōchin lantern with crisp kanji texture */
export function buildLantern(
  tex: ProceduralTextures,
  color = 0xffcf56,
  variant: 'yellow' | 'red' = 'yellow',
): THREE.Group {
  const g = new THREE.Group();
  const map = variant === 'red' ? tex.lanternRedMap : tex.lanternYellowMap;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.195, 0.48, 14),
    new THREE.MeshStandardMaterial({
      map,
      emissiveMap: map,
      color,
      emissive: color,
      emissiveIntensity: 0.92,
      roughness: 0.5,
    }),
  );
  body.position.y = -0.26;
  g.add(body);

  const capMat = new THREE.MeshStandardMaterial({ color: 0x160e0c, roughness: 0.6, metalness: 0.4 });
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.06, 12), capMat);
  topCap.position.y = -0.02;
  g.add(topCap);

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.135, 0.06, 12), capMat);
  botCap.position.y = -0.5;
  g.add(botCap);

  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), capMat);
  hook.position.y = 0.09;
  g.add(hook);

  return g;
}

/** Build the hero Neon Ramen Shop storefront sitting along the background alley */
export interface RamenShopHandle {
  group: THREE.Group;
  norenPanels: THREE.Mesh[];
  lanterns: THREE.Group[];
  steamAnchors: THREE.Vector3[];
  acFans: THREE.Object3D[];
}

export function buildHeroRamenShop(tex: ProceduralTextures): RamenShopHandle {
  const group = new THREE.Group();
  const norenPanels: THREE.Mesh[] = [];
  const lanterns: THREE.Group[] = [];
  const acFans: THREE.Object3D[] = [];

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    normalMap: tex.concreteNormal,
    color: 0x263440,
    roughness: 0.88,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: tex.ramenTileMap,
    roughnessMap: tex.ramenTileRoughness,
    roughness: 0.48,
    metalness: 0.06,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodCounterMap,
    roughness: 0.42,
    metalness: 0.06,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2214,
    roughness: 0.72,
  });
  const redStoolMat = new THREE.MeshStandardMaterial({
    color: 0xdc3528,
    roughness: 0.3,
    metalness: 0.15,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa9b8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const roofMetalMat = new THREE.MeshStandardMaterial({
    map: tex.corrugatedMap,
    normalMap: tex.corrugatedNormal,
    color: 0x3d4f5e,
    roughness: 0.42,
    metalness: 0.75,
  });

  // Main upper building volume
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.4, 4.2), wallMat);
  upperBox.position.set(0, 6.0, -2.0);
  upperBox.receiveShadow = true;
  group.add(upperBox);

  // Warm upper windows + tiny balcony railing detail
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffc870,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });
  for (let i = -1; i <= 1; i += 2) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 0.2), darkWoodMat);
    winFrame.position.set(i * 1.9, 5.9, 0.1);
    group.add(winFrame);
    const winPane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), winMat);
    winPane.position.set(i * 1.9, 5.9, 0.22);
    group.add(winPane);
  }

  // Wall-mounted A/C condenser with spinning fan above left corner
  const ac = buildAcUnit();
  ac.group.position.set(-2.95, 5.2, 0.32);
  group.add(ac.group);
  acFans.push(ac.fan);

  // Exposed drainage pipe running down left side of ramen shop
  const leftPipe = buildDrainagePipe(7.8);
  leftPipe.position.set(-3.48, 0, 0.16);
  group.add(leftPipe);

  // Shop interior alcove (warm glowing red/orange glazed tiles)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), tileMat);
  backWall.position.set(0, 1.75, -2.55);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 2.85), wallMat);
  leftWall.position.set(-3.3, 1.7, -1.25);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 2.85), wallMat);
  rightWall.position.set(3.3, 1.7, -1.25);
  group.add(rightWall);

  // Warm interior ceiling glow strip
  const innerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.9, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xb8864b }),
  );
  innerGlow.rotation.x = Math.PI / 2;
  innerGlow.position.set(0, 3.12, -1.35);
  group.add(innerGlow);

  // Slanted corrugated metal awning roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.16, 2.25), roofMetalMat);
  awning.position.set(0, 3.45, 0.32);
  awning.rotation.x = 0.24;
  group.add(awning);

  // Main wooden counter
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.14, 0.94), woodMat);
  counterTop.position.set(0, 1.1, -0.35);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  group.add(counterTop);

  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(5.7, 1.05, 0.72), darkWoodMat);
  counterBase.position.set(0, 0.52, -0.45);
  group.add(counterBase);

  // 3 red bar stools in front of counter
  [-1.65, 0, 1.65].forEach((sx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 0.58);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.64, 8), chromeMat);
    leg.position.y = 0.32;
    stool.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 12), chromeMat);
    foot.position.y = 0.025;
    stool.add(foot);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 14), redStoolMat);
    seat.position.y = 0.68;
    stool.add(seat);
    group.add(stool);
  });

  // Steaming stock pots on interior stove
  const potMat = new THREE.MeshStandardMaterial({ color: 0xc2cfdc, roughness: 0.22, metalness: 0.88 });
  const pot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.45, 14), potMat);
  pot1.position.set(-1.35, 1.32, -1.65);
  group.add(pot1);

  const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.4, 14), potMat);
  pot2.position.set(-0.55, 1.3, -1.65);
  group.add(pot2);

  // Bowls & condiment bottles on counter
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xe63928, roughness: 0.24 });
  const brothMat = new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.12 });
  [-0.9, 1.2].forEach((bx) => {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.14, 12), bowlMat);
    bowl.position.set(bx, 1.24, -0.35);
    group.add(bowl);
    const broth = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), brothMat);
    broth.rotation.x = -Math.PI / 2;
    broth.position.set(bx, 1.312, -0.35);
    group.add(broth);
  });

  // Red noren split curtains hanging from the awning
  const norenMat = new THREE.MeshStandardMaterial({
    map: tex.norenPanelMap,
    emissive: 0x5c110d,
    emissiveIntensity: 0.16,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.88), norenMat);
    panel.position.set(-2.2 + i * 1.1, 2.72, 0.78);
    group.add(panel);
    norenPanels.push(panel);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 6.2, 8), darkWoodMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 3.16, 0.78);
  group.add(rod);

  // Main glowing Japanese ラーメン / NEON RAMEN sign above awning
  const signBacking = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 1.56, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x160907, roughness: 0.5, metalness: 0.45 }),
  );
  signBacking.position.set(0, 4.42, 0.52);
  group.add(signBacking);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.56, 1.38),
    new THREE.MeshStandardMaterial({
      map: tex.ramenSignMap,
      emissiveMap: tex.ramenSignMap,
      emissive: 0xffa652,
      emissiveIntensity: 0.92,
      roughness: 0.2,
    }),
  );
  signFace.position.set(0, 4.42, 0.65);
  group.add(signFace);

  // Vertical projecting neon sign on the right corner
  const vSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 2.4, 0.2),
    new THREE.MeshStandardMaterial({
      map: tex.verticalSignRamen,
      emissiveMap: tex.verticalSignRamen,
      emissive: 0xff5a26,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    }),
  );
  vSign.position.set(3.88, 4.9, 0.6);
  group.add(vSign);

  // Hanging vertical orange fabric shop banner on the left pilaster
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 1.72),
    new THREE.MeshStandardMaterial({
      map: tex.verticalBannerOrange,
      emissiveMap: tex.verticalBannerOrange,
      emissive: 0xff6a26,
      emissiveIntensity: 0.45,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  banner.position.set(-3.3, 2.05, 0.95);
  group.add(banner);

  // Hanging yellow & vermilion chōchin lanterns with kanji
  const lanternCoords: [number, number, number, number, 'yellow' | 'red'][] = [
    [-2.95, 3.05, 1.32, 0xffd15c, 'yellow'],
    [-1.1, 3.05, 1.34, 0xff5a26, 'red'],
    [1.1, 3.05, 1.34, 0xffd15c, 'yellow'],
    [2.95, 3.05, 1.32, 0xff5a26, 'red'],
  ];
  lanternCoords.forEach(([lx, ly, lz, col, variant]) => {
    const l = buildLantern(tex, col, variant);
    l.position.set(lx, ly, lz);
    group.add(l);
    lanterns.push(l);
  });

  // A-frame menu chalkboard on the sidewalk edge
  const aFrame = new THREE.Group();
  aFrame.position.set(-2.95, 0, 1.38);
  aFrame.rotation.y = 0.28;
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex.menuBoardMap,
    emissiveMap: tex.menuBoardMap,
    emissive: 0xffb866,
    emissiveIntensity: 0.22,
    roughness: 0.65,
  });
  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.06), boardMat);
  frontBoard.position.set(0, 0.54, 0.14);
  frontBoard.rotation.x = -0.18;
  aFrame.add(frontBoard);
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.06), darkWoodMat);
  backBoard.position.set(0, 0.54, -0.14);
  backBoard.rotation.x = 0.18;
  aFrame.add(backBoard);
  group.add(aFrame);

  // Rooftop exhaust chimney vent emitting warm steam
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.35, 10), chromeMat);
  chimney.position.set(-2.35, 4.0, 0.0);
  group.add(chimney);

  // Tight, warm spill decals onto the wet reflective pavement
  const spillAmber = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 6.6),
    new THREE.MeshBasicMaterial({
      map: tex.radialGlowMap,
      color: 0xff8c2b,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  spillAmber.rotation.x = -Math.PI / 2;
  spillAmber.position.set(0, 0.032, 2.55);
  group.add(spillAmber);

  const spillVermilion = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.8),
    new THREE.MeshBasicMaterial({
      map: tex.radialGlowMap,
      color: 0xe63928,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  spillVermilion.rotation.x = -Math.PI / 2;
  spillVermilion.position.set(2.3, 0.034, 2.2);
  group.add(spillVermilion);

  // Tight warm PointLights inside stall & under awning for dramatic wet asphalt contrast
  const interiorWarmLight = new THREE.PointLight(0xffa63a, 8.5, 11, 1.8);
  interiorWarmLight.position.set(0, 2.35, -0.45);
  group.add(interiorWarmLight);

  const awningAmberLight = new THREE.PointLight(0xff6b26, 6.0, 9.5, 1.9);
  awningAmberLight.position.set(-1.7, 2.65, 1.55);
  group.add(awningAmberLight);

  const awningRedLight = new THREE.PointLight(0xe63928, 4.8, 9, 1.9);
  awningRedLight.position.set(2.1, 2.55, 1.5);
  group.add(awningRedLight);

  // Stacked red & orange plastic milk crates beside shop
  const redCrates = buildCrateStack(3, 0xd63226);
  redCrates.position.set(3.25, 0, 1.25);
  group.add(redCrates);

  const orangeCrate = buildCrateStack(1, 0xea580c);
  orangeCrate.position.set(2.45, 0, 1.52);
  group.add(orangeCrate);

  const steamAnchors = [
    new THREE.Vector3(-1.35, 1.65, -1.65),
    new THREE.Vector3(-0.55, 1.62, -1.65),
    new THREE.Vector3(-2.35, 4.75, 0.0),
    new THREE.Vector3(1.15, 1.38, -0.35),
  ];

  return { group, norenPanels, lanterns, steamAnchors, acFans };
}

/** Stacked plastic milk crates prop with slatted rim & bottle top detail */
export function buildCrateStack(count: number, colorHex = 0xd63226): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.44, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex).multiplyScalar(0.72),
    roughness: 0.5,
    metalness: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
  for (let i = 0; i < count; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.68), mat);
    c.position.y = 0.26 + i * 0.53;
    c.rotation.y = i % 2 === 0 ? 0.05 : -0.06;
    c.castShadow = true;
    g.add(c);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.075, 0.72), rimMat);
    band.position.y = 0.48 + i * 0.53;
    g.add(band);

    // Subtle bottle caps peeking inside the top crate
    if (i === count - 1) {
      for (let bx = -0.22; bx <= 0.22; bx += 0.22) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), capMat);
        cap.position.set(bx, 0.54 + i * 0.53, (bx * 0.3) % 0.14);
        g.add(cap);
      }
    }
  }
  return g;
}

/** Exposed vertical drainage pipe with wall clamp brackets */
export function buildDrainagePipe(height = 8.5): THREE.Group {
  const g = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5a, roughness: 0.45, metalness: 0.72 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.7, metalness: 0.45 });

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, height, 10), pipeMat);
  pipe.position.y = height / 2;
  g.add(pipe);

  // Lower rusty drainage elbow
  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.32, 10), rustMat);
  elbow.position.set(0, 0.18, 0.09);
  elbow.rotation.x = 0.45;
  g.add(elbow);

  // Mounting clamp rings
  for (let y = 1.6; y < height; y += 2.2) {
    const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 12), rustMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.y = y;
    g.add(clamp);
  }
  return g;
}

/** Iconic glowing red Japanese alley vending machine */
export function buildVendingMachine(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 2.22, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.35 }),
  );
  body.position.y = 1.11;
  body.castShadow = true;
  g.add(body);

  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 2.08),
    new THREE.MeshStandardMaterial({
      map: tex.vendingFrontMap,
      emissiveMap: tex.vendingFrontMap,
      emissive: 0xffeed6,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
  );
  front.position.set(0, 1.11, 0.41);
  g.add(front);

  const light = new THREE.PointLight(0xffb59b, 3.0, 6.5, 1.9);
  light.position.set(0, 1.4, 0.85);
  g.add(light);

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.0),
    new THREE.MeshBasicMaterial({
      map: tex.radialGlowMap,
      color: 0xff6b4a,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.032, 1.5);
  g.add(pool);

  return g;
}

/** Exterior A/C condenser unit with rotating fan blades */
export function buildAcUnit(): { group: THREE.Group; fan: THREE.Object3D } {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.64, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x455866, roughness: 0.62, metalness: 0.45 }),
  );
  g.add(box);

  const cavity = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0x0c141c, roughness: 0.8 }),
  );
  cavity.position.set(-0.14, 0, 0.225);
  g.add(cavity);

  // Spinning fan hub + 3 blades
  const fan = new THREE.Group();
  fan.position.set(-0.14, 0, 0.235);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8ea0b0, roughness: 0.35, metalness: 0.65 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), bladeMat);
  hub.rotation.x = Math.PI / 2;
  fan.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.015), bladeMat);
    const angle = (i * Math.PI * 2) / 3;
    blade.position.set(Math.cos(angle) * 0.11, Math.sin(angle) * 0.11, 0);
    blade.rotation.z = angle + 0.3;
    fan.add(blade);
  }
  g.add(fan);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.024, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0x6f8290, roughness: 0.4, metalness: 0.65 }),
  );
  ring.position.set(-0.14, 0, 0.24);
  g.add(ring);

  // Side grille slats
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.65 });
  for (let sy = -0.18; sy <= 0.18; sy += 0.09) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.02), slatMat);
    slat.position.set(0.28, sy, 0.225);
    g.add(slat);
  }
  return { group: g, fan };
}

/** Grounded weathered filler building along the back alley with drainage pipes, corrugated awnings & spinning AC fans */
export function buildAlleyBuilding(
  tex: ProceduralTextures,
  width: number,
  height: number,
  variant: number,
  acFans?: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const tones = [0x1c2a36, 0x202f3b, 0x182530, 0x24313d];
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    normalMap: tex.concreteNormal,
    color: tones[variant % tones.length],
    roughness: 0.86,
    metalness: 0.08,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, 4.4), wallMat);
  body.position.set(0, height / 2, -2.2);
  body.receiveShadow = true;
  g.add(body);

  // Rolling steel shutter or dark doorway
  const shutter = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.62, 2.38, 0.14),
    new THREE.MeshStandardMaterial({
      map: tex.corrugatedMap,
      normalMap: tex.corrugatedNormal,
      color: 0x354754,
      roughness: 0.48,
      metalness: 0.72,
    }),
  );
  shutter.position.set(0, 1.19, 0.04);
  g.add(shutter);

  // Corrugated metal or striped awning over shutter
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.74, 0.14, 1.1),
    variant % 2 === 0
      ? new THREE.MeshStandardMaterial({
          map: tex.corrugatedMap,
          normalMap: tex.corrugatedNormal,
          color: 0x3a4d5c,
          roughness: 0.45,
          metalness: 0.72,
        })
      : new THREE.MeshStandardMaterial({ map: tex.awningStripeMap, roughness: 0.72 }),
  );
  awning.position.set(0, 2.68, 0.5);
  awning.rotation.x = 0.28;
  g.add(awning);

  // Exposed drainage pipe on building edge
  const pipe = buildDrainagePipe(height - 0.5);
  pipe.position.set(-width * 0.46, 0, 0.16);
  g.add(pipe);

  // Lit & unlit apartment windows
  const rows = Math.max(1, Math.floor((height - 3.6) / 2.2));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      const lit = (r + c + variant) % 3 === 0;
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 1.05),
        new THREE.MeshStandardMaterial({
          color: lit ? (variant % 2 === 0 ? 0xffc66e : 0x5eead4) : 0x0e1922,
          emissive: lit ? (variant % 2 === 0 ? 0xff9f1c : 0x14b8a6) : 0x000000,
          emissiveIntensity: lit ? 0.42 : 0,
          roughness: 0.22,
        }),
      );
      pane.position.set((c - 0.5) * (width * 0.48), 4.1 + r * 2.1, 0.06);
      g.add(pane);
    }
  }

  // Side vertical neon sign on alternating buildings
  if (variant % 2 === 0) {
    const signTex = variant % 4 === 0 ? tex.verticalSignSnack : tex.verticalSignTech;
    const emissiveHex = variant % 4 === 0 ? 0xff9f1c : 0x2dd4bf;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 2.1, 0.18),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: emissiveHex,
        emissiveIntensity: 0.72,
        roughness: 0.24,
      }),
    );
    sign.position.set(width * 0.42, 4.45, 0.52);
    g.add(sign);
  }

  // A/C condenser unit with spinning fan mounted on wall
  const ac = buildAcUnit();
  ac.group.position.set(-width * 0.26, 3.38, 0.26);
  g.add(ac.group);
  acFans?.push(ac.fan);

  // Iconic glowing red vending machine on sidewalk edge for alternating blocks
  if (variant % 2 === 1) {
    const vm = buildVendingMachine(tex);
    vm.position.set(width * 0.22, 0, 0.68);
    g.add(vm);
  }

  return g;
}

/** Add a glowing floor warning strip + shadow beneath an obstacle for crystal-clear depth readability */
export function addWarningFootprint(
  group: THREE.Group,
  tex: ProceduralTextures,
  width: number,
  colorHex: number,
  elevated = false,
): void {
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.35, 1.85),
    new THREE.MeshBasicMaterial({
      map: tex.warningStripMap,
      color: colorHex,
      transparent: true,
      opacity: elevated ? 0.55 : 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.024;
  group.add(strip);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.2, 2.55),
    new THREE.MeshBasicMaterial({
      map: tex.radialGlowMap,
      color: colorHex,
      transparent: true,
      opacity: elevated ? 0.28 : 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.028;
  group.add(glow);
}

export type ObstacleKind = 'crates' | 'barrier' | 'drone' | 'cable' | 'awning_beam';

export interface ObstacleInstance {
  group: THREE.Group;
  kind: ObstacleKind;
  x: number;
  width: number;
  hitMinY: number;
  hitMaxY: number;
  rotors?: THREE.Mesh[];
  baseY: number;
  phase: number;
}

export function buildObstacle(tex: ProceduralTextures, kind: ObstacleKind): ObstacleInstance {
  const group = new THREE.Group();
  let width = 1.0;
  let hitMinY = 0;
  let hitMaxY = 1.2;
  let baseY = 0;
  const rotors: THREE.Mesh[] = [];

  if (kind === 'crates') {
    const stack = buildCrateStack(2, 0xd63226);
    stack.position.z = 0;
    group.add(stack);
    const sideCrate = buildCrateStack(1, 0xb91c1c);
    sideCrate.position.set(0.32, 0, -0.68);
    group.add(sideCrate);
    width = 1.05;
    hitMaxY = 1.18;
    addWarningFootprint(group, tex, width, 0xff5a1f, false);
  } else if (kind === 'barrier') {
    const barMat = new THREE.MeshStandardMaterial({
      map: tex.warningStripMap,
      color: 0xffb703,
      roughness: 0.4,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x384654, roughness: 0.45, metalness: 0.7 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.95), barMat);
    bar.position.y = 0.85;
    bar.castShadow = true;
    group.add(bar);

    [-0.78, 0.78].forEach((lz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), metalMat);
      post.position.set(0, 0.46, lz);
      group.add(post);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xff9f1c }),
      );
      lamp.position.set(0, 1.14, lz);
      group.add(lamp);
    });
    width = 0.65;
    hitMaxY = 1.12;
    addWarningFootprint(group, tex, width + 0.35, 0xf59e0b, false);
  } else if (kind === 'cable') {
    // Low-hanging tangled power cables + glowing amber insulator tags (slide under!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.5, metalness: 0.65 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8), poleMat);
    pole.position.set(0, 2.2, -1.9);
    group.add(pole);

    const cableMat = new THREE.MeshStandardMaterial({ color: 0x10171f, roughness: 0.5, metalness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.4, 8), cableMat);
      cable.rotation.x = Math.PI / 2;
      cable.position.set((i - 1) * 0.24, 1.48 + (i % 2) * 0.16, -0.15);
      group.add(cable);
    }

    const tagMat = new THREE.MeshStandardMaterial({
      color: 0xffc83b,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    [-0.55, 0.55].forEach((tz) => {
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), tagMat);
      tag.position.set(0, 1.38, tz);
      group.add(tag);
    });
    width = 0.9;
    hitMinY = 1.05;
    hitMaxY = 2.6;
    addWarningFootprint(group, tex, width, 0x22d3ee, true);
  } else if (kind === 'awning_beam') {
    // Low overhanging striped shop sign beam jutting over the runner lane
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.72, 2.8),
      new THREE.MeshStandardMaterial({
        map: tex.awningStripeMap,
        roughness: 0.65,
      }),
    );
    beam.position.set(0, 1.62, -0.35);
    beam.castShadow = true;
    group.add(beam);

    const neonEdge = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.08, 2.84),
      new THREE.MeshBasicMaterial({ color: 0xff6a26 }),
    );
    neonEdge.position.set(0, 1.24, -0.35);
    group.add(neonEdge);

    // Support strut attached to back wall
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x283542, roughness: 0.5, metalness: 0.7 }),
    );
    strut.position.set(0, 1.98, -1.9);
    group.add(strut);

    width = 1.05;
    hitMinY = 1.1;
    hitMaxY = 2.6;
    addWarningFootprint(group, tex, width, 0xff5a1f, true);
  } else {
    // Hovering security/courier drone with twin rotors & downward amber scan cone
    const droneBody = new THREE.Group();
    droneBody.position.y = 1.68;

    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.34, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x324252, roughness: 0.32, metalness: 0.75 }),
    );
    hull.castShadow = true;
    droneBody.add(hull);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff4526 }),
    );
    eye.position.set(-0.42, -0.02, 0);
    droneBody.add(eye);

    const rotorGeo = new THREE.BoxGeometry(0.68, 0.03, 0.12);
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.75 });
    [-0.45, 0.45].forEach((rz) => {
      const r = new THREE.Mesh(rotorGeo, rotorMat);
      r.position.set(0, 0.26, rz);
      droneBody.add(r);
      rotors.push(r);
    });

    // Translucent searchlight cone
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.58, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff9f1c,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    cone.position.y = -0.84;
    droneBody.add(cone);

    group.add(droneBody);
    width = 0.92;
    hitMinY = 1.15;
    hitMaxY = 2.45;
    baseY = 0;
    addWarningFootprint(group, tex, width, 0xff4526, true);
  }

  return { group, kind, x: 0, width, hitMinY, hitMaxY, rotors, baseY, phase: Math.random() * Math.PI * 2 };
}

/** Collectible glowing data shard with floating floor glow */
export interface ShardInstance {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  x: number;
  y: number;
  collected: boolean;
  phase: number;
}

export function buildDataShard(tex: ProceduralTextures): ShardInstance {
  const group = new THREE.Group();
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.65,
    }),
  );
  group.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.028, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xffd166 }),
  );
  group.add(ring);

  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: tex.radialGlowMap,
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(halo);

  return {
    group,
    crystal,
    ring,
    x: 0,
    y: 1.2,
    collected: false,
    phase: Math.random() * Math.PI * 2,
  };
}
