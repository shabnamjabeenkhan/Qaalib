import { Button } from "~/components/ui/button";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { useI18n } from "~/lib/i18n";

export default function ContentSection() {
  const { t } = useI18n();
  return (
    <section id="content" className="py-16 md:py-32">
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid gap-6 md:grid-cols-2 md:gap-12">
          <h2 className="text-4xl font-medium">
            {t("content.title")}
          </h2>
          <div className="space-y-6">
            <p>
              {t("content.p1")}
            </p>
            <p>
              {t("content.p2")}
            </p>
            <div className="flex items-center gap-3">
              <Button asChild size="sm" className="gap-1 pr-1.5">
                <Link to="/sign-up">
                  <span>{t("content.cta.getStarted")}</span>
                  <ChevronRight className="size-2" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm" className="gap-1 pr-1.5">
                <Link to="/videos">
                  <span>{t("content.cta.browseVideos")}</span>
                  <ChevronRight className="size-2" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
