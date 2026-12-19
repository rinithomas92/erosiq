// The three outside dependencies of ErosShield, each behind an interface with a free dev adapter. A real provider
// (an SMS gateway, an ID-verification vendor, a video-call service) is a new adapter plus an env var, nothing else.

export type OtpChannel = 'phone' | 'email';

/** Delivers a one-time code. Never logs or stores the code outside the adapter's own (dev-only) sink. */
export interface OtpSender {
  readonly name: string;
  send(msg: { channel: OtpChannel; target: string; code: string }): Promise<void>;
}

/** Outcomes the ID check can reach. UNDER_18 is the only one that blocks; the others lead to review, retry or appeal. */
export type IdOutcome = 'VERIFIED' | 'UNDER_18' | 'MISMATCH' | 'DOB_MISMATCH' | 'UNREADABLE' | 'INCONCLUSIVE';

export interface IdResult {
  outcome: IdOutcome;
  /** 0 to 1 */
  confidence: number;
  /** For the record: which provider and method produced the result. */
  method: string;
}

/**
 * Checks a government ID against the live selfie and reads the date of birth for the 18+ check. A real adapter
 * receives the images from the vendor's own hosted flow; ErosIQ never receives, stores or logs them.
 */
export interface IdVerificationProvider {
  readonly name: string;
  verify(input: { userId: string; claimedDob: string; simulate?: IdOutcome }): Promise<IdResult>;
}

export interface VideoRoom {
  available: boolean;
  ref: string | null;
  joinUrl: string | null;
}

/** Hosts the privacy-protected video introduction (Layer 5). The stub never starts a call. */
export interface VideoIntroProvider {
  readonly name: string;
  createRoom(introId: string): Promise<VideoRoom>;
}
