/**
 * Hand-drawn decorations.
 *
 * These paths are lifted verbatim from the reference build so the doodles
 * match stroke weight, curvature and viewBox exactly. Every shape draws with
 * `currentColor` so it can be tinted per surface.
 */

type DoodleProps = {
  className?: string;
  strokeWidth?: number;
};

const base = (strokeWidth: number) => ({
  fill: "transparent",
  stroke: "currentColor",
  strokeWidth,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function Sparkle({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path
        d="M 10 1.25 C 9.167 7.083 7.917 8.333 2.083 10 C 7.917 10.417 9.167 12.083 10 18.333 C 10.833 12.083 12.083 10.833 17.917 10 C 12.083 9.167 10.833 7.5 10 1.25 Z"
        {...base(strokeWidth)}
      />
      <path
        d="M 15.417 1.667 L 15.833 4.167 L 18.333 4.583 L 15.833 5 L 15.417 7.5 L 15 5 L 12.5 4.583 L 15 4.167 Z"
        {...base(strokeWidth)}
      />
    </svg>
  );
}

export function SparkleLarge({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M 16 2 C 14.667 11.333 12.667 13.333 3.333 16 C 12.667 16.667 14.667 19.333 16 29.333 C 17.333 19.333 19.333 17.333 28.667 16 C 19.333 14.667 17.333 12 16 2 Z"
        {...base(strokeWidth)}
      />
      <path
        d="M 24.667 2.667 L 25.333 6.667 L 29.333 7.333 L 25.333 8 L 24.667 12 L 24 8 L 20 7.333 L 24 6.667 Z"
        {...base(strokeWidth)}
      />
    </svg>
  );
}

export function Heart({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <path
        d="M 14 22.75 C -1.75 12.833 4.667 2.917 13.417 9.917 C 21.583 -0.583 32.667 12.833 14 22.75 Z"
        {...base(strokeWidth)}
      />
    </svg>
  );
}

export function CurvedArrow({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 34 34" className={className} aria-hidden="true">
      <path
        d="M 2.833 5.667 C 2.833 26.208 17.708 30.458 28.333 13.458"
        {...base(strokeWidth)}
      />
      <path
        d="M 20.542 16.292 L 29.042 12.042 L 29.75 21.25"
        {...base(strokeWidth)}
      />
    </svg>
  );
}

export function Laptop({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M 8 9 C 7 8 6 10 6 12 L 8 33 L 39 32 L 41 9 Z"
        {...base(strokeWidth)}
      />
      <path
        d="M 8 33 L 3 39 C 15 42 32 41 45 38 L 39 32"
        {...base(strokeWidth)}
      />
      <path d="M 20 17 L 15 22 L 21 26" {...base(strokeWidth)} />
      <path d="M 28 16 L 33 21 L 28 26" {...base(strokeWidth)} />
    </svg>
  );
}

export function Bow({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M 24 25 C 0 2 0 39 23 26 C 46 2 48 39 25 26"
        {...base(strokeWidth)}
      />
      <path d="M 23 27 C 23 34 19 38 15 42" {...base(strokeWidth)} />
      <path d="M 26 27 C 26 35 31 39 35 40" {...base(strokeWidth)} />
    </svg>
  );
}

export function Flower({ className, strokeWidth = 1.3 }: DoodleProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M 24 19 C 11 0 9 18 18 24 C 0 28 15 42 24 30 C 27 48 43 32 30 24 C 48 20 34 5 24 19 Z"
        {...base(strokeWidth)}
      />
      <path
        d="M 22 23 C 27 20 29 27 24 28 C 20 28 20 24 22 23 Z"
        {...base(strokeWidth)}
      />
    </svg>
  );
}

/** The archly mark: a hand-drawn A with three branch nodes. */
export function ArchlyMark({
  className,
  strokeWidth = 3,
  filled = true,
}: DoodleProps & { filled?: boolean }) {
  return (
    <svg viewBox="0 0 27 29" className={className} aria-hidden="true">
      <path d="M 5 23 L 13.5 6 L 22 23" {...base(strokeWidth)} />
      <path d="M 9 16 L 22 16" {...base(strokeWidth)} />
      {filled && (
        <>
          <path
            d="M 5 20 C 6.657 20 8 21.343 8 23 C 8 24.657 6.657 26 5 26 C 3.343 26 2 24.657 2 23 C 2 21.343 3.343 20 5 20 Z"
            fill="currentColor"
          />
          <path
            d="M 13.5 3 C 15.157 3 16.5 4.343 16.5 6 C 16.5 7.657 15.157 9 13.5 9 C 11.843 9 10.5 7.657 10.5 6 C 10.5 4.343 11.843 3 13.5 3 Z"
            fill="currentColor"
          />
          <path
            d="M 22 20 C 23.657 20 25 21.343 25 23 C 25 24.657 23.657 26 22 26 C 20.343 26 19 24.657 19 23 C 19 21.343 20.343 20 22 20 Z"
            fill="currentColor"
          />
        </>
      )}
    </svg>
  );
}

/** Decorative dot field used behind the hero and showcase. */
export function DotGrid({
  className,
  cols = 18,
  rows = 11,
  gap = 20,
  radius = 0.5,
}: {
  className?: string;
  cols?: number;
  rows?: number;
  gap?: number;
  radius?: number;
}) {
  const w = (cols - 1) * gap;
  const h = (rows - 1) * gap;
  const dots = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      dots.push(
        <circle key={`${x}-${y}`} cx={x * gap} cy={y * gap} r={radius} />,
      );
    }
  }
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      aria-hidden="true"
      fill="currentColor"
    >
      {dots}
    </svg>
  );
}

