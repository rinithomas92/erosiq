import 'server-only';
import { requireUser } from '@/server/auth/session';
import { adminView } from '@/server/domain/ops';

export async function adminPage() {
  const user = await requireUser();
  return adminView(user.id);
}
