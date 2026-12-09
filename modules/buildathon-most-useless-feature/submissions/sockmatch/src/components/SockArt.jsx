import { useId } from "react";

const SOCK_PATH =
  "M70 20 H122 V106 Q122 118 136 124 L172 140 Q192 150 186 168 Q182 180 164 180 H88 Q70 180 70 160 Z";

export default function SockArt({ color = "#ff6b6b", pattern = "solid", flip = false }) {
  const id = useId().replace(/:/g, "");
  const clipId = `sock-clip-${id}`;

  return (
    <svg className="sock-art" viewBox="39 0 180 200" role="img" aria-label="A lonely sock">
      <defs>
        <clipPath id={clipId}>
          <path d={SOCK_PATH} />
        </clipPath>
      </defs>

      <g transform={flip ? "translate(258 0) scale(-1 1)" : undefined}>
        <ellipse cx="129" cy="192" rx="62" ry="5" fill="rgba(0,0,0,0.14)" />

        <g clipPath={`url(#${clipId})`}>
          <rect x="60" y="10" width="140" height="180" fill={color} />

          {pattern === "stripes" &&
            [54, 78, 102, 126, 150].map((y) => (
              <rect key={y} x="60" y={y} width="140" height="10" fill="rgba(255,255,255,0.45)" />
            ))}

          {pattern === "dots" &&
            [90, 112, 134, 156, 178].flatMap((x) =>
              [58, 88, 118, 148, 172].map((y) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="rgba(255,255,255,0.55)" />
              ))
            )}

          {pattern === "argyle" &&
            [96, 132, 168].flatMap((cx) =>
              [64, 100, 136, 172].map((cy) => (
                <rect
                  key={`${cx}-${cy}`}
                  x={cx - 9}
                  y={cy - 9}
                  width="18"
                  height="18"
                  transform={`rotate(45 ${cx} ${cy})`}
                  fill="rgba(255,255,255,0.4)"
                />
              ))
            )}

          {pattern === "holes" && (
            <>
              <circle cx="100" cy="62" r="9" fill="rgba(0,0,0,0.35)" />
              <circle cx="150" cy="150" r="11" fill="rgba(0,0,0,0.35)" />
              <circle cx="110" cy="142" r="7" fill="rgba(0,0,0,0.35)" />
            </>
          )}

          {/* toe cap and cuff */}
          <rect x="150" y="125" width="50" height="65" fill="rgba(255,255,255,0.28)" />
          <rect x="60" y="20" width="70" height="22" fill="rgba(255,255,255,0.6)" />
        </g>
      </g>
    </svg>
  );
}