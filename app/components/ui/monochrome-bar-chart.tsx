"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";
import React from "react";
import type { SVGProps } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { ChartContainer } from "~/components/ui/chart";
import type { ChartConfig } from "~/components/ui/chart";

type DataPoint = { label: string; value: number };

const chartConfig = {
  value: {
    label: "Completed",
    color: "var(--secondary-foreground)",
  },
} satisfies ChartConfig;

export function MonochromeBarChart({
  data,
  title = "Daily Completions",
  description = "Modules completed per day",
}: {
  data: DataPoint[];
  title?: string;
  description?: string;
}) {
  const [activeIndex, setActiveIndex] = React.useState<number | undefined>(
    undefined
  );

  const activeData = React.useMemo(() => {
    if (activeIndex === undefined) return null;
    return data[activeIndex];
  }, [activeIndex, data]);

  const formatLabel = (value: string) => {
    // Format YYYY-MM-DD into 'Mon D'
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const d = new Date(value + "T00:00:00Z");
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    return String(value).slice(0, 10);
  };

  const latest = data.length ? data[data.length - 1].value : 0;
  const hasAnyData = data.some((d) => (d.value || 0) > 0);

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="font-mono text-2xl tracking-tighter">{activeData ? activeData.value : latest}</span>
        </CardTitle>
        <CardDescription>{title} — {description}</CardDescription>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {!hasAnyData ? (
          <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
            No completions yet. Come back after finishing your first module.
          </div>
        ) : (
        <AnimatePresence mode="wait">
          <ChartContainer config={chartConfig} className="aspect-auto h-[300px] w-full">
            <BarChart
              accessibilityLayer
              data={data}
              onMouseLeave={() => setActiveIndex(undefined)}
              margin={{ left: 6, right: 6, bottom: 28, top: 20 }}
            >
              <XAxis
                dataKey="label"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                tickFormatter={formatLabel}
                label={{
                  value: "Date",
                  position: "bottom",
                  offset: 20,
                  style: { fill: "var(--muted-foreground)", fontSize: 11 },
                }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                allowDecimals={false}
                domain={[0, "dataMax + 1"]}
                label={{
                  value: "Completions/day",
                  angle: -90,
                  position: "insideLeft",
                  style: { fill: "var(--muted-foreground)", fontSize: 11 },
                }}
              />
              <Bar
                dataKey="value"
                fill="var(--secondary-foreground)"
                shape={
                  <CustomBar
                    setActiveIndex={setActiveIndex}
                    activeIndex={activeIndex}
                  />
                }
              />
            </BarChart>
          </ChartContainer>
        </AnimatePresence>
        )}
      </CardContent>
    </Card>
  );
}

interface CustomBarProps extends SVGProps<SVGSVGElement> {
  setActiveIndex: (index?: number) => void;
  index?: number;
  activeIndex?: number;
  value?: number | string;
}

const CustomBar = (props: CustomBarProps) => {
  const { fill, x, y, width, height, index, activeIndex, value } = props;

  // Custom variables
  const xPos = Number(x || 0);
  const realWidth = Number(width || 0);
  const isActive = index === activeIndex;
  const collapsedWidth = 2;
  // centered bar x-position
  const barX = isActive ? xPos : xPos + (realWidth - collapsedWidth) / 2;
  // centered text x-position
  const textX = xPos + realWidth / 2;
  // Custom bar shape
  return (
    <g onMouseEnter={() => props.setActiveIndex(index)}>
      {/* rendering the bar with custom postion and animated width */}
      <motion.rect
        style={{
          willChange: "transform, width", // helps with performance
        }}
        y={y}
        initial={{ width: collapsedWidth, x: barX }}
        animate={{ width: isActive ? realWidth : collapsedWidth, x: barX }}
        transition={{
          duration: activeIndex === index ? 0.5 : 1,
          type: "spring",
        }}
        height={height}
        fill={fill}
      />
      {/* Render value text on top of bar */}
      {isActive && (
        <motion.text
          style={{
            willChange: "transform, opacity", // helps with performance
          }}
          className="font-mono"
          key={index}
          initial={{ opacity: 0, y: -10, filter: "blur(3px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
          transition={{ duration: 0.1 }}
          x={textX}
          y={Number(y) - 5}
          textAnchor="middle"
          fill={fill}
        >
          {value}
        </motion.text>
      )}
    </g>
  );
};
