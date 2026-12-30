import { memo, useEffect, useRef } from "react";
import { drawContours } from "./contours";

// The hero and posters share the same five immutable designs.
const designs = new Map<number, Promise<CanvasImageSource>>();
function render(variant: number) {
  const key = variant % 5;
  const cached = designs.get(key);
  if (cached) return cached;
  const image = new Promise<ImageBitmap>((resolve, reject) => {
    if (typeof OffscreenCanvas === "undefined") return reject();
    const worker = new Worker(new URL("./contours.worker.ts", import.meta.url));
    worker.onmessage = (event) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      worker.terminate();
      reject();
    };
    worker.postMessage(key);
  }).catch(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1000;
    drawContours(canvas.getContext("2d")!, key);
    return canvas;
  });
  designs.set(key, image);
  return image;
}

export const Art = memo(function Art({
  variant = 0,
  priority = false,
}: {
  variant?: number;
  priority?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let active = true;
    const paint = () => {
      void render(variant).then((image) => {
        if (!active) return;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.globalCompositeOperation = "copy";
          ctx.drawImage(image, 0, 0);
        }
      });
    };
    let observer: IntersectionObserver | undefined;
    if (priority || typeof IntersectionObserver === "undefined") paint();
    else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer?.disconnect();
          paint();
        },
        { rootMargin: "160px" },
      );
      observer.observe(canvas);
    }
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [variant, priority]);
  return <canvas ref={ref} width="1200" height="1000" aria-hidden="true" />;
});
