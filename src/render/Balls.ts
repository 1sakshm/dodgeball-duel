import * as THREE from 'three';
import { CONFIG } from '../game/config';
import type { Athlete, Ball, MatchState } from '../game/types';
import type { AthleteRig } from './Athlete';
import { canvas, toTexture } from './textures';

const TRAIL = 14;

function ballTexture(): THREE.CanvasTexture {
  const [element, g] = canvas(512, 256);
  g.fillStyle = '#d8322a';
  g.fillRect(0, 0, 512, 256);
  // Pebbled rubber.
  for (let i = 0; i < 2600; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    g.beginPath(); g.arc(x, y, 1 + Math.random() * 1.6, 0, Math.PI * 2); g.fill();
  }
  // Seam stripes.
  g.fillStyle = '#f4efe6';
  g.fillRect(0, 118, 512, 20);
  g.fillStyle = '#b1231d';
  g.fillRect(0, 124, 512, 8);
  return toTexture(element);
}

interface BallView { mesh: THREE.Mesh; shadow: THREE.Mesh; trail: THREE.Mesh; trailPoints: THREE.Vector3[]; spin: THREE.Vector3; glow: THREE.PointLight }

export class BallViews {
  readonly group = new THREE.Group();
  private views = new Map<number, BallView>();
  private readonly geometry = new THREE.SphereGeometry(CONFIG.ball.radius, 32, 20);
  private readonly material: THREE.MeshPhysicalMaterial;
  private readonly specialMaterial: THREE.MeshStandardMaterial;
  private readonly shadowMaterial: THREE.MeshBasicMaterial;
  private readonly ring: THREE.Mesh;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly temp = new THREE.Vector3();

