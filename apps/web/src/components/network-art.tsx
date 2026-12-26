import { Mark } from "./brand";

function Materials() {
  return (
    <defs>
      {Object.entries({
        face: ["#675eaa", "#302e52", "#191930", "#34305a"],
        left: ["#545183", "#383362", "#221f43", "#504386"],
        side: ["#282448", "#211d3c", "#171629", "#393264"],
        edge: ["#7a6bc0", "#e2ddff", "#9280f9", "#54439b"],
        glass: ["#dbd6ff", "#9681ff", "#7056cc", "#413584"],
        light: ["#f2efff", "#c3baff", "#8780e6", "#504294"],
        ink: ["#252341", "#100f26", "#19162e", "#2b2554"],
        silver: ["#9795bb", "#55557d", "#373751", "#8682b1"],
        lid: ["#8882dd", "#4e44a0", "#332c74", "#5543ae"],
        beam: ["#8d7aff", "#ede6ff", "#a792ff", "#795df7"],
      }).map(([id, colors]) => (
        <linearGradient
          id={id}
          key={id}
          x1="0%"
          y1="0%"
          x2={
            ["left", "side", "edge", "silver", "beam"].includes(id)
              ? "100%"
              : "75%"
          }
          y2={
            ["left", "side", "edge", "silver", "beam"].includes(id)
              ? "0%"
              : "100%"
          }
        >
          {colors.map((c, i) => (
            <stop stopColor={c} offset={i / (colors.length - 1)} key={c} />
          ))}
        </linearGradient>
      ))}
      <radialGradient id="haze">
        <stop stopColor="#7e62ff" stopOpacity=".55" />
        <stop offset=".55" stopColor="#694bfa" stopOpacity=".18" />
        <stop offset="1" stopColor="#7151fa" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="fade">
        <stop offset=".2" stopColor="white" />
        <stop offset=".62" stopColor="white" stopOpacity=".75" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <mask id="map-fade">
        <ellipse cx="350" cy="274" rx="425" ry="311" fill="url(#fade)" />
      </mask>
      <pattern
        id="floor"
        width="74"
        height="42"
        patternUnits="userSpaceOnUse"
        x="17"
        y="11"
      >
        <path
          d="M0 21 37 0 74 21 37 42Z"
          stroke="currentColor"
          opacity=".27"
          strokeWidth=".65"
          fill="none"
        />
        <path
          d="M34 0h6M37 -3v6M-3 21h6M0 18v6"
          stroke="currentColor"
          opacity=".6"
          strokeWidth=".85"
        />
        <circle cx="37" cy="42" r="1.2" fill="currentColor" />
      </pattern>
      <filter id="bloom" x="-80%" y="-100%" width="260%" height="300%">
        <feGaussianBlur stdDeviation="3.2" />
      </filter>
      <filter id="spread" x="-70%" y="-150%" width="240%" height="400%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <filter id="shadow" x="-40%" width="180%" y="-120%" height="340%">
        <feDropShadow
          dx="0"
          dy="11"
          stdDeviation="10"
          floodOpacity=".75"
          floodColor="#09051b"
        />
      </filter>
      <pattern id="vent" width="4" height="12" patternUnits="userSpaceOnUse">
        <rect fill="#0c0b20" width="1.8" height="10" rx=".8" />
      </pattern>
      <pattern id="keys" width="6.4" height="5" patternUnits="userSpaceOnUse">
        <rect
          width="5.4"
          height="4"
          rx=".7"
          fill="#18182c"
          stroke="#41405b"
          strokeWidth=".5"
        />
      </pattern>
    </defs>
  );
}

const diamond =
  "M-95 -5 -9 -51Q0 -56 9 -51L95 -5Q104 0 95 5L9 51Q0 56 -9 51L-95 5Q-104 0 -95 -5Z";
