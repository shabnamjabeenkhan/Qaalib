"use client";
import { Navbar } from "./navbar";
import { HeroVideoDialog } from "~/components/ui/hero-video-dialog";
import { useI18n } from "~/lib/i18n";

export default function HeroSection({
  loaderData,
}: {
  loaderData?: { isSignedIn: boolean; hasActiveSubscription: boolean };
}) {
  const { t } = useI18n();
  return (
    <section id="hero">
      <Navbar loaderData={loaderData} />
      <div className="bg-muted dark:bg-background py-24 md:py-32">
        <div className="mx-auto max-w-3xl px-6 text-center space-y-6">
          <h1 className="text-balance text-4xl font-semibold md:text-5xl">
            {t("hero.title")}
          </h1>
          <p className="text-muted-foreground text-lg md:text-xl">
            {t("hero.subtitle")}
          </p>
        </div>

        <div className="mx-auto max-w-5xl px-6 mt-10">
          <HeroVideoDialog
            animationStyle="from-center"
            videoSrc="https://youtu.be/nUk47WSiS30?feature=shared"
            thumbnailSrc="/kaizen.png"
            thumbnailAlt={t("hero.video.alt")}
          />
        </div>
      </div>
    </section>
  );
}


