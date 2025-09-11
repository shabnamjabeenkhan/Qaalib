"use client";

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useTheme } from "next-themes";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

type ThemeToggleProps = {
  className?: string;
  showLabelOn?: "always" | "md" | "lg" | "never";
  size?: "sm" | "md";
};

export function ThemeToggle({
  className,
  showLabelOn = "md",
  size = "md",
}: ThemeToggleProps) {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [isDark, setIsDark] = React.useState(false);
  const [isAnimating, setIsAnimating] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (!mounted) return;
    setIsDark(resolvedTheme === "dark");
  }, [mounted, resolvedTheme]);

  const handleClick = React.useCallback(() => {
    if (isAnimating) return;
    setIsAnimating(true);
    const nextIsDark = !isDark;
    setIsDark(nextIsDark);
    setTheme(nextIsDark ? "dark" : "light");
    // Match MotionConfig duration (700ms)
    const timeout = window.setTimeout(() => setIsAnimating(false), 700);
    return () => window.clearTimeout(timeout);
  }, [isAnimating, isDark, setTheme]);

  const labelWrapperClass =
    showLabelOn === "always"
      ? "inline-flex"
      : showLabelOn === "md"
        ? "hidden md:inline-flex"
        : showLabelOn === "lg"
          ? "hidden lg:inline-flex"
          : "hidden";

  // Align small size to 32px control height (to match small buttons/avatar)
  const iconSizeClass = size === "sm" ? "size-5" : "size-9";

  return (
    <MotionConfig transition={{ type: "spring", duration: 0.7, bounce: 0 }}>
      <Button
        type="button"
        variant="ghost"
        // Force small toggle to be 32px tall instead of 36px (icon size variant)
        size={size === "sm" ? undefined : undefined}
        className={cn(
          "focus-visible:ring-0 focus-visible:ring-transparent focus-visible:border-transparent ring-0",
          size === "sm" ? "h-8 w-8 p-0" : "",
          className
        )}
        aria-label="Toggle theme"
        aria-pressed={isDark}
        onClick={handleClick}
        disabled={!mounted}
      >
        <motion.div layout className="flex items-center gap-2">
          <ThemeIcon isDark={isDark} className={iconSizeClass} />
          <span className={labelWrapperClass + " select-none text-sm"}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={isDark ? "dark" : "light"}
                initial={{ opacity: 0, y: -48 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 48 }}
                className="mr-1"
              >
                {isDark ? "Dark" : "Light"}
              </motion.span>
            </AnimatePresence>
            <motion.span layout>Mode</motion.span>
          </span>
        </motion.div>
      </Button>
    </MotionConfig>
  );
}

function ThemeIcon({ isDark, className }: { isDark: boolean; className?: string }) {
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width="100"
      height="100"
      viewBox="0 0 100 100"
      fill="none"
      initial={false}
      animate={{ rotate: isDark ? 180 : 0 }}
      className={className ?? "size-9 translate-x-0 translate-y-0"}
    >
      {/* Crescent */}
      <motion.path
        d="M50 18C58.4869 18 66.6262 21.3714 72.6274 27.3726C78.6286 33.3737 82 41.513 82 50C82 58.4869 78.6286 66.6262 72.6275 72.6274C66.6263 78.6286 58.487 82 50.0001 82L50 50L50 18Z"
        initial={false}
        animate={{
          fill: "var(--foreground)",
        }}
      />
      {/* Outer ring */}
      <motion.circle
        cx="50"
        cy="50"
        r="30"
        initial={false}
        animate={{
          stroke: "var(--foreground)",
        }}
        strokeWidth="4"
      />
      {/* Inner dot */}
      <motion.circle
        cx="50"
        cy="50"
        r="12"
        initial={false}
        animate={{
          fill: "var(--foreground)",
        }}
      />
      {/* Half overlay */}
      <motion.path
        d="M50 62C53.1826 62 56.2348 60.7357 58.4853 58.4853C60.7357 56.2348 62 53.1826 62 50C62 46.8174 60.7357 43.7652 58.4853 41.5147C56.2348 39.2643 53.1826 38 50 38L50 50L50 62Z"
        initial={false}
        animate={{
          fill: isDark ? "var(--muted)" : "var(--foreground)",
        }}
      />
    </motion.svg>
  );
}

export default ThemeToggle;


