import { drawContours } from "./contours";

self.onmessage = ({ data }: MessageEvent<number>) => {
  const canvas = new OffscreenCanvas(1200, 1000);
  drawContours(canvas.getContext("2d")!, data);
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage(bitmap, { transfer: [bitmap] });
};
