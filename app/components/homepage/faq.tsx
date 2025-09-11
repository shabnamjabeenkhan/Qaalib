import { FaqSection } from "~/components/ui/faq-section";
import { useI18n } from "~/lib/i18n";

export default function FAQ() {
  const { t } = useI18n();
  const FAQ_ITEMS = [
    { question: t("faq.q1"), answer: t("faq.a1") },
    { question: t("faq.q2"), answer: t("faq.a2") },
    { question: t("faq.q3"), answer: t("faq.a3") },
    { question: t("faq.q4"), answer: t("faq.a4") },
    { question: t("faq.q5"), answer: t("faq.a5") },
    { question: t("faq.q6"), answer: t("faq.a6") },
  ];
  return (
    <FaqSection
      title={t("faq.title")}
      items={FAQ_ITEMS}
    />
  );
}