  constructor() {
    this.material = new THREE.MeshPhysicalMaterial({ map: ballTexture(), roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5 });
    this.specialMaterial = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: new THREE.Color(0xff5a00), emissiveIntensity: 2.5, roughness: 0.4 });
    const [element, g] = canvas(64, 64);
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(0,0,0,0.55)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
    this.shadowMaterial = new THREE.MeshBasicMaterial({ map: toTexture(element), transparent: true, depthWrite: false });
    this.ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 48), this.ringMaterial);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.ring.renderOrder = 3;
    this.group.add(this.ring);
  }

  private view(ball: Ball): BallView {
    let view = this.views.get(ball.id);
    if (view) return view;
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.castShadow = true;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < TRAIL - 1; i += 1) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    trailGeometry.setIndex(index);
    const alpha = new Float32Array(TRAIL * 2);
    for (let i = 0; i < TRAIL; i += 1) alpha[i * 2] = alpha[i * 2 + 1] = 1 - i / TRAIL;
    trailGeometry.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    const trail = new THREE.Mesh(trailGeometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 0 } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor * vA * vA * uOpacity, 1.0); }',
    }));
    trail.frustumCulled = false;
    const glow = new THREE.PointLight(0xff6a1a, 0, 4, 2);
    view = { mesh, shadow, trail, trailPoints: [], spin: new THREE.Vector3(), glow };
    this.group.add(mesh, shadow, trail, glow);
    this.views.set(ball.id, view);
    return view;
  }

  update(state: Readonly<MatchState>, rigs: Record<'player' | 'opponent', AthleteRig>, camera: THREE.Camera, dt: number, teamColors: Record<'player' | 'opponent', THREE.Color>): void {
    const alive = new Set<number>();
    for (const ball of state.balls) {
      alive.add(ball.id);
      const view = this.view(ball);
      const holder = ball.holder ? rigs[ball.holder] : null;
      if (ball.state === 'held' && holder) holder.handPosition(view.mesh.position);
      else view.mesh.position.set(ball.x, ball.y, ball.z);
      // Rolling / flight spin.
      const speed = Math.hypot(ball.vx, ball.vz);
      if (ball.state !== 'held' && speed > 0.05) {
        view.spin.set(ball.vz, 0, -ball.vx).normalize();
        view.mesh.rotateOnWorldAxis(view.spin, (speed / CONFIG.ball.radius) * dt * (ball.y > 0.2 ? 0.25 : 1));
      }
      view.mesh.material = ball.special ? this.specialMaterial : this.material;
      view.glow.intensity = ball.special ? 6 : 0;
      view.glow.position.copy(view.mesh.position);
      const height = view.mesh.position.y;
      view.shadow.position.set(view.mesh.position.x, 0.012, view.mesh.position.z);
      view.shadow.scale.setScalar(0.6 + height * 0.25);
      view.shadow.visible = height < 4;
      (view.shadow.material as THREE.MeshBasicMaterial).opacity = 1;
      // Trails for live throws, ribbons facing the camera.
      const trailMaterial = view.trail.material as THREE.ShaderMaterial;
      if (ball.state === 'live') {
        view.trailPoints.unshift(view.mesh.position.clone());
        if (view.trailPoints.length > TRAIL) view.trailPoints.length = TRAIL;
        trailMaterial.uniforms.uOpacity.value = Math.min(1, trailMaterial.uniforms.uOpacity.value + dt * 10);
        (trailMaterial.uniforms.uColor.value as THREE.Color).copy(ball.special ? new THREE.Color(2.2, 1.0, 0.2) : teamColors[ball.thrower ?? 'player'].clone().multiplyScalar(1.4));
      } else {
        trailMaterial.uniforms.uOpacity.value = Math.max(0, trailMaterial.uniforms.uOpacity.value - dt * 4);
        if (view.trailPoints.length) view.trailPoints.pop();
      }
      this.writeTrail(view, camera, ball.special ? 0.16 : 0.09);
    }
    for (const [id, view] of this.views) {
      if (alive.has(id)) continue;
      this.group.remove(view.mesh, view.shadow, view.trail, view.glow);
      this.views.delete(id);
    }
    this.updateRing(state, state.player);
  }

  private writeTrail(view: BallView, camera: THREE.Camera, width: number): void {
    const positions = view.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
    const points = view.trailPoints;
    const camPos = camera.position;
    for (let i = 0; i < TRAIL; i += 1) {
      const p = points[Math.min(i, points.length - 1)] ?? view.mesh.position;
      const next = points[Math.min(i + 1, points.length - 1)] ?? p;
      const dir = this.temp.subVectors(p, next);
      const toCam = new THREE.Vector3().subVectors(camPos, p);
      const side = new THREE.Vector3().crossVectors(dir.lengthSq() > 1e-6 ? dir : new THREE.Vector3(0, 1, 0), toCam).normalize().multiplyScalar(width * (1 - i / TRAIL));
      positions.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z);
      positions.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z);
    }
    positions.needsUpdate = true;
  }

  /** A ring at the player's feet that tightens as a throw arrives: white means catch now. */
  private updateRing(state: Readonly<MatchState>, me: Athlete): void {
    let best = Infinity;
    for (const ball of state.balls) {
      if (ball.state !== 'live' || ball.thrower !== 'opponent') continue;
      const rz = me.z - ball.z;
      const t = rz / (ball.vz || 1e-6);
      if (t < 0 || t > 0.9) continue;
      const missX = Math.abs(ball.x + ball.vx * t - me.x);
      if (missX > 1) continue;
      best = Math.min(best, t);
    }
    this.ring.position.set(me.x, 0.02, me.z);
    if (best === Infinity || state.phase !== 'live') { this.ringMaterial.opacity = Math.max(0, this.ringMaterial.opacity - 0.1); return; }
    const perfect = best <= CONFIG.athlete.perfectCatch + 0.02;
    this.ring.scale.setScalar(0.7 + best * 2.2);
    this.ringMaterial.color.set(perfect ? 0xffffff : 0xff4a3a);
    this.ringMaterial.opacity = perfect ? 1 : 0.75;
  }
}
