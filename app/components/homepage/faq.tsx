import { FaqSection } from "~/components/ui/faq-section";

const FAQ_ITEMS = [
  {
    question: "What ages is Qaalib for?",
    answer:
      "Primarily GCSE/IGCSE Maths learners (roughly 12–16). Lessons are structured from foundations to higher-tier topics.",
  },
  {
    question: "Is the teaching bilingual?",
    answer:
      "Yes. Every concept is explained in both English and Somali so students fully understand, and parents can follow progress.",
  },
  {
    question: "How do subscriptions and refunds work?",
    answer:
      "Monthly subscription with cancel-anytime. If you experience a billing issue, contact support within 7 days for help.",
  },
  {
    question: "How will parents get notified about progress?",
    answer:
      "Parents can receive email updates about completed lessons and quiz results. SMS/WhatsApp alerts are coming soon.",
  },
  {
    question: "What’s included in the plan?",
    answer:
      "All lessons, worked examples, topic quizzes, and ongoing updates. No hidden fees.",
  },
  {
    question: "Can I use it on mobile?",
    answer:
      "Yes. Qaalib works on phones, tablets, and desktops.",
  },
];

export default function FAQ() {
  return (
    <FaqSection
      title="Frequently Asked Questions"
      items={FAQ_ITEMS}
    />
  );
}