/** Exact React atom icon from the reference build. */
export function ReactIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path
        d="M 9.487 7.127 C 9.487 7.95 8.82 8.617 7.997 8.617 C 7.173 8.617 6.506 7.95 6.506 7.127 C 6.506 6.304 7.173 5.636 7.996 5.636 C 8.819 5.636 9.487 6.304 9.487 7.127 M 11.252 0 C 10.355 0 9.181 0.64 7.993 1.748 C 6.807 0.646 5.632 0.013 4.735 0.013 C 4.462 0.013 4.213 0.075 3.998 0.199 C 3.081 0.727 2.876 2.375 3.349 4.442 C 1.32 5.069 0 6.071 0 7.127 C 0 8.187 1.327 9.191 3.362 9.813 C 2.893 11.889 3.102 13.539 4.021 14.067 C 4.234 14.191 4.481 14.25 4.755 14.25 C 5.652 14.25 6.827 13.61 8.014 12.501 C 9.201 13.603 10.375 14.236 11.272 14.236 C 11.545 14.236 11.794 14.176 12.009 14.053 C 12.925 13.525 13.131 11.877 12.658 9.809 C 14.68 9.188 16 8.184 16 7.127 C 16 6.067 14.673 5.062 12.638 4.439 C 13.107 2.365 12.898 0.714 11.979 0.185 C 11.757 0.061 11.506 -0.003 11.251 0 Z M 11.249 0.727 L 11.249 0.731 C 11.399 0.731 11.519 0.76 11.621 0.815 C 12.065 1.07 12.257 2.039 12.107 3.285 C 12.071 3.591 12.013 3.915 11.941 4.245 C 11.259 4.08 10.567 3.961 9.869 3.889 C 9.454 3.316 9 2.771 8.513 2.257 C 9.574 1.271 10.571 0.729 11.249 0.727 Z M 4.735 0.74 C 5.41 0.74 6.411 1.279 7.475 2.26 C 7.018 2.74 6.562 3.285 6.129 3.888 C 5.429 3.96 4.736 4.08 4.053 4.247 C 3.982 3.934 3.925 3.618 3.884 3.3 C 3.731 2.055 3.92 1.087 4.36 0.829 C 4.487 0.769 4.627 0.744 4.735 0.741 Z M 7.99 2.773 C 8.294 3.086 8.596 3.434 8.897 3.816 C 8.603 3.803 8.303 3.793 8 3.793 C 7.693 3.793 7.391 3.801 7.093 3.816 C 7.387 3.435 7.69 3.085 7.99 2.773 Z M 8 4.524 C 8.493 4.524 8.985 4.547 9.468 4.586 C 9.739 4.975 10.002 5.388 10.257 5.826 C 10.504 6.253 10.73 6.686 10.935 7.123 C 10.73 7.56 10.505 7.997 10.26 8.423 C 10.007 8.863 9.745 9.282 9.473 9.67 C 8.495 9.756 7.511 9.757 6.532 9.673 C 6.252 9.271 5.989 8.857 5.743 8.433 C 5.496 8.006 5.27 7.574 5.065 7.136 C 5.271 6.692 5.496 6.258 5.74 5.833 C 5.993 5.393 6.255 4.976 6.527 4.588 C 7.017 4.545 7.508 4.523 8 4.523 Z M 5.577 4.693 C 5.417 4.945 5.257 5.202 5.107 5.467 C 4.958 5.727 4.817 5.988 4.684 6.249 C 4.507 5.812 4.357 5.376 4.233 4.951 C 4.66 4.851 5.11 4.763 5.577 4.694 Z M 10.417 4.693 C 10.881 4.761 11.326 4.847 11.754 4.951 C 11.634 5.373 11.484 5.806 11.314 6.24 C 11.042 5.709 10.743 5.193 10.417 4.693 Z M 12.459 5.143 C 12.782 5.244 13.087 5.355 13.375 5.475 C 14.53 5.969 15.277 6.614 15.277 7.126 C 15.273 7.638 14.527 8.286 13.372 8.776 C 13.092 8.896 12.785 9.004 12.469 9.105 C 12.268 8.427 12.023 7.763 11.735 7.118 C 12.035 6.44 12.275 5.778 12.459 5.142 Z M 3.529 5.146 C 3.714 5.786 3.959 6.451 4.262 7.133 C 3.976 7.774 3.734 8.434 3.538 9.109 C 3.215 9.009 2.909 8.897 2.625 8.775 C 1.47 8.284 0.723 7.638 0.723 7.126 C 0.723 6.614 1.47 5.965 2.625 5.475 C 2.905 5.355 3.211 5.247 3.529 5.146 M 11.314 7.999 C 11.491 8.437 11.641 8.874 11.765 9.298 C 11.338 9.403 10.887 9.491 10.421 9.558 C 10.745 9.054 11.044 8.534 11.315 7.999 Z M 4.684 8.013 C 4.817 8.274 4.957 8.535 5.111 8.796 C 5.264 9.057 5.421 9.311 5.581 9.558 C 5.131 9.493 4.685 9.407 4.243 9.301 C 4.363 8.881 4.514 8.446 4.683 8.012 Z M 11.947 10.004 C 12.021 10.333 12.08 10.649 12.116 10.953 C 12.269 12.198 12.08 13.166 11.64 13.425 C 11.542 13.485 11.415 13.51 11.265 13.51 C 10.59 13.51 9.589 12.972 8.525 11.99 C 8.982 11.51 9.438 10.966 9.871 10.363 C 10.609 10.285 11.307 10.163 11.947 10.003 Z M 4.06 10.011 C 4.7 10.167 5.397 10.287 6.131 10.365 C 6.571 10.969 7.028 11.517 7.488 11.996 C 6.425 12.985 5.427 13.526 4.748 13.526 C 4.62 13.527 4.493 13.497 4.379 13.438 C 3.935 13.185 3.743 12.215 3.893 10.969 C 3.929 10.663 3.987 10.34 4.059 10.011 Z M 7.1 10.437 C 7.394 10.452 7.693 10.459 7.997 10.46 C 8.304 10.461 8.606 10.453 8.903 10.437 C 8.61 10.819 8.307 11.167 8.007 11.481 C 7.703 11.167 7.4 10.819 7.1 10.437"
        transform="translate(0 0.876)"
      />
    </svg>
  );
}

/** Exact MongoDB leaf icon from the reference build. */
export function MongoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path
        d="M 7.056 6.37 C 6.213 2.65 4.221 1.427 4.007 0.96 C 3.82 0.697 3.654 0.324 3.517 0 C 3.493 0.33 3.48 0.457 3.168 0.789 C 2.686 1.167 0.21 3.244 0.008 7.469 C -0.18 11.411 2.855 13.759 3.267 14.059 L 3.314 14.092 C 3.399 14.727 3.473 15.363 3.534 16 L 3.854 16 C 3.931 15.312 4.044 14.629 4.194 13.953 C 4.472 13.756 4.597 13.645 4.761 13.491 C 6.332 12.038 7.213 9.988 7.187 7.849 C 7.194 7.306 7.118 6.741 7.056 6.37 M 3.498 11.833 C 3.498 11.833 3.498 6.306 3.682 6.307 C 3.824 6.307 4.008 13.437 4.008 13.437 C 3.754 13.407 3.498 12.263 3.498 11.833"
        transform="translate(4.406 0)"
      />
    </svg>
  );
}