function Slab({
  y = 0,
  lit = false,
  top = false,
}: {
  y?: number;
  lit?: boolean;
  top?: boolean;
}) {
  return (
    <g transform={"translate(0 " + y + ")"} strokeLinejoin="round">
      <path
        d="M-99.5 0V16Q-99.5 19 -95 21L-9 67Q0 72 9 67L95 21Q99.5 19 99.5 16V0Z"
        fill="url(#side)"
        stroke="#7061b8"
        strokeWidth=".85"
      />
      <path
        d="M-99.5 0V16Q-99.5 19 -95 21L-9 67Q-4 69.5 0 69.5V53Z"
        fill="url(#left)"
      />
      <path d="M0 54v15M-99 1v15M99 1v15" stroke="#afa3ff" opacity=".7" />
      <path
        d="M-99 13Q-99 16 -95 18L-9 64Q0 69 9 64L95 18Q99 16 99 13"
        fill="none"
        stroke={lit ? "#9e8dff" : "#685aa8"}
        strokeWidth="1.2"
      />
      {lit && (
        <g>
          <path
            d="M-98 13 -8 61Q0 65 8 61L98 13"
            fill="none"
            stroke="#9372ff"
            strokeWidth="7"
            filter="url(#bloom)"
          />
          <path
            d="M-98 13 -8 61Q0 65 8 61L98 13"
            fill="none"
            stroke="url(#beam)"
            strokeWidth="2.2"
          />
        </g>
      )}
      <path
        d={diamond}
        fill={top ? "url(#lid)" : "url(#face)"}
        stroke={top ? "#e2dfff" : "url(#edge)"}
        strokeWidth={top ? 1.6 : 1}
      />
      <path
        d={diamond}
        transform="scale(.925)"
        stroke={top ? "#bab3ff" : "#8675d6"}
        fill="none"
        opacity=".83"
      />
      {top && (
        <>
          <path
            d={diamond}
            transform="scale(.88)"
            fill="url(#haze)"
            opacity=".55"
          />
          <path
            d="m-78 -7 64 -35M16 42 78 9"
            stroke="#bdb3ff"
            strokeWidth="1.2"
            opacity=".7"
          />
          <g transform="matrix(1.52 .81 -1.52 .81 -3 -32.5)" color="#f0efff">
            <Mark />
          </g>
        </>
      )}
      <g transform="matrix(1 .535 0 1 -92 8)">
        {[0, 6, 12].map((x) => (
          <rect
            key={x}
            width="3.5"
            height="2.8"
            rx="1"
            x={x}
            y="0"
            fill={x ? "#afa3ff" : "#fff"}
          />
        ))}
        <rect x="44" width="34" height="5" fill="url(#vent)" />
      </g>
      <g transform="matrix(1 -.535 0 1 14 49)">
        <rect width="45" height="4" fill="url(#vent)" />
        <rect x="60" y="1" rx="1" height="1.8" width="14" fill="#bcb4ff" />
      </g>
    </g>
  );
}

function Base({
  children,
  x,
  y,
}: {
  children: React.ReactNode;
  x: number;
  y: number;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <ellipse rx="117" ry="64" cy="10" fill="url(#haze)" opacity=".8" />
      <path
        d={diamond}
        transform="translate(0,11) scale(.8)"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity=".48"
        strokeDasharray="4 5"
      />
      <g filter="url(#shadow)">
        <g transform="scale(.645)">
          <Slab lit />
        </g>
        {children}
      </g>
    </g>
  );
}

