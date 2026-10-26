import { redirect } from 'next/navigation';

// The old combined page (wireframe 02) now redirects to Sign in, which links to Sign up (D-090).
export default function AuthPage() {
  redirect('/sign-in');
}
