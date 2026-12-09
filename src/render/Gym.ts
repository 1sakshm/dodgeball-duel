import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from '../game/config';
import { alanLockup, alanMark, canvas, DISPLAY, glowTexture, toTexture, UI_FONT } from './textures';

const C = CONFIG.court;
const W = C.halfWidth;
const L = C.halfLength;

/** Hardwood with court markings, drawn once. */
function floorTexture(home: string, away: string): THREE.CanvasTexture {
  const [element, g] = canvas(2048, 2048);
  // 1 px = (2 * wallZ) / 2048 m along z; floor spans the gym interior.
  const spanX = C.wallX * 2;
  const spanZ = C.wallZ * 2;
  const px = (x: number) => (x / spanX + 0.5) * 2048;
  const pz = (z: number) => (z / spanZ + 0.5) * 2048;
  // Planks.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const plank = 2048 / 46;
  for (let row = 0; row < 46; row += 1) {
    let x = -rnd() * 300;
    while (x < 2048) {
      const length = 260 + rnd() * 420;
      const tone = 0.82 + rnd() * 0.22;
      g.fillStyle = `rgb(${Math.round(196 * tone)},${Math.round(142 * tone)},${Math.round(88 * tone)})`;
      g.fillRect(x, row * plank, length, plank);
      // Grain.
      g.strokeStyle = `rgba(90,50,20,${0.06 + rnd() * 0.08})`;
      g.lineWidth = 1;
      for (let line = 0; line < 4; line += 1) {
        const y = row * plank + rnd() * plank;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + length * 0.3, y + (rnd() - 0.5) * 6, x + length * 0.6, y + (rnd() - 0.5) * 6, x + length, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,20,8,0.35)';
      g.fillRect(x, row * plank, 2, plank);
      x += length;
    }
    g.fillStyle = 'rgba(40,20,8,0.28)';
    g.fillRect(0, row * plank, 2048, 1.5);
  }
  // Out-of-bounds apron tinted darker.
  g.fillStyle = 'rgba(20,24,40,0.55)';
  g.fillRect(0, 0, 2048, pz(-L));
  g.fillRect(0, pz(L), 2048, 2048 - pz(L));
  g.fillRect(0, pz(-L), px(-W), pz(L) - pz(-L));
  g.fillRect(px(W), pz(-L), 2048 - px(W), pz(L) - pz(-L));
  // Team zones behind the attack lines.
  g.globalAlpha = 0.22;
  g.fillStyle = away;
  g.fillRect(px(-W), pz(-L), px(W) - px(-W), pz(-3) - pz(-L));
  g.fillStyle = home;
  g.fillRect(px(-W), pz(3), px(W) - px(-W), pz(L) - pz(3));
  g.globalAlpha = 1;
  // Lines.
  g.strokeStyle = 'rgba(250,248,240,0.95)';
  g.lineWidth = 10;
  g.strokeRect(px(-W), pz(-L), px(W) - px(-W), pz(L) - pz(-L));
  g.beginPath(); g.moveTo(px(-W), pz(0)); g.lineTo(px(W), pz(0)); g.stroke();
  g.lineWidth = 6;
  g.setLineDash([26, 18]);
  for (const z of [-3, 3]) { g.beginPath(); g.moveTo(px(-W), pz(z)); g.lineTo(px(W), pz(z)); g.stroke(); }
  g.setLineDash([]);
  // Centre circle and logo.
  const cx = px(0);
  const cy = pz(0);
  g.fillStyle = 'rgba(255,106,43,0.9)';
  g.beginPath(); g.arc(cx, cy, 150, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(250,248,240,0.95)';
  g.lineWidth = 10;
  g.beginPath(); g.arc(cx, cy, 150, 0, Math.PI * 2); g.stroke();
  g.save();
  g.translate(cx, cy);
  g.fillStyle = '#fff8ee';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 92px ${DISPLAY}`;
  g.fillText('DODGE', 0, -38);
  g.fillText('DUEL', 0, 52);
  g.restore();
  // Ball spots on the centre line.
  for (const x of [-3.4, 0, 3.4]) {
    if (x === 0) continue;
    g.fillStyle = 'rgba(250,248,240,0.9)';
    g.beginPath(); g.arc(px(x), cy, 16, 0, Math.PI * 2); g.fill();
  }
  // Baseline lettering.
  g.font = `900 110px ${DISPLAY}`;
  g.fillStyle = 'rgba(250,248,240,0.35)';
  g.textAlign = 'center';
  g.save(); g.translate(cx, pz(L - 1.2)); g.fillText('CITY LEAGUE', 0, 0); g.restore();
  g.save(); g.translate(cx, pz(-L + 1.2)); g.rotate(Math.PI); g.fillText('CITY LEAGUE', 0, 0); g.restore();
  // Small court-side decal on each apron, the way a local gym credits whoever paid for the paint.
  for (const side of [-1, 1]) {
    g.save();
    g.translate(px(side * (W + (C.wallX - W) / 2)), pz(side * 4.6));
    g.rotate(side * Math.PI / 2);
    alanLockup(g, 0, 0, 34, 'rgba(250,248,240,0.42)', 'court by');
    g.restore();
  }
  const texture = toTexture(element);
  texture.anisotropy = 16;
  return texture;
}

function bannerTexture(title: string, sub: string, color: string): THREE.CanvasTexture {
  const [element, g] = canvas(256, 512);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0, 440, 256, 72);
  g.beginPath(); g.moveTo(0, 470); g.lineTo(128, 512); g.lineTo(256, 470); g.lineTo(256, 512); g.lineTo(0, 512); g.fillStyle = '#0b0d14'; g.fill();
  g.fillStyle = '#fff8ee';
  g.textAlign = 'center';
  g.font = `900 64px ${DISPLAY}`;
  g.fillText(title, 128, 150);
  g.font = `700 34px ${UI_FONT}`;
  g.fillText(sub, 128, 210);
  g.font = `900 120px ${DISPLAY}`;
  g.fillText('★', 128, 360);
  return toTexture(element);
}

function crowdSprite(): THREE.CanvasTexture {
  const [element, g] = canvas(128, 128);
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(64, 40, 17, 20, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(24, 128); g.quadraticCurveTo(26, 64, 64, 62); g.quadraticCurveTo(102, 64, 104, 128); g.fill();
  return toTexture(element);
}

export class ScoreBoard {
  readonly texture: THREE.CanvasTexture;
  private readonly g: CanvasRenderingContext2D;
  private signature = '';
  constructor() {
    const [element, g] = canvas(1024, 384);
    this.g = g;
    this.texture = toTexture(element);
  }
  draw(home: string, away: string, homeScore: number, awayScore: number, clock: string, banner: string, homeColor: string, awayColor: string): void {
    const signature = [home, away, homeScore, awayScore, clock, banner].join('|');
    if (signature === this.signature) return;
    this.signature = signature;
    const g = this.g;
    // A real gym scoreboard: black face, amber bulb digits, HOME and GUEST.
    g.fillStyle = '#151617';
    g.fillRect(0, 0, 1024, 384);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 44px ${UI_FONT}`;
    g.fillStyle = '#f2efe6';
    g.fillText('HOME', 180, 62);
    g.fillText('GUEST', 844, 62);
    g.font = `700 30px ${UI_FONT}`;
    g.fillStyle = homeColor; g.fillText(home, 180, 104);
    g.fillStyle = awayColor; g.fillText(away, 844, 104);
    g.shadowColor = '#ffb21a';
    g.shadowBlur = 18;
    g.fillStyle = '#ffb21a';
    g.font = `700 170px ${UI_FONT}`;
    g.fillText(String(homeScore), 180, 240);
    g.fillText(String(awayScore), 844, 240);
    g.font = `700 150px ${UI_FONT}`;
    g.fillText(clock, 512, 190);
    g.shadowBlur = 0;
    g.font = `600 40px ${UI_FONT}`;
    g.fillStyle = '#f2efe6';
    g.fillText(banner, 512, 320);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = 0; y < 384; y += 3) g.fillRect(0, y, 1024, 1);
    this.texture.needsUpdate = true;
  }
}

