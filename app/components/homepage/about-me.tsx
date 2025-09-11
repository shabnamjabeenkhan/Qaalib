import { useI18n } from "~/lib/i18n";
import React from "react";
import CountAnimation from "components/count-animation";

export default function AboutMeSection() {
  const { t } = useI18n();
  const statsRef = React.useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = React.useState(false);

  React.useEffect(() => {
    if (!statsRef.current) return;
    const element = statsRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(element);
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section id="about" className="py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-6">
        <div className="max-w-3xl mx-auto text-center space-y-2">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">{t("about.title")}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start mt-8">
          {/* Profile card */}
          <div className="md:col-span-1">
            <div className="rounded-2xl border overflow-hidden shadow-sm bg-background">
              <div className="aspect-square w-full bg-muted">
                <img
                  src="https://images.unsplash.com/photo-1527980965255-d3b416303d12?q=80&w=800&auto=format&fit=crop"
                  alt="Tutor profile placeholder"
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 text-center">
                <div className="font-medium">{t("about.leadTutor")}</div>
                <div className="text-muted-foreground text-sm">{t("about.subject")}</div>
              </div>
            </div>
          </div>

          {/* Copy + stats */}
          <div className="md:col-span-2">
            <p className="text-muted-foreground text-base md:text-lg">{t("about.p1")}</p>

            <div ref={statsRef} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center mt-6">
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">
                  {inView ? <CountAnimation number={18} suffix="+" /> : <span>0+</span>}
                </div>
                <div className="text-muted-foreground text-sm">{t("about.years")}</div>
              </div>
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">
                  {inView ? <CountAnimation number={500} suffix="+" /> : <span>0+</span>}
                </div>
                <div className="text-muted-foreground text-sm">{t("about.students")}</div>
              </div>
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">{t("about.bilingual")}</div>
                <div className="text-muted-foreground text-sm">{t("about.langs")}</div>
              </div>
            </div>

            <p className="text-muted-foreground text-sm md:text-base mt-4 text-center md:text-left">{t("about.p2")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}


