import { CpuArchitecture } from "~/components/ui/cpu-architecture";
import { Box, Check, CreditCard, Lock, PieChart, Zap, Mail } from "lucide-react";
import { useI18n } from "~/lib/i18n";

export default function CoreFeaturesSection() {
  const { t } = useI18n();
  const features = [
    {
      icon: <Lock className="size-5 text-primary" />,
      title: t("core.auth"),
      description: t("core.auth.desc"),
    },
    {
      icon: <CreditCard className="size-5 text-primary" />,
      title: t("core.payments"),
      description: t("core.payments.desc"),
    },
    {
      icon: <Zap className="size-5 text-primary" />,
      title: t("core.rt"),
      description: t("core.rt.desc"),
    },
    {
      icon: <Mail className="size-5 text-primary" />,
      title: t("core.emails"),
      description: t("core.emails.desc"),
    },
    {
      icon: <Box className="size-5 text-primary" />,
      title: t("core.docker"),
      description: t("core.docker.desc"),
    },
    {
      icon: <Check className="size-5 text-primary" />,
      title: t("core.rapid"),
      description: t("core.rapid.desc"),
    },
  ];
  return (
    <section id="features" className="py-16 md:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <h3 className="text-center text-xl font-medium mb-12 text-muted-foreground">
          {t("core.seamless")}<em>{t("core.seamless.em")}</em>.
        </h3>
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          {/* Graphic */}
          <div className="mx-auto w-full max-w-md">
            <CpuArchitecture
              text="改善"
              className="w-full h-auto"
            />
          </div>
          {/* Feature list */}
          <ul className="grid gap-6 sm:grid-cols-2">
            {features.map((f, idx) => (
              <li key={idx} className="flex items-start gap-3">
                {f.icon}
                <div>
                  <h3 className="font-semibold leading-none mb-1">
                    {f.title}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {f.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
} 