function Laptop() {
  return (
    <g transform="translate(1 -6)">
      <path
        d="M-48 -5V-9L-14 -28L47 5V10L14 29Q11 31 7 29Z"
        fill="url(#silver)"
        stroke="#aaa6da"
        strokeWidth=".7"
      />
      <path
        d="M-48 -9 -14 -28 47 5 11 26Z"
        fill="#8887ac"
        stroke="#b3b6e7"
        strokeWidth=".85"
      />
      <g transform="matrix(.9 .49 -.87 .485 -14 -25)">
        <rect width="62" height="24" fill="url(#keys)" rx="1.5" />
        <rect
          x="21"
          y="26"
          width="20"
          height="9"
          fill="#6d6d8b"
          rx="1.5"
          stroke="#afacc7"
          strokeWidth=".75"
        />
      </g>
      <path
        d="M-14 -28 -20 -79Q-20 -83 -16 -84L41 -53Q45 -51 45 -47L51 2 47 5Z"
        fill="url(#silver)"
        stroke="#bcbbf7"
        strokeWidth=".85"
      />
      <g transform="matrix(1 .54 .115 1 -20 -82)">
        <rect width="62" height="54" rx="3.5" fill="#14142a" stroke="#8585bb" />
        <rect
          x="3.5"
          y="4"
          width="55"
          height="46"
          rx="1.5"
          fill="url(#ink)"
          stroke="#55518a"
        />
        <path
          d="M6 12h49M9 8h2m2 0h2m2 0h2"
          stroke="#8578d5"
          strokeWidth="1.6"
        />
        <g
          fill="none"
          stroke="#c3b5ff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m23 24 -8 7 8 7m16 -14 8 7 -8 7m-5 -17 -6 20" />
        </g>
      </g>
    </g>
  );
}
function Server() {
  return (
    <g transform="translate(0 -18) scale(.43 .47)">
      <Slab y={-4} />
      <Slab y={-32} />
      <Slab y={-60} />
      <Slab y={-88} />
      {[-4, -32, -60, -88].map((y) => (
        <g key={y} transform={"matrix(1 -.535 0 1 0 " + y + ")"}>
          <rect
            x="9"
            y="55"
            width="86"
            height="14"
            rx="2.5"
            fill="#13132a"
            stroke="#8b80bc"
            strokeWidth="1.5"
          />
          <path d="M17 62h5m5 0h5" strokeWidth="4" stroke="#b9b2ff" />
          <rect x="43" y="58" width="44" height="8" fill="#373357" />
        </g>
      ))}
      <path
        transform="translate(0 -88) scale(.86)"
        d={diamond}
        fill="url(#silver)"
        stroke="#c7baff"
        strokeWidth="1.5"
      />
      <g transform="matrix(1 -.54 1 .54 -25 -88)" fill="url(#vent)">
        <rect width="25" height="24" rx="3" />
      </g>
    </g>
  );
}
function Shield() {
  const path =
    "M0 -90Q17 -80 38 -81V-55Q38 -25 0 -6Q-38 -25 -38 -55V-81Q-17 -80 0 -90Z";
  return (
    <g transform="matrix(.92 .16 0 1 0 6)">
      <path
        d={path}
        transform="translate(7 -6)"
        fill="url(#light)"
        stroke="#d4d4ff"
        strokeWidth="1.5"
      />
      <path
        d={path}
        transform="translate(4 -3)"
        fill="url(#glass)"
        stroke="#bab1fe"
      />
      <path d={path} fill="url(#glass)" stroke="#d5ceff" strokeWidth="1.8" />
      <path
        d={path}
        transform="translate(0 -9) scale(.82)"
        fill="url(#lid)"
        stroke="#dbcfff"
        strokeWidth="1"
      />
      <path
        d="M0 -80Q-14 -72 -29 -73V-54Q-29 -32 0 -17Z"
        fill="#b1afff"
        opacity=".27"
      />
      <path
        d="m-14 -49 10 10 19 -23"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </g>
  );
}
function Trophy() {
  return (
    <g transform="translate(0 -5)">
      <path
        d="M-22 -9 -4 -18 24 -6 4 6 -22 -5Z"
        fill="url(#side)"
        stroke="#aea8ee"
      />
      <path
        d="M-22 -11 -4 -20 24 -8 4 2Z"
        fill="url(#silver)"
        stroke="#dad7ff"
      />
      <path
        d="M-5 -38V-22Q-5 -16 -13 -12Q-2 -4 14 -10Q5 -16 5 -22V-38Z"
        fill="url(#light)"
        stroke="#e0daff"
      />
      <path
        d="M-25 -78H-41Q-42 -46 -14 -48M25 -78H41Q42 -46 14 -48"
        fill="none"
        stroke="url(#light)"
        strokeWidth="5"
      />
      <path
        d="M-29 -85Q-29 -32 0 -30Q29 -32 29 -85Z"
        fill="url(#edge)"
        stroke="#c8bfff"
        strokeWidth="1.6"
      />
      <path
        d="M-22 -82Q-21 -52 -9 -42"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        opacity=".7"
      />
      <ellipse
        rx="29"
        ry="8"
        cy="-85"
        fill="url(#face)"
        stroke="#e4dcff"
        strokeWidth="2"
      />
      <path
        d="m3 -71 3.5 7.8 8 .6 -6 6.4 1.2 8 -7 -4 -7.5 3.1 1.7 -8 -5.4 -6.5 8 -.5Z"
        fill="#e8e7ff"
      />
    </g>
  );
}

