// An orthographic dot map of the Atlantic. Routes link teaching topics only.
const routes = [
  "M174 163 C286 5 436 36 485 170 S376 385 303 354",
  "M199 152 C48 240 75 343 281 318 S655 153 589 119 C555 97 516 100 473 105",
  "M183 208 C259 303 445 353 506 309 S517 151 414 106",
];

export function NetworkArt() {
  return (
    <div className="network-art" aria-hidden="true">
      <div className="earth" />
      <svg viewBox="0 0 700 530" fill="none">
        <g stroke="currentColor" strokeWidth="1">
          <circle
            cx="350"
            cy="265"
            r="224"
            strokeDasharray="1 6"
            opacity=".3"
          />
          <path
            d="M350 31v-14m-7 7h14M350 499v14m-7-7h14M118 265h-14m7-7v14M582 265h14m-7-7v14"
            opacity=".5"
          />
          <path
            d="M176 138C58 97 71 188 178 279S467 479 562 433Q623 401 538 318"
            strokeDasharray="4 5"
            opacity=".5"
          />
          <path
            d="M470 83C395 -20 247 78 199 265S247 521 353 476"
            strokeDasharray="3 6"
            opacity=".36"
          />
          {routes.map((d, i) => (
            <path
              key={d}
              d={d}
              opacity={i === 1 ? ".72" : ".42"}
              strokeWidth={i === 1 ? "1.45" : "1"}
            />
          ))}
        </g>
        <g stroke="var(--accent)" strokeLinecap="round" strokeWidth="5">
          {routes.map((d) => (
            <path
              key={d}
              className="travel"
              d={d}
              pathLength="100"
              strokeDasharray="0.1 99.9"
            />
          ))}
        </g>
        <g stroke="currentColor" opacity=".8">
          <path d="M110 118h65l73 64 M589 109h-79l-60 65 M596 389h-76l-73-64 M105 384h83l78-49" />
        </g>
      </svg>
    </div>
  );
}
