/** A bent-wire paperclip, drawn about 18 × 56 px. */
export function Paperclip({ style }: { style?: React.CSSProperties }) {
  return (
    <svg width="20" height="60" viewBox="0 0 20 60" aria-hidden="true" style={{ overflow: 'visible', filter: 'drop-shadow(1px 2px 1.5px rgba(0,0,0,0.35))', ...style }}>
      <defs>
        <linearGradient id="clipMetal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8d8f93" />
          <stop offset="0.45" stopColor="#e9eaec" />
          <stop offset="1" stopColor="#77797d" />
        </linearGradient>
      </defs>
      <path
        d="M8 20 V48 A3 3 0 0 0 14 48 V9 A5 5 0 0 0 4 9 V52 A6 6 0 0 0 16 52 V30"
        fill="none"
        stroke="url(#clipMetal)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}
