import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AssetBundle } from '../assets';
import { CONFIG } from '../game/config';
import type { Appearance } from '../game/roster';
import type { Athlete, MatchState } from '../game/types';

/** Timing inside OverhandThrow: arm fully cocked, then the ball leaves the hand. */
const THROW_WINDUP = 0.44;
const THROW_RELEASE = 0.66;

interface Spring { value: number; velocity: number }
const stepSpring = (s: Spring, dt: number, k = 120, d = 12) => {
  s.velocity += (-k * s.value - d * s.velocity) * dt;
  s.value += s.velocity * dt;
};

/**
 * Paints a team kit onto the base body in the fragment shader, using the
 * bind-pose (T-pose) position of each vertex: jersey, sleeves, shorts, socks, shoes.
 */
function applyKit(material: THREE.MeshStandardMaterial, kit: number, trim: number, female: boolean): void {
  const uniforms = {
    uKit: { value: new THREE.Color(kit) },
    uTrim: { value: new THREE.Color(trim) },
    uShoe: { value: new THREE.Color(0xf2f2f2) },
    uFemale: { value: female ? 1 : 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBind;
        uniform vec3 uKit; uniform vec3 uTrim; uniform vec3 uShoe; uniform float uFemale;
        float band(float v, float a, float b, float soft) { return smoothstep(a - soft, a + soft, v) * (1.0 - smoothstep(b - soft, b + soft, v)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 p = vBind;
          float ax = abs(p.x);
          float s = 0.006;
          float collar = 1.49 - 0.05 * (1.0 - smoothstep(0.0, 0.09, ax));
          float torso = band(p.y, 0.97, collar, s) * (1.0 - smoothstep(0.235, 0.245, ax));
          float sleeve = band(p.y, 1.31, 1.62, s) * band(ax, 0.12, 0.40, s);
          float shirt = max(torso, sleeve);
          float shorts = band(p.y, 0.60, 1.0, s);
          float socks = band(p.y, 0.085, 0.34, s);
          float shoes = 1.0 - smoothstep(0.085 - s, 0.085 + s, p.y);
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float fabric = mix(0.78, 1.18, clamp(luma * 1.6, 0.0, 1.0));
          vec3 kitColor = uKit * fabric;
          // Trim: side panels, sleeve cuffs, collar, shorts hem and a chest band.
          float trimMask = max(max(band(ax, 0.17, 0.2, s) * torso, band(ax, 0.37, 0.4, s) * sleeve),
                           max(band(p.y, collar - 0.025, collar, s) * torso, band(p.y, 0.60, 0.635, s) * shorts));
          trimMask = max(trimMask, band(p.y, 1.17, 1.20, s) * torso);
          kitColor = mix(kitColor, uTrim * fabric, trimMask);
          vec3 shortsColor = mix(uKit * 0.55 * fabric, uTrim * fabric, band(ax, 0.17, 0.2, s) * shorts);
          diffuseColor.rgb = mix(diffuseColor.rgb, kitColor, shirt);
          diffuseColor.rgb = mix(diffuseColor.rgb, shortsColor, shorts * (1.0 - shirt));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93) * fabric, socks);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uShoe, uKit, band(p.y, 0.03, 0.05, 0.004)) * 0.9, shoes);
        }`);
  };
  material.customProgramCacheKey = () => `kit-${kit}-${trim}-${female}`;
}

export class AthleteRig {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private mixer?: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = '';
  private bones: Record<string, THREE.Object3D | undefined> = {};
  private time = Math.random() * 10;
  private yaw = 0;
  private readonly recoil: Spring = { value: 0, velocity: 0 };
  private readonly lean: Spring = { value: 0, velocity: 0 };
  private lastState = '';
  private wasCharging = false;
  readonly missing: string[] = [];

  constructor(private readonly assets: AssetBundle, private readonly look: Appearance, side: 'player' | 'opponent') {
    this.root.name = side;
    this.root.add(this.body);
    const source = assets.models[look.body === 'female' ? 'athleteFemale' : 'athleteMale'];
    if (source) this.build(source.scene);
    else this.buildFallback();
  }

  private build(source: THREE.Group): void {
    const model = cloneSkeleton(source) as THREE.Group;
    const female = this.look.body === 'female';
    const skin = this.assets.textures[`skin-${this.look.body}-${this.look.skin}`];
    let bodyMesh: THREE.SkinnedMesh | undefined;
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;
      const material = (object.material as THREE.MeshStandardMaterial).clone();
      const name = material.name.toLowerCase();
      if (name.includes('superhero')) {
        if (skin) material.map = skin;
        material.color.set(this.look.tint);
        applyKit(material, this.look.kit, this.look.trim, female);
        if (object instanceof THREE.SkinnedMesh) bodyMesh = object;
      } else if (name.includes('hair')) {
        material.color.set(this.look.hairColor).multiplyScalar(2.2);
      }
      object.material = material;
    });
    model.updateMatrixWorld(true);
    for (const name of ['Head', 'hand_r', 'hand_l', 'spine_02', 'spine_03', 'pelvis', 'neck_01']) this.bones[name] = model.getObjectByName(name);
    // Hair and beard, rebound to this body's skeleton.
    if (bodyMesh) {
      for (const key of [this.look.hair, this.look.beard ? 'hair-beard' : '']) {
        const hairAsset = key ? this.assets.models[key] : undefined;
        if (!hairAsset) continue;
        const hairScene = cloneSkeleton(hairAsset.scene);
        hairScene.traverse((object) => {
          if (!(object instanceof THREE.SkinnedMesh)) return;
          const bones = object.skeleton.bones.map((bone) => (model.getObjectByName(bone.name) as THREE.Bone | undefined) ?? bone);
          const mesh = object.clone() as THREE.SkinnedMesh;
          const material = (object.material as THREE.MeshStandardMaterial).clone();
          material.color.set(this.look.hairColor).multiplyScalar(2.4);
          mesh.material = material;
          mesh.castShadow = true;
          mesh.frustumCulled = false;
          mesh.bind(new THREE.Skeleton(bones, object.skeleton.boneInverses), object.bindMatrix);
          bodyMesh!.parent?.add(mesh);
        });
      }
    }
    this.body.add(model);
    this.mixer = new THREE.AnimationMixer(model);
  }

  private buildFallback(): void {
    const material = new THREE.MeshStandardMaterial({ color: this.look.kit, roughness: 0.6 });
    const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 6, 12), material);
    capsule.position.y = 0.9;
    capsule.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc8956d }));
    head.position.y = 1.65;
    this.body.add(capsule, head);
    this.bones.hand_r = capsule;
  }

  private action(name: string): THREE.AnimationAction | undefined {
    const existing = this.actions.get(name);
    if (existing) return existing;
    const clip = this.assets.clips.get(name);
    if (!clip || !this.mixer) {
      if (!this.missing.includes(name)) this.missing.push(name);
      return undefined;
    }
    const action = this.mixer.clipAction(clip);
    action.enabled = true;
    action.setEffectiveWeight(0);
    action.play();
    this.actions.set(name, action);
    return action;
  }

  /** Where the held ball sits: in the right hand. */
  handPosition(target: THREE.Vector3): THREE.Vector3 {
    const hand = this.bones.hand_r;
    if (hand) {
      hand.getWorldPosition(target);
      const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      return target.addScaledVector(forward, 0.06).add(new THREE.Vector3(0, -0.04, 0));
    }
    return target.copy(this.root.position).setY(1.2);
  }

  headPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.bones.Head ? this.bones.Head.getWorldPosition(target) : target.copy(this.root.position).setY(1.7);
  }

  impact(heavy: boolean): void {
    this.recoil.velocity -= heavy ? 9 : 5;
    this.lean.velocity += (Math.random() - 0.5) * 6;
  }

  private choose(a: Athlete, state: Readonly<MatchState>): { clip: string; loop: boolean; speed?: number; duration?: number; fixedTime?: number; key: string } {
    const over = state.phase === 'over';
    const won = over && state.result?.winner === a.side;
    if (a.state === 'ko') return { clip: 'Death01', loop: false, duration: 1.6, key: 'ko' };
    if (over) return won ? { clip: 'Dance_Loop', loop: true, key: 'dance' } : { clip: 'Idle_No_Loop', loop: true, key: 'sulk' };
    if (a.state === 'celebrate') return { clip: 'Yes', loop: true, key: 'yes' };
    if (state.phase === 'intro' || state.phase === 'ready') {
      return a.side === 'opponent' && state.round === 1 ? { clip: 'Idle_FoldArms_Loop', loop: true, key: 'fold' } : { clip: 'Idle_Loop', loop: true, key: 'idle' };
    }
    switch (a.state) {
      case 'pickup': return { clip: 'PickUp_Table', loop: false, duration: 0.5, key: 'pickup' };
      case 'charge': return { clip: 'OverhandThrow', loop: false, fixedTime: THROW_WINDUP * (0.35 + 0.65 * a.charge), key: 'charge' };
      case 'throw': return { clip: 'OverhandThrow', loop: false, key: 'throw' };
      case 'catch': return { clip: 'Sword_Block', loop: false, duration: 0.7, key: 'catch' };
      case 'dodge': return { clip: 'Roll', loop: false, duration: CONFIG.athlete.dodgeDuration * 1.25, key: 'dodge' };
      case 'duck': return Math.hypot(a.vx, a.vz) > 0.3 ? { clip: 'Crouch_Fwd_Loop', loop: true, speed: 1.4, key: 'crouch-move' } : { clip: 'Crouch_Idle_Loop', loop: true, key: 'crouch' };
      case 'hit': return { clip: a.stats.timesHit % 2 ? 'Hit_Chest' : 'Hit_Head', loop: false, duration: 0.5, key: 'hit' };
      case 'down': return a.stateTime < 0.75 ? { clip: 'Hit_Knockback', loop: false, duration: 0.75, key: 'down' } : { clip: 'LayToIdle', loop: false, duration: CONFIG.athlete.knockdown - 0.75, key: 'getup' };
      default: {
        const speed = Math.hypot(a.vx, a.vz);
        if (speed > 5.2) return { clip: 'Sprint_Loop', loop: true, speed: speed / 6.4, key: 'sprint' };
        if (speed > 0.4) return { clip: 'Jog_Fwd_Loop', loop: true, speed: Math.max(0.7, speed / 4.4), key: 'jog' };
        return { clip: a.ballId !== null ? 'Idle_Shield_Loop' : 'Idle_Loop', loop: true, key: a.ballId !== null ? 'ready' : 'idle' };
      }
    }
  }

  update(a: Athlete, state: Readonly<MatchState>, dt: number): void {
    this.time += dt;
    this.root.position.set(a.x, 0, a.z);
    // Face the opponent, but turn toward movement when running sideways or back.
    let yaw = a.facing;
    const speed = Math.hypot(a.vx, a.vz);
    const moving = speed > 0.6 && (a.state === 'move' || a.state === 'idle');
    let backpedal = false;
    if (moving) {
      const moveYaw = Math.atan2(a.vx, a.vz);
      let diff = Math.atan2(Math.sin(moveYaw - a.facing), Math.cos(moveYaw - a.facing));
      if (Math.abs(diff) > Math.PI * 0.62) { backpedal = true; diff = Math.atan2(Math.sin(diff + Math.PI), Math.cos(diff + Math.PI)); }
      yaw = a.facing + THREE.MathUtils.clamp(diff, -1.25, 1.25);
    }
    if (a.state === 'dodge') yaw = a.dodgeDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const delta = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += delta * Math.min(1, dt * (a.state === 'dodge' ? 30 : 14));
    this.root.rotation.y = this.yaw;

    stepSpring(this.recoil, dt);
    stepSpring(this.lean, dt);
    if (!this.mixer) { this.body.rotation.x = this.recoil.value * 0.1; return; }

    const choice = this.choose(a, state);
    const action = this.action(choice.clip);
    const restart = choice.key !== this.current || (a.state !== this.lastState && (a.state === 'hit' || a.state === 'throw' || a.state === 'dodge' || a.state === 'catch' || a.state === 'pickup'));
    if (action && restart) {
      const continuing = choice.key === 'throw' && this.wasCharging;
      action.reset();
      action.setLoop(choice.loop ? THREE.LoopRepeat : THREE.LoopOnce, choice.loop ? Infinity : 1);
      action.clampWhenFinished = !choice.loop;
      if (continuing) action.time = THROW_WINDUP;
      action.play();
      // Snappy actions cut in quickly; locomotion blends.
      const fast = ['throw', 'charge', 'hit', 'catch', 'dodge', 'pickup', 'down'].includes(choice.key);
      for (const [name, other] of this.actions) if (name !== choice.clip && fast) other.setEffectiveWeight(other.getEffectiveWeight() * 0.3);
      this.current = choice.key;
    }
    if (action) {
      const clip = action.getClip();
      if (choice.fixedTime !== undefined) { action.timeScale = 0; action.time += (choice.fixedTime - action.time) * Math.min(1, dt * 18); }
      else if (choice.key === 'throw') action.timeScale = action.time < THROW_RELEASE + 0.05 ? 2.6 : 1.6;
      else if (choice.duration) action.timeScale = clip.duration / choice.duration;
      else action.timeScale = (choice.speed ?? 1) * (backpedal ? -1 : 1);
    }
    this.wasCharging = choice.key === 'charge';
    this.lastState = a.state;
    const rate = 1 - Math.exp(-dt * (['throw', 'charge', 'hit', 'catch', 'dodge'].includes(choice.key) ? 30 : 10));
    for (const [name, act] of this.actions) {
      const target = name === choice.clip ? 1 : 0;
      act.setEffectiveWeight(act.getEffectiveWeight() + (target - act.getEffectiveWeight()) * rate);
    }
    this.mixer.update(dt);
    // Procedural layer: recoil and a little sway.
    this.body.rotation.x = this.recoil.value * 0.12;
    this.body.rotation.z = this.lean.value * 0.05;
    if (a.state === 'idle' && state.phase === 'live') this.body.position.y = Math.abs(Math.sin(this.time * 4)) * 0.015;
    else this.body.position.y = 0;
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
    });
  }
}
