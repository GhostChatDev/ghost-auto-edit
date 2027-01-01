import type { ReactNode } from "react";

// Drawings in your style's colours, so a new project looks finished before you have photos. Swap one for a real photo
// with <Picture src="/photos/cafe.jpg" alt="..." />. Light comes from the left; the floor is always the same line.
const C = { ink: "var(--ink)", main: "var(--primary)", pop: "var(--accent)", soft: "var(--accent-soft)", sage: "var(--sage)", card: "var(--surface)", edge: "var(--surface-raised)" };
const dim = { fill: "var(--ink)", opacity: 0.14 };

const SCENES = {
  cup: <>
    <rect width="400" height="300" fill={C.soft} /><rect y="205" width="400" height="95" fill={C.sage} />
    <circle cx="318" cy="78" r="46" fill={C.pop} />
    <ellipse cx="206" cy="246" rx="122" ry="16" {...dim} /><ellipse cx="200" cy="236" rx="112" ry="17" fill={C.card} />
    <path d="M268 142h22a30 30 0 0 1 0 60h-30" fill="none" stroke={C.main} strokeWidth="15" />
    <path d="M124 122h152v50a62 62 0 0 1-62 62h-28a62 62 0 0 1-62-62Z" fill={C.main} /><path d="M236 122h40v50a62 62 0 0 1-62 62h-14c30-14 36-60 36-112Z" {...dim} />
    <ellipse cx="200" cy="122" rx="76" ry="15" fill={C.card} /><ellipse cx="200" cy="124" rx="64" ry="10" fill={C.ink} opacity=".75" />
    <path d="M172 92c-14-18 14-26 0-46M210 88c-14-18 14-26 0-46" fill="none" stroke={C.card} strokeWidth="8" strokeLinecap="round" />
  </>,
  plate: <>
    <rect width="400" height="300" fill={C.sage} /><ellipse cx="206" cy="164" rx="134" ry="122" {...dim} />
    <circle cx="200" cy="150" r="124" fill={C.card} /><circle cx="200" cy="150" r="90" fill={C.edge} />
    <path d="M132 158c0-46 40-72 78-64s62 40 54 78-42 50-80 46-52-26-52-60Z" fill={C.soft} />
    <circle cx="180" cy="136" r="24" fill={C.pop} /><circle cx="226" cy="156" r="20" fill={C.pop} /><circle cx="174" cy="184" r="16" fill={C.pop} />
    <path d="M206 108c22-20 42-12 46 4-18 14-36 10-46-4ZM146 164c-4-24 10-34 24-30 2 18-8 30-24 30ZM204 190c14-10 32-4 34 10-14 8-28 4-34-10Z" fill={C.main} />
    <path d="M44 60v180M32 60v40a12 12 0 0 0 24 0V60" fill="none" stroke={C.ink} strokeWidth="8" strokeLinecap="round" /><path d="M356 240V60c-20 10-24 60-18 90h18" fill={C.ink} stroke={C.ink} strokeWidth="6" strokeLinejoin="round" />
  </>,
  lamp: <>
    <rect width="400" height="300" fill={C.edge} /><path d="M146 116 60 252h280l-86-136Z" fill={C.soft} /><rect y="252" width="400" height="48" fill={C.sage} />
    <ellipse cx="206" cy="260" rx="66" ry="8" {...dim} /><rect x="194" y="112" width="12" height="134" fill={C.ink} /><rect x="152" y="242" width="96" height="14" rx="7" fill={C.ink} />
    <path d="M162 36h76l30 84H132Z" fill={C.pop} /><path d="M212 36h26l30 84h-40Z" {...dim} />
    <rect x="292" y="206" width="66" height="14" rx="3" fill={C.main} /><rect x="286" y="222" width="76" height="14" rx="3" fill={C.card} /><rect x="296" y="238" width="58" height="14" rx="3" fill={C.pop} />
  </>,
  vase: <>
    <rect width="400" height="300" fill={C.sage} /><rect y="226" width="400" height="74" fill={C.edge} /><ellipse cx="208" cy="260" rx="76" ry="11" {...dim} />
    <path d="M200 140C196 92 176 70 150 44M200 140c2-48 18-76 48-96M200 140c0-40-4-70 0-112" fill="none" stroke={C.main} strokeWidth="7" strokeLinecap="round" />
    <path d="M150 44c-28 4-40-14-34-32 24-2 38 10 34 32ZM248 44c0-24 16-36 36-30 0 22-14 34-36 30ZM176 92c-22 6-34-6-32-22 18-4 32 4 32 22ZM226 86c2-20 16-28 32-22-2 18-14 26-32 22Z" fill={C.main} />
    <circle cx="200" cy="30" r="20" fill={C.pop} /><circle cx="200" cy="30" r="7" fill={C.card} />
    <path d="M176 134h48c-4 22 38 44 38 82 0 28-22 42-62 42s-62-14-62-42c0-38 42-60 38-82Z" fill={C.card} /><path d="M212 134h12c-4 22 38 44 38 82 0 28-22 42-62 42 50-30 20-80 12-124Z" {...dim} /><path d="M142 196c34 14 82 14 116 0" fill="none" stroke={C.pop} strokeWidth="9" />
  </>,
  hills: <>
    <rect width="400" height="300" fill={C.soft} /><circle cx="290" cy="92" r="42" fill={C.pop} />
    <path d="M0 178 74 104l58 56 70-84 104 108 94-54v170H0Z" fill={C.sage} /><path d="m202 76 34 36-20 6-14-10-18 14-12-10Z" fill={C.card} />
    <path d="M0 226c80-50 150-30 220-4s120 10 180-20v98H0Z" fill={C.main} /><path d="M0 268c90-30 220-26 400 4v28H0Z" fill={C.ink} />
    <path d="m86 226 16-46 16 46ZM112 232l13-38 13 38Z" fill={C.ink} />
  </>,
  waves: <>
    <rect width="400" height="300" fill={C.ink} /><circle cx="200" cy="120" r="66" fill={C.pop} /><circle cx="70" cy="50" r="3" fill={C.card} /><circle cx="330" cy="40" r="4" fill={C.card} /><circle cx="300" cy="96" r="3" fill={C.card} /><circle cx="110" cy="100" r="3" fill={C.card} />
    <path d="M0 150c50-26 84 22 134 0s84 22 134 0 84 22 132-4v154H0Z" fill={C.main} /><path d="M0 196c50-26 84 22 134 0s84 22 134 0 84 22 132-4v108H0Z" fill={C.sage} /><path d="M0 244c50-26 84 22 134 0s84 22 134 0 84 22 132-4v60H0Z" fill={C.card} />
    <circle cx="182" cy="172" r="13" fill={C.ink} /><path d="M170 190q34-26 62-4" fill="none" stroke={C.ink} strokeWidth="12" strokeLinecap="round" />
  </>,
  stage: <>
    <rect width="400" height="300" fill={C.ink} /><path d="M90 0 20 220h150ZM310 0l70 220H230Z" fill={C.main} opacity=".8" /><path d="M200 0 130 230h140Z" fill={C.pop} opacity=".85" />
    <rect y="218" width="400" height="82" fill={C.edge} /><ellipse cx="200" cy="236" rx="86" ry="12" {...dim} />
    <path d="M200 116v116M170 232h60" stroke={C.ink} strokeWidth="8" strokeLinecap="round" /><rect x="184" y="70" width="32" height="54" rx="16" fill={C.card} stroke={C.ink} strokeWidth="6" /><path d="M184 98h32" stroke={C.ink} strokeWidth="5" />
    <path d="M0 300v-26a22 22 0 0 1 44 0 22 22 0 0 1 44-6 24 24 0 0 1 48 8 22 22 0 0 1 44-2 22 22 0 0 1 44 0 24 24 0 0 1 46-4 22 22 0 0 1 44 4 22 22 0 0 1 44-6 22 22 0 0 1 42 6v26Z" fill={C.ink} />
  </>,
  tap: <>
    <rect width="400" height="300" fill={C.soft} />{[0, 1, 2, 3].map((x) => [0, 1].map((y) => <rect key={`${x}${y}`} x={x * 104 - 6} y={y * 84 - 10} width="96" height="76" rx="6" fill={C.card} />))}
    <path d="M52 214h296l-22 66a20 20 0 0 1-20 14H94a20 20 0 0 1-20-14Z" fill={C.card} /><path d="M250 214h98l-22 66a20 20 0 0 1-20 14h-90c26-14 34-50 34-80Z" {...dim} /><rect x="36" y="202" width="328" height="16" rx="8" fill={C.ink} />
    <path d="M146 202v-86a46 46 0 0 1 92 0v18" fill="none" stroke={C.main} strokeWidth="26" /><rect x="222" y="128" width="32" height="16" rx="4" fill={C.ink} /><rect x="116" y="146" width="60" height="18" rx="9" fill={C.pop} />
    <path d="M238 156q15 22 0 32-15-10 0-32Z" fill={C.main} />
  </>,
  phone: <>
    <rect width="400" height="300" fill={C.main} /><circle cx="318" cy="70" r="80" fill={C.pop} /><circle cx="64" cy="250" r="90" fill={C.sage} />
    <g transform="rotate(8 200 160)"><rect x="140" y="28" width="130" height="264" rx="24" {...dim} /><rect x="132" y="20" width="130" height="264" rx="24" fill={C.ink} /><rect x="141" y="30" width="112" height="244" rx="16" fill={C.card} />
      <rect x="153" y="46" width="52" height="10" rx="5" fill={C.ink} /><rect x="153" y="68" width="88" height="66" rx="10" fill={C.soft} /><circle cx="197" cy="101" r="20" fill={C.pop} />
      {[0, 1, 2].map((n) => <g key={n} transform={`translate(0 ${n * 28})`}><circle cx="162" cy="156" r="9" fill={n ? C.sage : C.main} /><rect x="178" y="151" width={n === 1 ? 44 : 60} height="9" rx="4" fill={C.edge} /></g>)}
      <rect x="153" y="238" width="88" height="24" rx="12" fill={C.main} /></g>
  </>,
  book: <>
    <rect width="400" height="300" fill={C.sage} /><ellipse cx="204" cy="250" rx="150" ry="14" {...dim} />
    <path d="M200 96C160 66 104 66 56 82v158c48-16 104-14 144 12 40-26 96-28 144-12V82c-48-16-104-16-144 14Z" fill={C.main} /><path d="M200 104C164 78 114 76 70 90v136c44-12 94-10 130 14 36-24 86-26 130-14V90c-44-14-94-12-130 14Z" fill={C.card} /><path d="M200 104c12-9 26-15 42-18v136c-16 3-30 9-42 18Z" {...dim} />
    <path d="M92 118c28-6 56-4 84 8M92 144c28-6 56-4 84 8M92 170c28-6 48-4 64 2" fill="none" stroke={C.edge} strokeWidth="8" strokeLinecap="round" /><circle cx="272" cy="148" r="34" fill={C.pop} /><path d="M292 78v52l13-10 13 10V80Z" fill={C.pop} />
  </>,
  house: <>
    <rect width="400" height="300" fill={C.soft} /><circle cx="64" cy="70" r="34" fill={C.pop} /><path d="M0 214c90-30 260-34 400-6v92H0Z" fill={C.sage} /><ellipse cx="206" cy="258" rx="136" ry="12" {...dim} />
    <rect x="96" y="130" width="200" height="126" fill={C.card} /><path d="M244 130h52v126h-52Z" {...dim} /><path d="M76 136 196 50l120 86Z" fill={C.main} /><rect x="246" y="56" width="24" height="48" fill={C.ink} />
    <path d="M176 256v-62a22 22 0 0 1 44 0v62Z" fill={C.pop} /><circle cx="210" cy="222" r="3" fill={C.ink} />{[114, 236].map((x) => <g key={x}><rect x={x} y="158" width="44" height="44" rx="4" fill={C.ink} /><path d={`M${x + 22} 158v44M${x} 180h44`} stroke={C.card} strokeWidth="4" /></g>)}
    <path d="M348 258v-40" stroke={C.ink} strokeWidth="7" /><circle cx="348" cy="190" r="34" fill={C.main} /><path d="M0 270h400v30H0Z" fill={C.ink} />
  </>,
  flat: <>
    <rect width="400" height="300" fill={C.sage} /><circle cx="70" cy="66" r="30" fill={C.pop} /><rect x="24" y="130" width="96" height="140" fill={C.edge} /><rect x="286" y="100" width="90" height="170" fill={C.soft} />
    <rect x="106" y="36" width="190" height="234" fill={C.main} /><path d="M256 36h40v234h-40Z" {...dim} />{[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={126 + c * 56} y={56 + r * 48} width="36" height="28" rx="3" fill={(r + c) % 4 === 1 ? C.pop : C.card} />))}
    <path d="M176 270v-22a8 8 0 0 1 8-8h32a8 8 0 0 1 8 8v22Z" fill={C.ink} />{[142, 176, 210].map((y) => <rect key={y} x="306" y={y} width="50" height="14" rx="3" fill={C.card} />)}<rect y="268" width="400" height="32" fill={C.ink} />
  </>,
  weights: <>
    <rect width="400" height="300" fill={C.edge} /><circle cx="292" cy="92" r="60" fill={C.soft} /><rect y="226" width="400" height="74" fill={C.sage} /><ellipse cx="150" cy="248" rx="94" ry="12" {...dim} /><ellipse cx="302" cy="250" rx="76" ry="11" {...dim} />
    <path d="M118 124c-14-60 78-60 64 0" fill="none" stroke={C.ink} strokeWidth="20" strokeLinecap="round" /><path d="M150 108c54 0 82 40 82 78 0 26-14 48-30 60H98c-16-12-30-34-30-60 0-38 28-78 82-78Z" fill={C.main} /><circle cx="150" cy="184" r="30" fill={C.card} /><path d="M186 118c30 14 46 42 46 68 0 26-14 48-30 60h-34c36-30 40-86 18-128Z" {...dim} />
    <rect x="248" y="206" width="108" height="14" rx="7" fill={C.ink} /><rect x="238" y="178" width="20" height="70" rx="7" fill={C.pop} /><rect x="264" y="188" width="12" height="50" rx="5" fill={C.pop} /><rect x="328" y="188" width="12" height="50" rx="5" fill={C.pop} /><rect x="346" y="178" width="20" height="70" rx="7" fill={C.pop} />
  </>,
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof SCENES;
export const ARTS = Object.keys(SCENES) as ArtName[];

// Without `alt` it is decoration and screen readers skip it.
export const Art = ({ name, alt, className = "" }: { name: ArtName; alt?: string; className?: string }) => (
  <svg className={`art ${className}`} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}>{SCENES[name]}</svg>
);
// A photo that keeps its space while it loads, so the page doesn't jump. `first` for the big one at the top of a page.
export const Picture = ({ src, alt, w = 1600, h = 1200, first = false }: { src: string; alt: string; w?: number; h?: number; first?: boolean }) => (
  <img className="art" src={src} alt={alt} width={w} height={h} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} decoding="async" />
);
