import { useId } from "react";

/** Small object illustrations, drawn specifically for the three games. */
export function GameIcon({ game }: { game: "arrows" | "pairs" | "battles" }) {
  const id = useId().replace(/:/g, "");
  return <span className={`play-game-icon play-game-icon--${game}`} aria-hidden="true">
    <svg viewBox="0 0 72 72" fill="none" focusable="false">
      <defs>
        <linearGradient id={`${id}-paper`} x1="14" y1="12" x2="55" y2="62" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset="1" stopColor="#dce5ee"/></linearGradient>
        <linearGradient id={`${id}-metal`} x1="21" y1="15" x2="48" y2="47" gradientUnits="userSpaceOnUse"><stop stopColor="#f8fcff"/><stop offset=".45" stopColor="#c7d8e4"/><stop offset=".5" stopColor="#8da4b8"/><stop offset="1" stopColor="#eef5fa"/></linearGradient>
        <linearGradient id={`${id}-blue`} x1="16" y1="17" x2="52" y2="56" gradientUnits="userSpaceOnUse"><stop stopColor="#4e86af"/><stop offset="1" stopColor="#234866"/></linearGradient>
      </defs>
      <ellipse cx="36" cy="61" rx="23" ry="4" fill="#243849" opacity=".12"/>
      {game === "arrows" ? <>
        <rect x="12" y="13" width="48" height="45" rx="11" fill="#b8c8d3"/>
        <rect x="12" y="10" width="48" height="45" rx="11" fill={`url(#${id}-paper)`} stroke="#fff"/>
        <g fill="#c6d3dc">{[23,35,47].flatMap(x => [21,33,45].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4"/>))}</g>
        <path d="M23 44V33H46V21M39 27l7-7 7 7" stroke="#163c56" strokeOpacity=".15" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2)"/>
        <path d="M23 44V33H46V21M39 27l7-7 7 7" stroke="#366b8c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      </> : game === "pairs" ? <>
        <g transform="rotate(-14 29 37)"><rect x="13" y="15" width="31" height="43" rx="6" fill="#b5c6d3"/><rect x="13" y="12" width="31" height="43" rx="6" fill={`url(#${id}-blue)`} stroke="#7396af"/><rect x="17" y="16" width="23" height="35" rx="3" stroke="#c0d7e7" strokeOpacity=".5"/><path d="m28.5 25 7 8.5-7 8.5-7-8.5Z" fill="#d4e5ef"/></g>
        <g transform="rotate(12 45 39)"><rect x="29" y="19" width="31" height="43" rx="6" fill="#b9c5ce"/><rect x="29" y="16" width="31" height="43" rx="6" fill={`url(#${id}-paper)`} stroke="#fff"/><path d="m44.5 27 8 10-8 10-8-10Z" fill="#c17857"/><path d="m44.5 27 8 10h-8Z" fill="#dda98b"/></g>
      </> : <>
        <path d="M36 13 56 21v15c0 13-11 22-20 27-9-5-20-14-20-27V21Z" fill="#233c51" opacity=".12"/>
        <path d="m36 10 19 8v15c0 13-10 22-19 27-9-5-19-14-19-27V18Z" fill={`url(#${id}-blue)`} stroke="#6d8fa6"/>
        <path d="m36 15 14 6v12c0 10-7 18-14 22-7-4-14-12-14-22V21Z" stroke="#c9dbe7" strokeOpacity=".35"/>
        <g strokeLinejoin="round"><path d="m23 17 6 2 20 27-4 3-20-26Z" fill={`url(#${id}-metal)`} stroke="#8196a7" strokeWidth=".7"/><path d="m49 17-6 2-20 27 4 3 20-26Z" fill={`url(#${id}-metal)`} stroke="#8196a7" strokeWidth=".7"/><path d="m21 43 9 7m12 0 9-7" stroke="#d7b475" strokeWidth="4" strokeLinecap="round"/><path d="m25 49-4 5m26-5 4 5" stroke="#b6864d" strokeWidth="4" strokeLinecap="round"/></g>
      </>}
    </svg>
  </span>;
}
