// Plush picnic art parts: an original teddy and an original kitten on a pink gingham blanket, daisies, a basket,
// strawberries. Flat and cute; colours live here, never in UI components.
export const HEART = 'M0 9C-12 0-9-10-3-10-1-10 0-8 0-7 0-8 1-10 3-10 9-10 12 0 0 9Z';

export const C = {
  skyTop: '#d6ecf8',
  skyLow: '#e9f5fb',
  cloud: '#ffffff',
  sun: '#fddf8a',
  hillBack: '#c5e3ab',
  hillFront: '#acd49a',
  basket: '#c8955c',
  basketDark: '#a8743f',
  daisy: '#ffffff',
  daisyY: '#fbd978',
  daisyHeart: '#f1c35f',
  stem: '#86ad7c',
  blanket: '#f7b9bd',
  blanketLine: '#fbd7da',
  bear: '#c8965a',
  bearLight: '#f2dcc1',
  bearCheek: '#e9a58f',
  cat: '#f5c4a1',
  catEar: '#efa98a',
  nose: '#e0587a',
  eye: '#43344c',
  heart: '#e0587a',
  berry: '#e0587a',
  leaf: '#7fb069',
  wing: '#f7a1b9',
  wingY: '#fdcf72',
};

export function Daisy({ x, y, r = 26, color = C.daisy }: { x: number; y: number; r?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cy={-r * 0.62} r={r * 0.46} fill={color} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.34} fill={C.daisyHeart} />
    </g>
  );
}

export function Strawberry({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <path d="M-11 -6C-11 -14 11 -14 11 -6 11 8 3 16 0 16-3 16-11 8-11 -6Z" fill={C.berry} />
      <path d="M-8 -10L0 -6 8 -10 0 -16Z" fill={C.leaf} />
      <circle cx="-3" cy="0" r="1.2" fill={C.cloud} />
      <circle cx="3" cy="4" r="1.2" fill={C.cloud} />
    </g>
  );
}

export function Butterfly({ color = C.wing }: { color?: string }) {
  return (
    <g>
      <ellipse cx="-9" cy="-3" rx="10" ry="8" fill={color} />
      <ellipse cx="9" cy="-3" rx="10" ry="8" fill={color} />
      <rect x="-1.5" y="-6" width="3" height="14" rx="1.5" fill={C.eye} />
    </g>
  );
}

/** Teddy centred on (0,0): a round head with ears and a muzzle, about 110 wide. */
export function Teddy({ eyesClosed = false }: { eyesClosed?: boolean }) {
  return (
    <g>
      <circle cx="-42" cy="-40" r="21" fill={C.bear} />
      <circle cx="-42" cy="-40" r="11" fill={C.bearLight} />
      <circle cx="42" cy="-40" r="21" fill={C.bear} />
      <circle cx="42" cy="-40" r="11" fill={C.bearLight} />
      <ellipse cx="0" cy="0" rx="56" ry="50" fill={C.bear} />
      <ellipse cx="0" cy="14" rx="26" ry="20" fill={C.bearLight} />
      <circle cx="-34" cy="12" r="10" fill={C.bearCheek} opacity="0.7" />
      <circle cx="34" cy="12" r="10" fill={C.bearCheek} opacity="0.7" />
      {eyesClosed ? (
        <>
          <path d="M-28 -8Q-20 -2 -12 -8" stroke={C.eye} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M12 -8Q20 -2 28 -8" stroke={C.eye} strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="-20" cy="-6" r="5.5" fill={C.eye} />
          <circle cx="20" cy="-6" r="5.5" fill={C.eye} />
        </>
      )}
      <ellipse cx="0" cy="6" rx="8" ry="6" fill={C.eye} />
      <path d="M0 12V19M-8 22Q0 28 8 22" stroke={C.eye} strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Kitten centred on (0,0): pointed ears, whiskers, a heart-shaped nose. */
export function Kitten() {
  return (
    <g>
      <path d="M-48 -26L-34 -66 -10 -40Z" fill={C.cat} />
      <path d="M-40 -34L-34 -54 -22 -42Z" fill={C.catEar} />
      <path d="M48 -26L34 -66 10 -40Z" fill={C.cat} />
      <path d="M40 -34L34 -54 22 -42Z" fill={C.catEar} />
      <ellipse cx="0" cy="0" rx="54" ry="46" fill={C.cat} />
      <circle cx="-32" cy="12" r="9" fill={C.bearCheek} opacity="0.6" />
      <circle cx="32" cy="12" r="9" fill={C.bearCheek} opacity="0.6" />
      <circle cx="-20" cy="-4" r="5.5" fill={C.eye} />
      <circle cx="20" cy="-4" r="5.5" fill={C.eye} />
      <path d="M0 8c-6-5-9-1-5 2l5 4 5-4c4-3 1-7-5-2Z" fill={C.nose} transform="scale(0.8) translate(0 2)" />
      <path d="M-50 10L-30 14M-50 22L-30 20M50 10L30 14M50 22L30 20" stroke="#9c7d78" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

export function Blanket() {
  return (
    <g>
      <path d="M-150 60L-110 -10H150L110 60Z" fill={C.blanket} />
      <path d="M-48 -10L-62 60M32 -10L18 60M-130 25H130" stroke={C.blanketLine} strokeWidth="9" />
    </g>
  );
}

export function Basket() {
  return (
    <g>
      <path d="M-34 -52C-30 -92 30 -92 34 -52" fill="none" stroke={C.basketDark} strokeWidth="9" strokeLinecap="round" />
      <rect x="-62" y="-54" width="124" height="86" rx="14" fill={C.basket} />
    </g>
  );
}
