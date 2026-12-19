'use client';

// Client-side liveness for ErosShield Layer 2, using MediaPipe Face Landmarker (Apache-2.0, free, runs in the browser).
// Everything runs on the person's own device: no photo, no video and no frame is ever uploaded or stored. Only a verdict,
// a confidence figure and a 64-bit perceptual fingerprint (see `fingerprint`) go to the server.
//
// DEV PLACEHOLDER: client-side liveness can be spoofed. Whoever controls the browser controls this code and can send a
// "passed" result without showing a face (or hold up a screen showing a face doing the challenge). Before launch,
// replace it with a server-side liveness provider that receives the video stream and decides itself. The server still
// checks what it can: the challenge is one it issued, single-use and unexpired (server/domain/shield.ts, submitLiveness).

import type { FaceLandmarker } from '@mediapipe/tasks-vision';

export type ChallengeKind = 'blink' | 'turn_head' | 'smile';

export interface LivenessOutcome {
  passed: boolean;
  /** 0 to 1: how steadily a face was in view while the challenge ran, scaled by whether it was completed. */
  confidence: number;
  signature: string | null;
}

/** Lazy: the library, its WebAssembly and the model are fetched only when the person starts the check. */
export async function loadLandmarker(): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks('/shield/wasm');
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: '/shield/models/face_landmarker.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
}

const score = (cats: { categoryName: string; score: number }[] | undefined, name: string) => cats?.find((c) => c.categoryName === name)?.score ?? 0;

/** Head turn in degrees about the vertical axis, from the face transformation matrix (column-major 4x4). */
export function yawDegrees(m: ArrayLike<number>): number {
  return (Math.atan2(-m[2]!, Math.hypot(m[0]!, m[1]!)) * 180) / Math.PI;
}

/** Tracks one challenge frame by frame. Pure state machine so it can be tested without a camera. */
export class ChallengeTracker {
  private closed = false;
  private blinks = 0;
  private turned = false;
  private smileFrames = 0;
  done = false;
  constructor(readonly kind: ChallengeKind) {}

  update(f: { blinkL: number; blinkR: number; smileL: number; smileR: number; yaw: number }): void {
    if (this.done) return;
    if (this.kind === 'blink') {
      const b = (f.blinkL + f.blinkR) / 2;
      if (!this.closed && b > 0.55) this.closed = true;
      else if (this.closed && b < 0.3) {
        this.closed = false;
        this.blinks += 1;
        if (this.blinks >= 2) this.done = true;
      }
    } else if (this.kind === 'turn_head') {
      if (!this.turned && Math.abs(f.yaw) > 20) this.turned = true;
      else if (this.turned && Math.abs(f.yaw) < 10) this.done = true;
    } else {
      this.smileFrames = (f.smileL + f.smileR) / 2 > 0.55 ? this.smileFrames + 1 : 0;
      if (this.smileFrames >= 6) this.done = true;
    }
  }
}

/**
 * A 64-bit difference hash of the face crop: a 9x8 grey thumbnail, one bit per "is this pixel brighter than its right
 * neighbour". It cannot be turned back into a picture. It can only notice that the same photo is reused on another
 * account; it is not a face-recognition template and says nothing about who someone is.
 */
export function fingerprint(video: HTMLVideoElement, box: { x: number; y: number; w: number; h: number }): string | null {
  try {
    const c = document.createElement('canvas');
    c.width = 9;
    c.height = 8;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    ctx.drawImage(video, box.x * vw, box.y * vh, box.w * vw, box.h * vh, 0, 0, 9, 8);
    const d = ctx.getImageData(0, 0, 9, 8).data;
    let bits = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = (y * 9 + x) * 4;
        const j = (y * 9 + x + 1) * 4;
        const a = d[i]! * 0.299 + d[i + 1]! * 0.587 + d[i + 2]! * 0.114;
        const b = d[j]! * 0.299 + d[j + 1]! * 0.587 + d[j + 2]! * 0.114;
        bits += a > b ? '1' : '0';
      }
    }
    let hex = '';
    for (let k = 0; k < 64; k += 4) hex += parseInt(bits.slice(k, k + 4), 2).toString(16);
    c.width = 0; // release the canvas
    return hex;
  } catch {
    return null;
  }
}

/** Runs one challenge against the live video. Resolves when it is completed or the time is up. Nothing is recorded. */
export function runChallenge(landmarker: FaceLandmarker, video: HTMLVideoElement, kind: ChallengeKind, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<LivenessOutcome> {
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const tracker = new ChallengeTracker(kind);
  const start = performance.now();
  let frames = 0;
  let seen = 0;
  let signature: string | null = null;
  return new Promise((resolve) => {
    const finish = () => {
      const presence = frames ? seen / frames : 0;
      resolve(tracker.done ? { passed: true, confidence: Math.min(1, 0.6 + 0.4 * presence), signature } : { passed: false, confidence: Math.min(0.55, presence * 0.5), signature: null });
    };
    const tick = () => {
      if (opts.signal?.aborted || tracker.done || performance.now() - start > timeoutMs) return finish();
      if (video.readyState >= 2) {
        frames += 1;
        const r = landmarker.detectForVideo(video, performance.now());
        const face = r.faceLandmarks?.[0];
        if (face) {
          seen += 1;
          const cats = r.faceBlendshapes?.[0]?.categories;
          const m = r.facialTransformationMatrixes?.[0]?.data;
          const yaw = m ? yawDegrees(m) : 0;
          if (!signature && Math.abs(yaw) < 12 && score(cats, 'eyeBlinkLeft') < 0.3) {
            const xs = face.map((p) => p.x);
            const ys = face.map((p) => p.y);
            const x = Math.max(0, Math.min(...xs));
            const y = Math.max(0, Math.min(...ys));
            signature = fingerprint(video, { x, y, w: Math.min(1 - x, Math.max(...xs) - x), h: Math.min(1 - y, Math.max(...ys) - y) });
          }
          tracker.update({ blinkL: score(cats, 'eyeBlinkLeft'), blinkR: score(cats, 'eyeBlinkRight'), smileL: score(cats, 'mouthSmileLeft'), smileR: score(cats, 'mouthSmileRight'), yaw });
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
