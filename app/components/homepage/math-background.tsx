import * as React from "react";

interface MathEquationItem {
  id: number;
  text: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  rotate: number; // degrees
  fontSize: number; // px
  opacity: number; // 0-1
  weight: 300 | 400 | 700;
}

const EQUATIONS: string[] = [
  "E = mc^2",
  "a² + b² = c²",
  "\u03C0 \u2248 3.14159",
  "\u2211_{i=1}^{n} i = n(n+1)/2",
  "\u222B_0^1 x^2 dx = 1/3",
  "\u2202y/\u2202x",
  "f(x) = x^2 + 2x + 1",
  "\u221A2",
  "\u03B8 = \u03C0/4",
  "\u03BB_{max}",
  "sin^2\u03B8 + cos^2\u03B8 = 1",
  "e^{i\u03C0} + 1 = 0",
  "\u220F_{k=1}^{n} k = n!",
  "\u0394y/\u0394x",
  "y = mx + b",
  "log_b(a) = ln(a)/ln(b)",
  "x = (-b \u00B1 \u221A(b^2-4ac)) / (2a)",
  "\u222B e^x dx = e^x + C",
  "\u0394 = b^2 - 4ac",
  "\u2207^2\u03C6 = 0",
];

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export default function MathBackground({ density = 0.0015 }: { density?: number }) {
  // density is items per px^2; tuned below.
  const [items, setItems] = React.useState<MathEquationItem[]>([]);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted) return;

    const width = window.innerWidth;
    const height = Math.max(window.innerHeight, document.body.scrollHeight);

    // Target count based on area; clamp for perf
    const target = Math.min(220, Math.max(60, Math.round(width * height * density)));

    const next: MathEquationItem[] = [];
    for (let i = 0; i < target; i++) {
      const text = EQUATIONS[Math.floor(Math.random() * EQUATIONS.length)];
      const fontSize = Math.round(randomBetween(13, 44));
      const weight: 300 | 400 | 700 = [300, 400, 700][
        Math.floor(Math.random() * 3)
      ] as 300 | 400 | 700;

      next.push({
        id: i,
        text,
        x: randomBetween(-5, 105),
        y: randomBetween(-2, 102),
        rotate: randomBetween(-30, 30),
        fontSize,
        opacity: randomBetween(0.05, 0.12),
        weight,
      });
    }

    setItems(next);

    const onResize = () => {
      // Regenerate on resize after debounce
      setItems([]);
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, document.body.scrollHeight);
      const t = Math.min(220, Math.max(60, Math.round(w * h * density)));
      const regenerated: MathEquationItem[] = [];
      for (let i = 0; i < t; i++) {
        const text = EQUATIONS[Math.floor(Math.random() * EQUATIONS.length)];
        const fontSize = Math.round(randomBetween(13, 44));
        const weight: 300 | 400 | 700 = [300, 400, 700][
          Math.floor(Math.random() * 3)
        ] as 300 | 400 | 700;

        regenerated.push({
          id: i,
          text,
          x: randomBetween(-5, 105),
          y: randomBetween(-2, 102),
          rotate: randomBetween(-30, 30),
          fontSize,
          opacity: randomBetween(0.05, 0.12),
          weight,
        });
      }
      setItems(regenerated);
    };

    let resizeTimer: number | undefined;
    const handle = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(onResize, 250);
    };

    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("resize", handle);
      if (resizeTimer) window.clearTimeout(resizeTimer);
    };
  }, [mounted, density]);

  // Render nothing on server to avoid hydration mismatch
  if (!mounted) return null;

  const commonHandStyle: React.CSSProperties = {
    fontFamily: 'Kalam, "Comic Sans MS", "Segoe Script", cursive',
    letterSpacing: "0.5px",
  };

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Light mode layer */}
      <div className="absolute inset-0 block dark:hidden">
        {items.map((it) => (
          <span
            key={`l-${it.id}`}
            style={{
              position: "absolute",
              left: `${it.x}%`,
              top: `${it.y}%`,
              transform: `rotate(${it.rotate}deg)`,
              fontSize: `${it.fontSize}px`,
              fontWeight: it.weight,
              color: "rgba(0,0,0,0.14)",
              opacity: it.opacity,
              whiteSpace: "nowrap",
              textShadow: "0.5px 0.5px 0 rgba(0,0,0,0.06)",
              ...commonHandStyle,
            }}
          >
            {it.text}
          </span>
        ))}
      </div>

      {/* Dark mode layer */}
      <div className="absolute inset-0 hidden dark:block">
        {items.map((it) => (
          <span
            key={`d-${it.id}`}
            style={{
              position: "absolute",
              left: `${it.x}%`,
              top: `${it.y}%`,
              transform: `rotate(${it.rotate}deg)`,
              fontSize: `${it.fontSize}px`,
              fontWeight: it.weight,
              color: "rgba(255,255,255,0.22)",
              opacity: it.opacity,
              whiteSpace: "nowrap",
              textShadow: "0.5px 0.5px 0 rgba(0,0,0,0.15)",
              ...commonHandStyle,
            }}
          >
            {it.text}
          </span>
        ))}
      </div>
    </div>
  );
}
