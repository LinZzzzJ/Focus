import { useEffect, useRef } from "react";

// Render a stack of twisted, light-catching contours once per selection.
export function Art({ variant = 0 }: { variant?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      ctx = c.getContext("2d")!;
    const m = variant % 5;
    const palettes = [
      [204, 264, 321],
      [18, 340, 286],
      [174, 204, 245],
      [261, 305, 355],
      [30, 9, 331],
    ];
    const [a, b, d] = palettes[m];
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(600, 500);
    ctx.rotate(-0.42 + m * 0.28);
    ctx.globalCompositeOperation = "lighter";
    const grad = ctx.createLinearGradient(-420, -280, 460, 230);
    for (const [i, h] of [a, a, b, d, d].entries())
      grad.addColorStop(i / 4, "hsl(" + h + " 100% 57%)");
    ctx.strokeStyle = grad;
    for (let k = 0; k < 245; k++) {
      const t = k / 244,
        phase = t * 2.6 + 0.4 * m;
      ctx.beginPath();
      for (let i = 0; i <= 380; i++) {
        const u = (i * Math.PI) / 190;
        const ripple = Math.cos(u * (m === 1 ? 3 : 2) + phase);
        const r =
          368 +
          90 * ripple +
          47 * Math.sin(3 * u - phase * 1.5) +
          78 * Math.sin(phase + u);
        const x = r * Math.cos(u) + 125 * (t - 0.5);
        const y =
          r * Math.sin(u) * 0.74 +
          148 * Math.sin(2 * u + phase * 1.3) +
          90 * (t - 0.5);
        if (m === 1)
          ctx.lineTo(
            395 * Math.cos(u) + 110 * Math.sin(t * 6),
            285 * Math.sin(u + t * 0.85) + 100 * Math.cos(t * 7),
          );
        else if (m === 2)
          ctx.lineTo(
            510 * Math.cos(u),
            235 * Math.sin(u) * Math.cos(3 * u + t * 4) + 410 * (t - 0.5),
          );
        else if (m === 3)
          ctx.lineTo(
            325 * Math.cos(u + phase) + 182 * Math.cos(5 * u),
            330 * Math.sin(u + phase) + 130 * Math.sin(5 * u),
          );
        else if (m === 4)
          ctx.lineTo(
            550 * Math.cos(u),
            285 * Math.sin(u) * Math.sin(t * 5) + 110 * Math.cos(2 * u + t * 3),
          );
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.11 + 0.33 * Math.pow(Math.cos(phase * 4), 8);
      ctx.lineWidth = k % 7 === 0 ? 1.7 : 0.85;
      ctx.stroke();
    }
    ctx.restore();
  }, [variant]);
  return <canvas ref={ref} width="1200" height="1000" aria-hidden="true" />;
}
