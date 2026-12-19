// Copies the MediaPipe WebAssembly files next to the face model so the selfie step loads everything from our own
// origin (no CDN, no third party sees the camera page). Run by `postinstall`; the generated folder is git-ignored.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const from = path.join(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const to = path.join(process.cwd(), 'public', 'shield', 'wasm');
if (existsSync(from)) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
} else {
  console.warn('copy-shield-assets: @mediapipe/tasks-vision is not installed; the selfie step will not load its models.');
}
