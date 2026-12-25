// The picture a learner's program builds with matplotlib.pyplot. This file only
// holds data and arithmetic; components/PlotCanvas.tsx puts it on the screen.

export interface LineArtist {
  kind: "line";
  xs: number[];
  ys: number[];
  color: string;
  joined: boolean;
  dots: boolean;
}

export interface ImageArtist {
  kind: "image";
  width: number;
  height: number;
  /** Row by row, the first row as the program wrote it. */
  values: Float64Array;
  min: number;
  max: number;
  colors: string;
  /** left, right, bottom, top — in axis units. */
  extent: [number, number, number, number];
  /** True when the first row belongs at the bottom (origin="lower"). */
  fromBottom: boolean;
}

export interface Figure {
  artists: (LineArtist | ImageArtist)[];
  title: string;
  xlabel: string;
  ylabel: string;
  equal: boolean;
  axes: boolean;
  xlim: [number, number] | null;
  ylim: [number, number] | null;
}

export const emptyFigure = (): Figure => ({
  artists: [],
  title: "",
  xlabel: "",
  ylabel: "",
  equal: false,
  axes: true,
  xlim: null,
  ylim: null,
});

/** matplotlib's default line colors, in order. */
export const COLOR_CYCLE = ["#1f9bff", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f"];

export const COLOR_NAMES: Record<string, string> = {
  b: "#4d6bff",
  g: "#3fae3f",
  r: "#ff4d4d",
  c: "#22c3c3",
  m: "#d655d6",
  y: "#d9d92b",
  k: "#c8c8c8",
  w: "#ffffff",
  blue: "#4d6bff",
  green: "#3fae3f",
  red: "#ff4d4d",
  cyan: "#22e0e0",
  magenta: "#ff55ff",
  yellow: "#ffff40",
  black: "#c8c8c8",
  white: "#ffffff",
  orange: "#ffa500",
  purple: "#b34db3",
  pink: "#ffc0cb",
  brown: "#b5562a",
  gray: "#808080",
  grey: "#808080",
};

// Evenly spaced samples of matplotlib's own color maps.
const COLOR_MAPS: Record<string, string> = {
  viridis: "440154 482878 3e4989 31688e 26828e 1f9e89 35b779 6ece58 b5de2b fde725",
  plasma: "0d0887 46039f 7201a8 9c179e bd3786 d8576b ed7953 fb9f3a fdca26 f0f921",
  inferno: "000004 1b0c41 4a0c6b 781c6d a52c60 cf4446 ed6925 fb9b06 f7d13d fcffa4",
  magma: "000004 180f3d 440f76 721f81 9e2f7f cd4071 f1605d fd9668 feca8d fcfdbf",
  gray: "000000 ffffff",
};

export const COLOR_MAP_NAMES = Object.keys(COLOR_MAPS);

const tables = new Map<string, Uint8Array>();

/** 256 RGB triples for a named color map. */
export function colorTable(name: string): Uint8Array {
  const known = tables.get(name);
  if (known) return known;
  const stops = COLOR_MAPS[name].split(" ").map((hex) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)));
  const table = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const place = (i / 255) * (stops.length - 1);
    const low = Math.min(Math.floor(place), stops.length - 2);
    for (let part = 0; part < 3; part++)
      table[i * 3 + part] = Math.round(stops[low][part] + (stops[low + 1][part] - stops[low][part]) * (place - low));
  }
  tables.set(name, table);
  return table;
}

/** Where a value sits in the image's color range, from 0 to 1. */
export const imageLevel = (image: ImageArtist, value: number) =>
  image.max > image.min ? Math.min(1, Math.max(0, (value - image.min) / (image.max - image.min))) : 0;

/** The numbers each axis runs between: [left, right, bottom, top]. */
export function figureBounds(figure: Figure): [number, number, number, number] {
  const images = figure.artists.filter((a) => a.kind === "image");
  let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { xs, ys } of figure.artists.filter((a) => a.kind === "line"))
    for (let i = 0; i < xs.length; i++) {
      if (!Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) continue;
      left = Math.min(left, xs[i]);
      right = Math.max(right, xs[i]);
      bottom = Math.min(bottom, ys[i]);
      top = Math.max(top, ys[i]);
    }
  if (images.length) {
    // An image sets the axes, including which way up they run.
    [left, right, bottom, top] = images[images.length - 1].extent;
  } else if (left > right) [left, right, bottom, top] = [0, 1, 0, 1];
  else {
    const padX = (right - left) * 0.05 || Math.abs(left) * 0.05 || 0.05;
    const padY = (top - bottom) * 0.05 || Math.abs(top) * 0.05 || 0.05;
    [left, right, bottom, top] = [left - padX, right + padX, bottom - padY, top + padY];
  }
  if (figure.xlim) [left, right] = figure.xlim;
  if (figure.ylim) [bottom, top] = figure.ylim;
  return [left, right, bottom, top];
}

/** Round numbers to label along an axis. */
export function axisTicks(from: number, to: number, about: number): number[] {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const rough = (high - low) / Math.max(1, about);
  if (!(rough > 0) || !Number.isFinite(rough)) return [];
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * size).find((s) => s >= rough * 0.999) ?? 10 * size;
  const ticks: number[] = [];
  for (let i = Math.ceil(low / step - 1e-9); i * step <= high + step * 1e-9; i++)
    ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
}
