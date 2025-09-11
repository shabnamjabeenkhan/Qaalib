"use client";
import { Globe2, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/lib/i18n";
import { motion } from "framer-motion";

type Props = {
  size?: "sm" | "default";
  showLabelOn?: "never" | "md" | "always";
  align?: "end" | "start" | "center";
};

const LANGS = [
  { code: "en" as const, label: "English", flag: "🇬🇧" },
  { code: "so" as const, label: "Af‑Soomaali", flag: "🇸🇴" },
];

export default function LanguageToggle({ size = "default", showLabelOn = "never", align = "end" }: Props) {
  const { lang, setLang } = useI18n();

  const current = LANGS.find((l) => l.code === lang) || LANGS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size={size}
          className="gap-2 group relative overflow-hidden"
        >
          <motion.span
            key={lang}
            initial={{ rotate: 0 }}
            animate={{ rotate: 360 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
          >
            <Globe2 className="h-4 w-4" />
          </motion.span>
          <span className={`uppercase tracking-wide ${showLabelOn === "never" ? "hidden" : showLabelOn === "md" ? "hidden md:inline" : "inline"}`}>
            {current.code}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} sideOffset={6} className="min-w-44 rounded-xl border shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=open]:zoom-in-95">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Language</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LANGS.map((l) => (
          <DropdownMenuItem
            key={l.code}
            onClick={() => {
              setLang(l.code);
            }}
            className="cursor-pointer"
          >
            <span className="mr-2" aria-hidden>{l.flag}</span>
            <span className="flex-1">{l.label}</span>
            {lang === l.code && <Check className="h-4 w-4 opacity-60" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


