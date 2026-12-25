import { useEffect, useRef, useState } from "react";
import type { Figure } from "../sim/plot";
import { useReveal } from "../useReveal";
import PlotCanvas from "./PlotCanvas";

interface MathGraphProps {
  values: number[];
  /** What the program drew with matplotlib, if anything. */
  drawing?: { figure: Figure; live: boolean } | null;
  /** Changes on every run, so each run draws from the start. */
  runId?: number;
}

const PLOT = { left: 64, right: 24, top: 26, bottom: 34 };
/** With more points than this, labels would overlap, so only the line is drawn. */
const MAX_LABELLED = 20;

function formatTick(value: number): string {
  return Number(value.toPrecision(4)).toString();
}

export default function MathGraph({ values, drawing, runId = 0 }: MathGraphProps) {
  if (drawing) return <PlotCanvas key={runId} {...drawing} />;
  // A single number has nothing to compare it with, so show it plainly.
  if (values.length === 1)
    return (
      <div className="math-single-result">
        <strong>{values[0]}</strong>
        <span>Your code printed this number</span>
      </div>
    );
  return <LineGraph key={`${runId}:${values.length > 0}`} values={values} />;
}

function LineGraph({ values: points }: { values: number[] }) {
  const [progress, replay] = useReveal(points.length ? Math.min(3000, 450 * points.length) : 0);
  const labelled = points.length <= MAX_LABELLED;
  // How far along the line the drawing has got, in points.
  const reach = progress * (points.length - 1);
  // Drawn one unit per pixel, so labels stay readable however small the panel is.
  const svgRef = useRef<SVGSVGElement>(null);
  const [{ width: WIDTH, height: HEIGHT }, setSize] = useState({ width: 840, height: 480 });
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width: Math.max(200, width), height: Math.max(110, height) });
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const rawMin = Math.min(0, ...points);
  const rawMax = Math.max(0, ...points);
  const rawSpan = rawMax - rawMin || 2;
  const min = rawMin - rawSpan * 0.08;
  const max = rawMax + rawSpan * 0.08;
  const x = (index: number) =>
    PLOT.left + (points.length < 2 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const y = (value: number) => PLOT.top + ((max - value) / (max - min)) * plotHeight;
  const ticks = Array.from({ length: 5 }, (_, index) => max - ((max - min) * index) / 4);
  const done = Math.floor(reach);
  const drawn = points.slice(0, done + 1).map((value, index) => [x(index), y(value)]);
  if (done + 1 < points.length)
    drawn.push([x(reach), y(points[done] + (points[done + 1] - points[done]) * (reach - done))]);
  const plotted = drawn.map((point) => point.join(",")).join(" ");

  return (
    <div className="math-graph">
      <header className="math-graph-heading">
        <strong>Python result graph</strong>
        <span>{labelled ? "Each dot is a number your code printed, in order" : "The numbers your code printed, in order"}</span>
        {points.length > 1 && (
          <button type="button" className="graph-replay" onClick={replay}>
            ↻ Draw it again
          </button>
        )}
      </header>
      <svg
        ref={svgRef}
        className="math-graph-plot"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={
          points.length
            ? `Graph of ${points.length} numeric value${points.length === 1 ? "" : "s"} printed by the Python program.`
            : "Empty graph. Run a Python program that prints numbers to plot its results."
        }
      >
        {ticks.map((tick, index) => (
          <g key={index}>
            <line
              x1={PLOT.left}
              x2={WIDTH - PLOT.right}
              y1={y(tick)}
              y2={y(tick)}
              className="math-graph-grid"
            />
            <text x={PLOT.left - 12} y={y(tick) + 4} textAnchor="end" className="math-graph-tick">
              {formatTick(tick)}
            </text>
          </g>
        ))}
        <line
          x1={PLOT.left}
          x2={WIDTH - PLOT.right}
          y1={y(0)}
          y2={y(0)}
          className="math-graph-zero"
        />
        <line
          x1={PLOT.left}
          x2={PLOT.left}
          y1={PLOT.top}
          y2={HEIGHT - PLOT.bottom}
          className="math-graph-axis"
        />
        {points.length > 0 && (
          <>
            <text x={x(0)} y={HEIGHT - 10} textAnchor="middle" className="math-graph-tick">
              1
            </text>
            {points.length > 1 && (
              <text
                x={x(points.length - 1)}
                y={HEIGHT - 10}
                textAnchor="end"
                className="math-graph-tick"
              >
                {points.length}
              </text>
            )}
          </>
        )}
        {points.length > 1 && <polyline points={plotted} className="math-graph-line" />}
        {labelled && points.slice(0, done + 1).map((value, index) => (
          <g key={`${index}-${value}`} className="math-graph-dot">
            <circle cx={x(index)} cy={y(value)} r={6} className="math-graph-point" />
            <text x={x(index)} y={y(value) - 14} textAnchor="middle" className="math-graph-value">
              {formatTick(value)}
            </text>
          </g>
        ))}
        {points.length > 1 && progress < 1 && (
          <circle cx={drawn[drawn.length - 1][0]} cy={drawn[drawn.length - 1][1]} r={6} className="math-graph-point" />
        )}
        {points.length === 0 && (
          <text
            x={PLOT.left + plotWidth / 2}
            y={PLOT.top + plotHeight / 2}
            textAnchor="middle"
            className="math-graph-empty"
          >
            Run Python to plot its numeric results
          </text>
        )}
      </svg>
      <p className="math-graph-caption">
        {points.length
          ? `Showing ${points.length} numeric value${points.length === 1 ? "" : "s"} from the latest run.`
          : "The graph updates from numbers your Python program prints."}
      </p>
    </div>
  );
}
