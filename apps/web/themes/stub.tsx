// Temporary stand-in until a theme's art exists; each theme's scene.tsx and moments.tsx replaces it.
import type { Moments, SceneModule } from './loaders';

const Nothing = () => null;
export const stubScene: SceneModule = { Backdrop: Nothing, Prop: Nothing, Pair: Nothing, Ambient: Nothing, Tile: Nothing };
export const stubMoments: Moments = {
  hero: Nothing, 'section-complete': Nothing, 'invite-sent': Nothing, waiting: Nothing, calculating: Nothing, results: Nothing, empty: Nothing,
};