export class Gym {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly scoreboard = new ScoreBoard();
  private crowd?: THREE.InstancedMesh;
  private members: Array<{ x: number; y: number; z: number; r: number; s: number; phase: number; energy: number }> = [];
  private readonly dummy = new THREE.Object3D();
  private flashes!: THREE.Points;
  private flashLife = new Float32Array(50);
  private excitement = 0.3;
  private time = 0;
  private beams: THREE.ShaderMaterial;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, homeColor: number, awayColor: number) {
    // Soft room reflections for the glossy floor and skin.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.25;
    pmrem.dispose();

    this.group.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a2a1a, 0.7));
    this.sun = new THREE.DirectionalLight(0xfff4e6, 1.7);
    this.sun.position.set(-4, 14, 6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -10; cam.right = 10; cam.top = 12; cam.bottom = -12; cam.near = 2; cam.far = 40;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.group.add(this.sun);
    // Rows of high-bay lights.
    for (const x of [-4, 0, 4]) {
      for (const z of [-7, 0, 7]) {
        const spot = new THREE.SpotLight(0xfff2de, 26, 24, Math.PI / 4, 0.7, 1.5);
        spot.position.set(x, 11, z);
        spot.target.position.set(x * 0.8, 0, z * 0.8);
        this.group.add(spot, spot.target);
      }
    }
    this.beams = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uIntensity: { value: 0.035 } },
      vertexShader: 'varying float vH; varying float vDepth; varying vec3 vN; varying vec3 vV; void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform float uIntensity; varying float vH; varying float vDepth; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN,vV)),2.0); float f = smoothstep(0.0,0.7,vH); float n = smoothstep(4.0,10.0,vDepth); gl_FragColor = vec4(vec3(1.0,0.95,0.85)*e*f*n*uIntensity,1.0); }',
    });

    this.buildFloor(homeColor, awayColor);
    this.buildWalls(homeColor, awayColor);
    this.buildBleachers();
    this.buildCeiling();
    this.buildFlashes();
  }

  private buildFloor(home: number, away: number): void {
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(C.wallX * 2, C.wallZ * 2),
      new THREE.MeshPhysicalMaterial({ map: floorTexture(hex(home), hex(away)), color: 0xd8d2c8, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
    // Dark floor beyond the walls.
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.8 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.01;
    outer.receiveShadow = true;
    this.group.add(outer);
  }

  setTeams(home: number, away: number): void {
    const floor = this.group.children.find((child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry) as THREE.Mesh | undefined;
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    if (floor) {
      const material = floor.material as THREE.MeshPhysicalMaterial;
      material.map?.dispose();
      material.map = floorTexture(hex(home), hex(away));
      material.needsUpdate = true;
    }
    for (const pad of this.pads) {
      (pad.mesh.material as THREE.MeshStandardMaterial).color.set(pad.home ? home : away);
    }
  }

  private pads: Array<{ mesh: THREE.Mesh; home: boolean }> = [];

  private buildWalls(home: number, away: number): void {
    const padHeight = 1.4;
    const make = (width: number, color: number) => new THREE.Mesh(new THREE.BoxGeometry(width, padHeight, 0.25), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
    // End walls in team colours (behind each player).
    for (const [z, homeSide] of [[C.wallZ, true], [-C.wallZ, false]] as const) {
      const pad = make(C.wallX * 2, homeSide ? home : away);
      pad.position.set(0, padHeight / 2, z + Math.sign(z) * 0.125);
      pad.receiveShadow = true;
      this.group.add(pad);
      this.pads.push({ mesh: pad, home: homeSide });
    }
    // Side walls: neutral padding with banners.
    for (const x of [-C.wallX, C.wallX]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.25, padHeight, C.wallZ * 2), new THREE.MeshStandardMaterial({ color: 0x1b2133, roughness: 0.55 }));
      pad.position.set(x + Math.sign(x) * 0.125, padHeight / 2, 0);
      pad.receiveShadow = true;
      this.group.add(pad);
      const [element, g] = canvas(2048, 128);
      g.fillStyle = '#0c0f18'; g.fillRect(0, 0, 2048, 128);
      g.font = `900 72px ${DISPLAY}`; g.textBaseline = 'middle';
      const words = ['DODGEBALL DUEL', '●', 'CITY LEAGUE FINALS', '●', 'DODGE · DUCK · DIVE · CATCH', '●'];
      let cursor = 30;
      for (const [index, word] of words.entries()) {
        g.fillStyle = index % 2 ? '#ff6a2b' : '#f6f2ea';
        g.fillText(word, cursor, 66);
        cursor += g.measureText(word).width + 40;
        if (index === 3) {
          // Quiet sponsor slot, like any gym board.
          cursor += alanMark(g, cursor, 40, 50, '#c9c5bb') + 14;
          g.font = `700 64px ${UI_FONT}`;
          g.fillStyle = '#c9c5bb';
          g.fillText('alan', cursor, 66);
          cursor += g.measureText('alan').width + 40;
          g.font = `900 72px ${DISPLAY}`;
        }
      }
      const board = new THREE.Mesh(new THREE.PlaneGeometry(C.wallZ * 2, 0.7), new THREE.MeshBasicMaterial({ map: toTexture(element), toneMapped: false }));
      board.position.set(x - Math.sign(x) * 0.005, 0.9, 0);
      board.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.group.add(board);
    }
    // Back wall behind the opponent: tall, with the scoreboard.
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshStandardMaterial({ color: 0x1a1e2a, roughness: 0.9 }));
    back.position.set(0, 8, -C.wallZ - 3.5);
    back.receiveShadow = true;
    this.group.add(back);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.4), new THREE.MeshBasicMaterial({ map: this.scoreboard.texture, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) }));
    screen.position.set(0, 8.2, -C.wallZ - 3.4);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 0.2), new THREE.MeshStandardMaterial({ color: 0x0a0b10, metalness: 0.6, roughness: 0.4 }));
    frame.position.set(0, 8.2, -C.wallZ - 3.55);
    this.group.add(frame, screen);
  }

  private buildBleachers(): void {
    const steel = new THREE.MeshStandardMaterial({ color: 0x2a3040, roughness: 0.6, metalness: 0.3 });
    const positions: Array<[number, number, number, number]> = [];
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 8; tier += 1) {
        const x = side * (C.wallX + 1.4 + tier * 0.9);
        const y = 0.35 + tier * 0.5;
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, y * 2, C.wallZ * 2 + 4), steel);
        step.position.set(x, y, 0);
        step.receiveShadow = true;
        this.group.add(step);
        for (let seat = 0; seat < 30; seat += 1) positions.push([x, y * 2, -C.wallZ - 1 + seat * ((C.wallZ * 2 + 2) / 30) + (Math.random() - 0.5) * 0.4, side]);
      }
    }
    // Behind the opponent's end: a stand too.
    for (let tier = 0; tier < 6; tier += 1) {
      const z = -C.wallZ - 1.2 - tier * 0.8;
      const y = 0.35 + tier * 0.45;
      const step = new THREE.Mesh(new THREE.BoxGeometry(C.wallX * 2 + 2, y * 2, 0.8), steel);
      step.position.set(0, y, z);
      this.group.add(step);
      for (let seat = 0; seat < 22; seat += 1) positions.push([-C.wallX + seat * ((C.wallX * 2) / 21) + (Math.random() - 0.5) * 0.3, y * 2, z, 0]);
    }
    const material = new THREE.MeshStandardMaterial({ map: crowdSprite(), transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide });
    const geometry = new THREE.PlaneGeometry(0.62, 0.62);
    geometry.translate(0, 0.31, 0);
    const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const palette = [0x1f6fff, 0xff6a2b, 0xf1be4b, 0x2fbf71, 0xe8414f, 0x8a5cf6, 0xf6f2ea, 0x3a3f4c, 0x5a2a2e];
    const color = new THREE.Color();
    positions.forEach(([x, y, z, side], index) => {
      this.members.push({ x, y, z, r: side === 0 ? 0 : side > 0 ? -Math.PI / 2 : Math.PI / 2, s: 0.85 + Math.random() * 0.35, phase: Math.random() * 7, energy: 0.6 + Math.random() * 0.8 });
      color.setHex(palette[index % palette.length]).multiplyScalar(0.3 + Math.random() * 0.35);
      mesh.setColorAt(index, color);
    });
    this.crowd = mesh;
    this.group.add(mesh);
  }

  private buildCeiling(): void {
    const truss = new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.7, roughness: 0.45 });
    for (let z = -12; z <= 12; z += 4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.3, 0.25), truss);
      beam.position.set(0, 12.5, z);
      this.group.add(beam);
    }
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2de).multiplyScalar(2.2), toneMapped: false });
    const housing = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.6, roughness: 0.5 });
    for (const x of [-4, 0, 4]) {
      for (const z of [-7, 0, 7]) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 0.5, 18), housing);
        can.position.set(x, 11.6, z);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), lamp);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(x, 11.34, z);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.4, 11, 24, 1, true), this.beams);
        beam.position.set(x * 0.95, 5.85, z * 0.95);
        this.group.add(can, lens, beam);
      }
    }
    // Championship banners.
    const banners: Array<[string, string, string]> = [['2019', 'CHAMPIONS', '#1f6fff'], ['2021', 'CHAMPIONS', '#ff6a2b'], ['2023', 'CHAMPIONS', '#2fbf71'], ['2025', 'CHAMPIONS', '#8a5cf6'], ['MVP', 'D. CROSS', '#c9a03c']];
    banners.forEach(([title, sub, color], index) => {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), new THREE.MeshStandardMaterial({ map: bannerTexture(title, sub, color), side: THREE.DoubleSide, roughness: 0.8 }));
      banner.position.set(-6 + index * 3, 10.8, -C.wallZ - 1.5);
      this.group.add(banner);
    });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 1 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 13;
    this.group.add(ceiling);
  }

  private buildFlashes(): void {
    const count = this.flashLife.length;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.flashes = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMap: { value: glowTexture() } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = 220.0*alpha/-mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(3.0)*texture2D(uMap, gl_PointCoord).a*vA, 1.0); }',
    }));
    this.flashes.frustumCulled = false;
    this.group.add(this.flashes);
  }

  excite(amount: number): void { this.excitement = Math.min(1.4, this.excitement + amount); }

  flashBurst(count: number): void {
    const position = this.flashes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < count; i += 1) {
      const slot = Math.floor(Math.random() * this.flashLife.length);
      const member = this.members[Math.floor(Math.random() * this.members.length)];
      if (!member) return;
      position.setXYZ(slot, member.x, member.y + 0.55, member.z);
      this.flashLife[slot] = 1;
    }
    position.needsUpdate = true;
  }

  update(dt: number, finish: boolean): void {
    this.time += dt;
    this.excitement = Math.max(finish ? 0.9 : 0.25, this.excitement - dt * 0.18);
    if (Math.random() < dt * (0.5 + this.excitement * 4)) this.flashBurst(1);
    const alpha = this.flashes.geometry.getAttribute('alpha') as THREE.BufferAttribute;
    for (let i = 0; i < this.flashLife.length; i += 1) {
      this.flashLife[i] = Math.max(0, this.flashLife[i] - dt * 7);
      alpha.setX(i, this.flashLife[i] ** 2);
    }
    alpha.needsUpdate = true;
    if (!this.crowd) return;
    const e = this.excitement;
    this.members.forEach((m, index) => {
      const bounce = Math.max(0, Math.sin(this.time * (3 + m.energy * 3) + m.phase)) * 0.15 * m.energy * e;
      const stand = e > 0.75 ? 0.15 * m.energy : 0;
      this.dummy.position.set(m.x, m.y + bounce + stand, m.z);
      this.dummy.rotation.set(0, m.r + Math.sin(this.time * 0.8 + m.phase) * 0.1, Math.sin(this.time * 2 + m.phase) * 0.04 * e);
      this.dummy.scale.setScalar(m.s);
      this.dummy.updateMatrix();
      this.crowd!.setMatrixAt(index, this.dummy.matrix);
    });
    this.crowd.instanceMatrix.needsUpdate = true;
  }

  setShadows(enabled: boolean): void { this.sun.castShadow = enabled; }
}
