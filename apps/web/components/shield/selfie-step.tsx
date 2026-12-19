'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, ScanFace } from 'lucide-react';
import { SHIELD_STEPS as T } from '@erosiq/content';
import { getLivenessChallenge, giveSelfieConsent, noCamera, sendLivenessResult } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';
import { FormProblem, ShieldCard } from './ui';
import type { ChallengeKind } from './liveness';

// Layer 2: consent first, then a short live camera check with a random challenge. The camera runs in this tab only; no frame
// leaves it. The server issues the challenge and checks it is single-use and unexpired.
// DEV PLACEHOLDER: the verdict is decided here, in the browser, so it can be spoofed (see liveness.ts and decisions D-099).

type Phase = 'consent' | 'ready' | 'loading' | 'running' | 'result';

export function SelfieStep({ consented, devTools }: { consented: boolean; devTools: boolean }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<Phase>(consented ? 'ready' : 'consent');
  const [agree, setAgree] = useState(false);
  const [kind, setKind] = useState<ChallengeKind | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stopCamera = useCallback(() => {
    abort.current?.abort();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);
  useEffect(() => stopCamera, [stopCamera]);

  async function consent() {
    setBusy(true);
    const r = await giveSelfieConsent();
    setBusy(false);
    if (!r.ok) return setProblem('That didn’t work. Please try again.');
    setPhase('ready');
  }

  async function sendResult(c: { nonce: string; kind: ChallengeKind }, o: { passed: boolean; confidence: number; signature: string | null }) {
    const r = await sendLivenessResult({ nonce: c.nonce, kind: c.kind, passed: o.passed, confidence: o.confidence, signature: o.signature });
    stopCamera();
    if (!r.ok) {
      setProblem(r.reason === 'invalid-challenge' ? 'That check timed out. Please start again.' : 'That didn’t work. Please try again.');
      return setPhase('ready');
    }
    if (r.outcome === 'passed') {
      setNote(T.passedLive);
      return router.push('/shield/verify');
    }
    setNote(r.outcome === 'inconclusive' ? T.inconclusiveLive : T.failedLive);
    // After repeated failures the server routes the person to Needs Review.
    if (r.level === 'NEEDS_REVIEW') return router.push('/shield/status');
    setPhase('ready');
  }

  async function start() {
    setProblem(null);
    setNote(null);
    const c = await getLivenessChallenge();
    if (!c.ok) return setProblem('That didn’t work. Please try again.');
    setKind(c.kind);
    setPhase('loading');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) throw new Error('no video element');
      v.srcObject = stream;
      await v.play();
    } catch {
      stopCamera();
      setProblem(T.cameraDenied);
      return setPhase('ready');
    }
    try {
      // Lazy: the face model and its WebAssembly load here, only on this page and only now.
      const { loadLandmarker, runChallenge } = await import('./liveness');
      const lm = await loadLandmarker();
      abort.current = new AbortController();
      setPhase('running');
      const out = await runChallenge(lm, videoRef.current!, c.kind, { signal: abort.current.signal });
      lm.close();
      setPhase('result');
      await sendResult({ nonce: c.nonce, kind: c.kind }, out);
    } catch {
      stopCamera();
      setProblem('The check could not start on this device. You can try again, or choose “I can’t use a camera”.');
      setPhase('ready');
    }
  }

  /** Development only: sends a passing verdict without the camera, so the rest of the flow can be tried. Never shown in production. */
  async function devPass() {
    setBusy(true);
    const c = await getLivenessChallenge();
    if (c.ok) {
      const sig = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      await sendResult({ nonce: c.nonce, kind: c.kind }, { passed: true, confidence: 0.9, signature: sig });
    }
    setBusy(false);
  }

  async function skip() {
    setBusy(true);
    stopCamera();
    await noCamera();
    router.push('/shield/status');
  }

  if (phase === 'consent') {
    return (
      <ShieldCard>
        <h2 className="font-display text-title font-medium">{T.consentTitle}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-base">
          {T.consentPoints.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <label className="flex min-h-12 items-start gap-3 rounded-panel border border-line px-4 py-3">
          <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--accent)" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{T.consentCheck}</span>
        </label>
        {problem && <FormProblem>{problem}</FormProblem>}
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void consent()} disabled={!agree || busy}>
            <Camera aria-hidden /> {T.consentButton}
          </Button>
          <Button variant="quiet" onClick={() => void skip()} disabled={busy}>
            {T.noCamera}
          </Button>
        </div>
        <p className="text-small text-muted">{T.noCameraNote}</p>
      </ShieldCard>
    );
  }

  const live = phase === 'loading' || phase === 'running' || phase === 'result';
  return (
    <ShieldCard>
      <h2 className="font-display text-title font-medium">{T.selfieTitle}</h2>
      <p className="text-muted">{T.selfieLead}</p>
      {/* The camera frame: a solid surface with a thick border, so it reads the same on every theme. */}
      <div className={`relative mx-auto aspect-[4/3] w-full max-w-[420px] overflow-hidden rounded-card border-2 border-fg bg-tint ${live ? '' : 'grid place-items-center'}`}>
        <video ref={videoRef} playsInline muted className={`h-full w-full -scale-x-100 object-cover ${live ? '' : 'hidden'}`} aria-label="Your camera preview" />
        {!live && <ScanFace aria-hidden className="size-16 text-muted" strokeWidth={1.4} />}
      </div>
      <div aria-live="polite" className="min-h-14 rounded-panel border border-line bg-tint px-4 py-3 text-center text-lead font-semibold">
        {phase === 'loading' && T.modelLoading}
        {phase === 'running' && kind && T.challenge[kind]}
        {phase === 'result' && T.doing}
        {phase === 'ready' && (note ?? T.cameraWaiting)}
      </div>
      {problem && <FormProblem>{problem}</FormProblem>}
      <div className="flex flex-wrap items-center gap-3">
        {phase === 'ready' && (
          <Button onClick={() => void start()}>
            <Camera aria-hidden /> {note ? 'Try again' : 'Open my camera'}
          </Button>
        )}
        <Button variant="quiet" onClick={() => void skip()} disabled={busy}>
          {T.noCamera}
        </Button>
        {devTools && (
          <Button variant="secondary" size="sm" onClick={() => void devPass()} disabled={busy}>
            Dev only: send a passing result
          </Button>
        )}
      </div>
    </ShieldCard>
  );
}
