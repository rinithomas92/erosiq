import 'server-only';
import type { EventName } from '@erosiq/content';
import { withUser } from '../client';
import { events } from '../schema';

/** Product analytics (architecture: `events`): the event name only, never answer content or free text. */
export async function recordEvent(userId: string, name: EventName): Promise<void> {
  await withUser(userId, (tx) => tx.insert(events).values({ name }).then(() => undefined));
}
