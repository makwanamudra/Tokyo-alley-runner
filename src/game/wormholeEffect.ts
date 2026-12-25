import * as THREE from 'three';

/**
 * Dedicated hyperspace wormhole scene rendered during the ~1.5s transition
 * between the rainy back-alley and the cozy Neon Ramen Shop interior.
 */
export class WormholeScene {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 160);

  private streaks: THREE.InstancedMesh;
  private rings: THREE.Mesh[] = [];
  private streakData: { angle: number; radius: number; z: number; speed: number; len: number }[] = [];
  private readonly count = 180;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    this.scene.background = new THREE.Color(0x061019);
    this.scene.fog = new THREE.FogExp2(0x061019, 0.025);
    this.camera.position.set(0, 0, 0);
    this.camera.lookAt(0, 0, -20);

    // Glowing elongated amber & teal streak bars rushing past camera
    const geo = new THREE.BoxGeometry(0.06, 0.06, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.streaks = new THREE.InstancedMesh(geo, mat, this.count);
    this.streaks.frustumCulled = false;

    const amber = new THREE.Color(0xff9f1c);
    const vermilion = new THREE.Color(0xff5a26);
    const teal = new THREE.Color(0x2dd4bf);
    const gold = new THREE.Color(0xffe066);
    const palette = [amber, teal, vermilion, gold, teal];

    for (let i = 0; i < this.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.6 + Math.random() * 6.8;
      const z = -Math.random() * 90;
      const speed = 38 + Math.random() * 44;
      const len = 3.2 + Math.random() * 5.8;
      this.streakData.push({ angle, radius, z, speed, len });
      this.streaks.setColorAt(i, palette[i % palette.length]);
    }
    this.streaks.instanceColor!.needsUpdate = true;
    this.scene.add(this.streaks);

    // Radial energy tunnel rings
    const ringGeo = new THREE.TorusGeometry(4.2, 0.065, 8, 40);
    for (let r = 0; r < 14; r++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: r % 2 === 0 ? 0xf59e0b : 0x2dd4bf,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.z = -r * 6.8;
      this.scene.add(ring);
      this.rings.push(ring);
    }

    // Distant warm glowing portal core
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.9, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    core.position.z = -68;
    this.scene.add(core);
  }

  public update(dt: number, progress: number, reverse: boolean): void {
    // Rapid FOV surge peaking near mid-transition
    const bell = Math.sin(progress * Math.PI);
    this.camera.fov = THREE.MathUtils.lerp(56, 118, bell);
    this.camera.rotation.z = (reverse ? -1 : 1) * Math.sin(progress * Math.PI) * 0.28;
    this.camera.updateProjectionMatrix();

    const dir = reverse ? -1 : 1;

    for (let i = 0; i < this.count; i++) {
      const s = this.streakData[i];
      s.z += dir * s.speed * (0.7 + bell * 1.4) * dt;
      if (s.z > 6) s.z = -84;
      if (s.z < -86) s.z = 4;
      const twist = s.angle + s.z * 0.015;
      this.dummy.position.set(Math.cos(twist) * s.radius, Math.sin(twist) * s.radius, s.z);
      this.dummy.scale.set(1, 1, s.len * (0.7 + bell));
      this.dummy.rotation.set(0, 0, twist);
      this.dummy.updateMatrix();
      this.streaks.setMatrixAt(i, this.dummy.matrix);
    }
    this.streaks.instanceMatrix.needsUpdate = true;

    for (const ring of this.rings) {
      ring.position.z += dir * 42 * (0.75 + bell) * dt;
      if (ring.position.z > 4) ring.position.z -= 14 * 6.8;
      if (ring.position.z < -92) ring.position.z += 14 * 6.8;
      const scale = 0.85 + Math.sin(progress * Math.PI * 2 + ring.position.z * 0.1) * 0.12;
      ring.scale.setScalar(scale);
    }
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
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
