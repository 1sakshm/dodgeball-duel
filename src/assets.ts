import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { publicPath } from './paths';

interface Entry { url: string; source: string; license: string; author: string }
interface Manifest { models: Record<string, Entry>; textures: Record<string, Entry>; audio: Record<string, Entry> }

export interface ModelAsset { scene: THREE.Group; animations: THREE.AnimationClip[] }
export interface AssetBundle {
  models: Record<string, ModelAsset>;
  textures: Record<string, THREE.Texture>;
  audio: Record<string, ArrayBuffer>;
  clips: Map<string, THREE.AnimationClip>;
  missing: string[];
}

/** Load every manifest entry independently: a broken optional asset never blocks play. */
export async function loadAssets(onProgress?: (fraction: number, label: string) => void): Promise<AssetBundle> {
  const bundle: AssetBundle = { models: {}, textures: {}, audio: {}, clips: new Map(), missing: [] };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  try {
    const response = await fetch(publicPath('assets/manifest.json'), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
    const manifest = await response.json() as Manifest;
    const jobs = [
      ...Object.entries(manifest.models).map(([key, entry]) => ({ kind: 'models' as const, key, entry })),
      ...Object.entries(manifest.textures).map(([key, entry]) => ({ kind: 'textures' as const, key, entry })),
      ...Object.entries(manifest.audio).map(([key, entry]) => ({ kind: 'audio' as const, key, entry })),
    ];
    let done = 0;
    await Promise.all(jobs.map(async ({ kind, key, entry }) => {
      try {
        const url = publicPath(entry.url);
        if (kind === 'models') {
          const gltf = await loader.loadAsync(url);
          bundle.models[key] = { scene: gltf.scene, animations: gltf.animations };
          for (const clip of gltf.animations) bundle.clips.set(clip.name, clip);
        } else if (kind === 'textures') {
          const texture = await new THREE.TextureLoader().loadAsync(url);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          bundle.textures[key] = texture;
        } else {
          const result = await fetch(url);
          if (!result.ok) throw new Error(`HTTP ${result.status}`);
          bundle.audio[key] = await result.arrayBuffer();
        }
      } catch (error) {
        bundle.missing.push(`${kind}.${key}`);
        console.warn(`[assets] ${kind}.${key} unavailable`, error);
      } finally {
        done += 1;
        onProgress?.(done / jobs.length, key);
      }
    }));
  } catch (error) {
    console.warn('[assets] manifest unavailable', error);
  }
  return bundle;
}
