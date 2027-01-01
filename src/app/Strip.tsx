// The drawing on the first screen: loose clips on the left become one film on the right, its cuts standing on the beat.
export function Strip() {
  return (
    <svg className="ae-strip" viewBox="0 0 320 300" aria-hidden="true">
      <g stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
        <rect x="26" y="34" width="86" height="60" rx="9" fill="var(--primary)" transform="rotate(-9 69 64)" />
        <rect x="18" y="118" width="62" height="86" rx="9" fill="var(--accent)" transform="rotate(6 49 161)" />
        <rect x="70" y="196" width="86" height="60" rx="9" fill="var(--sage)" transform="rotate(-5 113 226)" />
        <rect x="176" y="22" width="122" height="216" rx="18" fill="var(--surface)" />
      </g>
      <path d="M52 76l16-22 13 15 9-9 12 16z" fill="var(--on-primary)" opacity=".85" />
      <circle cx="49" cy="150" r="13" fill="var(--on-accent)" opacity=".8" /><path d="M29 190c4-22 36-22 40 0z" fill="var(--on-accent)" opacity=".8" />
      <path d="M104 212l22 14-22 14z" fill="var(--ink)" />
      <rect x="188" y="34" width="98" height="66" rx="8" fill="var(--primary)" /><rect x="188" y="106" width="98" height="52" rx="8" fill="var(--accent)" /><rect x="188" y="164" width="98" height="62" rx="8" fill="var(--sage)" />
      <path d="M118 128h38m-12-12 12 12-12 12" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="var(--accent)">{[10, 22, 14, 30, 12, 24, 16, 34, 12, 22, 14, 28].map((h, i) => <rect key={i} x={178 + i * 10} y={288 - h} width="5" height={h} rx="2.5" />)}</g>
    </svg>
  );
}
