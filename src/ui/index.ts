import './style.css';
import { DodgeballUI } from './UI';
import type { UIHandle, UIHooks } from './types';

export function mountUI(root: HTMLElement, hooks: UIHooks): UIHandle { return new DodgeballUI(root, hooks); }
export type { UIControl, UIHandle, UIHooks, UISettings } from './types';
