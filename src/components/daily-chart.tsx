"use client"

import { projectLineChart, type ChartLayout } from "@/lib/line-chart-svg"
import { T } from "@/components/ui/t"

interface DailyChartProps {
  values: number[]
  labels: string[]
  title: string
  color?: string
  layout?: Partial<ChartLayout>
}

const DEFAULT_LAYOUT: ChartLayout = {
  width: 600,
  height: 220,
  paddingTop: 16,
  paddingRight: 12,
  paddingBottom: 32,
  paddingLeft: 40,
}

export default function DailyChart({
  values,
  labels,
  title,
  color = "#f97316",
  layout: layoutOverride,
}: DailyChartProps) {
  const layout = { ...DEFAULT_LAYOUT, ...layoutOverride }
  const result = projectLineChart(values, labels, layout)
  const sum = values.reduce((acc, v) => acc + v, 0)
  const peak = values.length > 0 ? Math.max(...values) : 0

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold flex items-center gap-2">{title}</h2>
        <div className="flex items-center gap-3 text-xs uppercase font-bold text-muted-foreground">
          <span>
            Total: <span className="text-foreground font-mono">{sum}</span>
          </span>
          <span>
            Pico: <span className="text-foreground font-mono">{peak}</span>
          </span>
        </div>
      </div>

      {values.length === 0 || sum === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-border/40 rounded-2xl bg-muted/5">
          <p className="text-sm font-bold text-foreground"><T>No data in the period</T></p>
          <p className="text-xs text-muted-foreground mt-1 max-w-[280px] leading-relaxed">
            <T>Wait for new executions, publish products or share links to get started.</T>
          </p>
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-auto"
          role="img"
          aria-label={title}
        >
          <defs>
            <linearGradient id={`fill-${title.replace(/\s+/g, "-")}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Y-axis ticks */}
          {result.yTicks.map((t, i) => (
            <g key={`yt-${i}`}>
              <line
                x1={layout.paddingLeft}
                x2={layout.width - layout.paddingRight}
                y1={t.y}
                y2={t.y}
                stroke="currentColor"
                strokeWidth={i === 0 ? 1.2 : 0.5}
                strokeDasharray={i === 0 ? "0" : "2 4"}
                className={i === 0 ? "text-foreground/40" : "text-foreground/15"}
              />
              <text
                x={layout.paddingLeft - 8}
                y={t.y + 3}
                textAnchor="end"
                fontSize="10"
                className="fill-muted-foreground"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* X-axis labels */}
          {result.xTicks.map((t, i) => (
            <text
              key={`xt-${i}`}
              x={t.x}
              y={layout.height - layout.paddingBottom + 16}
              textAnchor="middle"
              fontSize="10"
              className="fill-muted-foreground"
            >
              {t.label}
            </text>
          ))}

          {/* Area fill */}
          {dotsWithFill(result.dots, layout) && (
            <path
              d={`${result.path} L${result.dots[result.dots.length - 1].x.toFixed(2)},${(layout.paddingTop + layout.height - layout.paddingTop - layout.paddingBottom).toFixed(2)} L${result.dots[0].x.toFixed(2)},${(layout.paddingTop + layout.height - layout.paddingTop - layout.paddingBottom).toFixed(2)} Z`}
              fill={`url(#fill-${title.replace(/\s+/g, "-")})`}
            />
          )}

          {/* Line */}
          <path
            d={result.path}
            fill="none"
            stroke={color}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dots */}
          {result.dots.map((p, i) => (
            <circle key={`dot-${i}`} cx={p.x} cy={p.y} r={3.5} fill={color} stroke="white" strokeWidth={1.5} />
          ))}
        </svg>
      )}
    </div>
  )
}

function dotsWithFill(_dots: ReturnType<typeof projectLineChart>["dots"], _layout: ChartLayout) {
  return _dots.length >= 2
}
