import { useEffect, useRef, useState } from "react";
import { axisTicks, colorTable, figureBounds, imageLevel, type Figure, type ImageArtist } from "../sim/plot";
import { useReveal } from "../useReveal";

interface PlotCanvasProps {
  figure: Figure;
  /** The program is animating the figure itself, so draw each version straight away. */
  live: boolean;
}

const FONT = "12px sans-serif";

/** The picture so far: points light up from the lowest value to the highest. */
function paintImage(image: ImageArtist, progress: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d")!;
  const pixels = context.createImageData(image.width, image.height);
  const table = colorTable(image.colors);
  image.values.forEach((value, i) => {
    if (!Number.isFinite(value)) return;
    const level = imageLevel(image, value);
    const color = Math.round((level <= progress ? level : 0) * 255) * 3;
    pixels.data[i * 4] = table[color];
    pixels.data[i * 4 + 1] = table[color + 1];
    pixels.data[i * 4 + 2] = table[color + 2];
    pixels.data[i * 4 + 3] = 255;
  });
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function drawFigure(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  figure: Figure,
  progress: number,
) {
  context.clearRect(0, 0, width, height);
  context.font = FONT;
  const [left, right, bottom, top] = figureBounds(figure);
  const yLabels = axisTicks(bottom, top, height / 45).map(String);
  const gutter = figure.axes
    ? 16 + Math.max(0, ...yLabels.map((label) => context.measureText(label).width)) + (figure.ylabel ? 18 : 0)
    : 4;
  const box = {
    x: gutter,
    y: figure.title ? 28 : 10,
    width: width - gutter - 14,
    height: height - (figure.title ? 28 : 10) - (figure.axes ? (figure.xlabel ? 42 : 24) : 4),
  };
  if (box.width < 20 || box.height < 20) return;
  if (figure.equal) {
    // One step across must look as long as one step up.
    const shape = Math.abs(right - left) / Math.abs(top - bottom);
    const fitted = Math.min(box.width, box.height * shape);
    box.x += (box.width - fitted) / 2;
    box.y += (box.height - fitted / shape) / 2;
    box.width = fitted;
    box.height = fitted / shape;
  }
  const toX = (x: number) => box.x + ((x - left) / (right - left)) * box.width;
  const toY = (y: number) => box.y + ((top - y) / (top - bottom)) * box.height;

  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  context.imageSmoothingEnabled = false;
  for (const image of figure.artists) {
    if (image.kind !== "image") continue;
    const [imageLeft, imageRight, imageBottom, imageTop] = image.extent;
    const [x0, x1, y0, y1] = [toX(imageLeft), toX(imageRight), toY(imageTop), toY(imageBottom)];
    context.save();
    context.translate(x0, image.fromBottom ? y1 : y0);
    context.scale((x1 - x0) / image.width, ((image.fromBottom ? y0 - y1 : y1 - y0)) / image.height);
    context.drawImage(paintImage(image, progress), 0, 0);
    context.restore();
  }
  context.restore();

  const hasImage = figure.artists.some((artist) => artist.kind === "image");
  if (figure.axes) {
    const line = (x0: number, y0: number, x1: number, y1: number, color: string) => {
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x0, y0);
      context.lineTo(x1, y1);
      context.stroke();
    };
    context.fillStyle = "#a8a8a8";
    context.textAlign = "center";
    for (const tick of axisTicks(left, right, box.width / 70)) {
      const x = toX(tick);
      if (!hasImage) line(x, box.y, x, box.y + box.height, tick === 0 ? "#8a8a8a" : "#ffffff14");
      context.fillText(String(tick), x, box.y + box.height + 16);
    }
    context.textAlign = "right";
    for (const tick of axisTicks(bottom, top, height / 45)) {
      const y = toY(tick);
      if (!hasImage) line(box.x, y, box.x + box.width, y, tick === 0 ? "#8a8a8a" : "#ffffff14");
      context.fillText(String(tick), box.x - 7, y + 4);
    }
    context.strokeStyle = "#5a5a5a";
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.fillStyle = "#d0d0d0";
    context.textAlign = "center";
    if (figure.xlabel) context.fillText(figure.xlabel, box.x + box.width / 2, box.y + box.height + 34);
    if (figure.ylabel) {
      context.save();
      context.translate(12, box.y + box.height / 2);
      context.rotate(-Math.PI / 2);
      context.fillText(figure.ylabel, 0, 0);
      context.restore();
    }
  }
  if (figure.title) {
    context.fillStyle = "#eee";
    context.textAlign = "center";
    context.font = "bold 14px sans-serif";
    context.fillText(figure.title, box.x + box.width / 2, 18, width);
  }

  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  for (const artist of figure.artists) {
    if (artist.kind !== "line") continue;
    const { xs, ys, color } = artist;
    const reach = progress * (xs.length - 1);
    const whole = Math.floor(reach);
    const drawable = (i: number) => Number.isFinite(xs[i]) && Number.isFinite(ys[i]);
    context.strokeStyle = color;
    context.fillStyle = color;
    let head: [number, number] | null = null;
    if (artist.joined) {
      context.lineWidth = 2.5;
      context.lineJoin = "round";
      context.beginPath();
      let pen = false;
      for (let i = 0; i <= whole; i++) {
        if (drawable(i)) {
          head = [toX(xs[i]), toY(ys[i])];
          if (pen) context.lineTo(...head);
          else context.moveTo(...head);
        }
        pen = drawable(i);
      }
      if (pen && whole + 1 < xs.length && drawable(whole + 1)) {
        const part = reach - whole;
        head = [
          toX(xs[whole] + (xs[whole + 1] - xs[whole]) * part),
          toY(ys[whole] + (ys[whole + 1] - ys[whole]) * part),
        ];
        context.lineTo(...head);
      }
      context.stroke();
    }
    const dot = (x: number, y: number, size: number) => {
      context.beginPath();
      context.arc(x, y, size, 0, 2 * Math.PI);
      context.fill();
    };
    if (artist.dots) for (let i = 0; i <= whole; i++) if (drawable(i)) dot(toX(xs[i]), toY(ys[i]), 4);
    if (head && progress < 1) dot(...head, 6);
  }
  context.restore();
}

export default function PlotCanvas({ figure, live }: PlotCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [progress, replay] = useReveal(live ? 0 : 2400);

  useEffect(() => {
    const frame = canvasRef.current?.parentElement;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.width || !size.height) return;
    const sharpness = window.devicePixelRatio || 1;
    canvas.width = size.width * sharpness;
    canvas.height = size.height * sharpness;
    const context = canvas.getContext("2d")!;
    context.scale(sharpness, sharpness);
    drawFigure(context, size.width, size.height, figure, progress);
  }, [figure, progress, size]);

  const pictures = figure.artists.filter((artist) => artist.kind === "image").length;
  const lines = figure.artists.length - pictures;
  return (
    <div className="math-graph">
      <header className="math-graph-heading">
        <strong>What your code drew</strong>
        {!live && (
          <button type="button" className="graph-replay" onClick={replay}>
            ↻ Draw it again
          </button>
        )}
      </header>
      <div className="plot-frame">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${figure.title || "Graph"} drawn by the Python program: ${
            pictures ? "a picture made of colored points" : `${lines} line${lines === 1 ? "" : "s"} or set of points`
          }.`}
        />
      </div>
    </div>
  );
}
