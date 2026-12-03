const star = "M0-74C5-13 9-8 54 0 9 7 6 13 0 74-5 13-9 8-54 0-9-7-5-13 0-74Z";
const crystal = "M-2-56Q0-62 2-56L17-18 54-3Q60 0 54 3L17 17 3 55Q0 62-3 55L-17 17-54 3Q-60 0-54-3L-17-18Z";

function StarFace({ crystalCut }: { crystalCut: boolean }) {
  if (crystalCut) return (
    <g strokeLinejoin="round">
      <path d={crystal} fill="url(#star-ice)" fillOpacity=".9" stroke="var(--crystal-edge)" strokeWidth="1.1" />
      <path d="M0-57 1 0-16-17Z M1 0 54 0 16 16Z" fill="var(--crystal-shade)" opacity=".37" />
      <path d="M0-57 16-17 1 0Z M-54 0 1 0-16 16Z" fill="var(--crystal-shine)" opacity=".55" />
      <path d="M1 0 16 16 0 56Z" fill="var(--crystal-shine)" opacity=".32" />
      <path d={crystal} fill="url(#crystal-gloss)" />
      <path d="M0-52 1 0-49 0" fill="none" stroke="var(--crystal-shine)" strokeWidth=".9" />
    </g>
  );
  return <path d={star} fill="url(#star-ice)" />;
}

export function StarMark({ variant }: { variant: "aurora" | "letter" | "frost" }) {
  const aurora = variant === "aurora";
  const frost = variant === "frost";
  const rx = aurora ? 142 : frost ? 87 : 96;
  const ry = aurora ? 47 : frost ? 29 : 32;
  const tilt = aurora ? -14 : frost ? -32 : -25;
  return (
    <svg className={'orbit-mark mark-' + variant} aria-hidden="true" focusable="false"
      viewBox={aurora ? "-160 -96 320 192" : "-104 -78 208 156"} fill="none">
      <defs>
        <linearGradient id="star-ice" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="var(--star-high)" />
          <stop offset=".48" stopColor="var(--star-mid)" />
          <stop offset="1" stopColor="var(--star-low)" />
        </linearGradient>
        <linearGradient id="star-ring" x1="0" x2=".96" y1="0" y2=".7">
          <stop stopColor="var(--ring)" stopOpacity=".4" />
          <stop offset=".55" stopColor="var(--ring)" stopOpacity=".82" />
          <stop offset="1" stopColor="var(--ring)" />
        </linearGradient>
        {frost && (
          <radialGradient id="crystal-gloss" cx=".38" cy=".28" r=".72">
            <stop stopColor="var(--crystal-shine)" stopOpacity=".87" />
            <stop offset=".65" stopColor="var(--crystal-shine)" stopOpacity=".26" />
            <stop offset="1" stopColor="var(--crystal-shine)" stopOpacity="0" />
          </radialGradient>
        )}
        {aurora && (
          <radialGradient id="satellite-light">
            <stop stopColor="var(--star-high)" stopOpacity=".85" />
            <stop offset=".32" stopColor="var(--star-mid)" stopOpacity=".48" />
            <stop offset="1" stopColor="var(--star-mid)" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>
      <g transform={'rotate(' + tilt + ')'} stroke="url(#star-ring)" strokeWidth={aurora ? .85 : 1.8}>
        <ellipse id={aurora ? "satellite-orbit" : undefined} rx={rx} ry={ry} />
        <ellipse rx={rx * .75} ry={ry * .74} opacity={aurora ? .93 : .62} />
      </g>
      <StarFace crystalCut={frost} />
      {aurora ? (
        <g transform="rotate(-14)">
          <g className="orbit-satellite" transform="translate(100.41 33.23)">
            <circle r="12" fill="url(#satellite-light)" />
            <circle r="3.6" fill="var(--satellite)" />
          </g>
        </g>
      ) : (
        <g transform={'rotate(' + tilt + ')'}>
          <path d={'M' + (-rx) + ' 0a' + rx + ' ' + ry + ' 0 0 0 ' + (2 * rx) + ' 0'}
            stroke="var(--ring)" strokeWidth={frost ? 1.55 : 2.2} />
          {!frost && <g fill="var(--star-mid)"><circle cx="-66" cy="23.2" r="6" /><circle cx="63" cy="-24" r="4.4" /></g>}
        </g>
      )}
    </svg>
  );
}
