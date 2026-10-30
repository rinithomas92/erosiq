import type { ReactNode } from 'react';

// Sign in and sign up: no big panel, the form card sits on the scene (UI brief G1).
export default function Layout({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col">{children}</div>;
}