const lines = [
  "M-32 95 47 140 47 186 147 243 147 297 35 361 35 417 -40 460",
  "M-18 268 64 221 116 251 116 280 19 335 -10 319",
  "M-22 70 66 120 66 70 157 18 254 73 319 36 281 14",
  "M47 10 125 54 125 90 231 150 300 111 300 73 373 32 441 71 533 19",
  "M632 37 584 64 540 39 478 74 478 114 421 146 421 185 349 226 285 190",
  "M753 92 650 150 650 203 569 249 570 292 648 337 648 401 747 458",
  "M760 210 683 254 626 222 598 239 598 279 710 343",
  "M170 540 240 500 240 460 350 398 460 460 460 490 555 544",
  "M41 478 172 552M66 490 113 463 169 495 300 421 350 449 408 416 523 481 614 430 715 488",
  "M348 569 348 525 405 493 405 470 354 441 293 476 293 492 224 531",
];
const cables = [
  "M151 157 228 201 228 229 352 299",
  "M554 150 479 193 479 227 352 299",
  "M565 388 489 345 435 345 352 299",
  "M142 386 218 343 274 343 352 299",
];
export function NetworkArt() {
  return (
    <svg
      className="network-art"
      viewBox="0 0 700 530"
      aria-hidden="true"
      overflow="visible"
    >
      <Materials />
      <g mask="url(#map-fade)">
        <rect width="920" x="-110" y="-50" height="640" fill="url(#floor)" />
        <ellipse
          cx="350"
          cy="268"
          rx="379"
          ry="265"
          fill="url(#haze)"
          opacity=".5"
        />
        <g fill="none" stroke="currentColor">
          {lines.map((d, i) => (
            <path
              key={i}
              d={d}
              opacity={i % 2 ? ".39" : ".58"}
              strokeWidth={i % 2 ? ".85" : "1.2"}
            />
          ))}
        </g>
        {[...Array(157)].map((_, i) => (
          <circle
            key={i}
            cx={(i * 173.95) % 733}
            cy={(i * 67.215 + i * i * 0.328) % 547}
            r={i % 7 ? 0.8 : 1.7}
            fill={i % 3 ? "currentColor" : "#dfd7ff"}
            opacity={0.35 + (i % 6) * 0.1}
          />
        ))}
        {[
          [47, 186],
          [116, 251],
          [66, 120],
          [254, 73],
          [300, 111],
          [421, 146],
          [478, 74],
          [650, 203],
          [598, 279],
          [648, 337],
          [405, 493],
          [240, 460],
          [113, 463],
          [169, 495],
          [285, 190],
          [460, 460],
          [147, 297],
          [626, 222],
          [350, 398],
          [584, 64],
          [489, 120],
        ].map(([x, y]) => (
          <g transform={"translate(" + x + " " + y + ")"} key={x + "." + y}>
            <circle r="6" fill="#9c86ff" opacity=".72" filter="url(#bloom)" />
            <circle r="2.45" fill="#c7baff" />
          </g>
        ))}
      </g>
      <ellipse cx="352" cy="304" rx="213" ry="115" fill="url(#haze)" />
      <g fill="none" strokeLinejoin="round">
        {cables.map((d, i) => (
          <g key={i}>
            <path d={d} stroke="#8c69ff" filter="url(#bloom)" strokeWidth="6" />
            <path d={d} stroke="#b6a4ff" strokeWidth="1.85" />
            <path
              d={d}
              stroke="currentColor"
              transform="translate(0 8)"
              opacity=".8"
              strokeWidth="1"
            />
            <path
              d={d}
              stroke="#fbfaff"
              strokeWidth="3.3"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="4 96"
              className="travel"
              style={{
                animationDelay: -i * 0.9 + "s",
                animationDirection: i % 2 ? "reverse" : "normal",
              }}
            />
          </g>
        ))}
      </g>
      <g transform="translate(352 295)">
        <path
          d={diamond}
          transform="scale(1.28)"
          stroke="#998af4"
          fill="#826bfa"
          fillOpacity=".1"
          strokeWidth=".9"
        />
        <path
          d={diamond}
          transform="scale(1.4)"
          fill="none"
          stroke="currentColor"
          strokeDasharray="3 6"
        />
        <ellipse
          rx="115"
          ry="55"
          fill="#7155ea"
          filter="url(#spread)"
          opacity=".65"
        />
        <g transform="translate(0 -23)" filter="url(#shadow)">
          <Slab lit />
          <Slab y={-24} lit />
          <Slab y={-48} lit top />
        </g>
      </g>
      <Base x={151} y={157}>
        <Laptop />
      </Base>
      <Base x={554} y={150}>
        <Server />
      </Base>
      <Base x={565} y={388}>
        <Shield />
      </Base>
      <Base x={142} y={386}>
        <Trophy />
      </Base>
    </svg>
  );
}
