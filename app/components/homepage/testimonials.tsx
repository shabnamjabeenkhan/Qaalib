import { motion } from "motion/react";
import { TestimonialsColumn } from "~/components/ui/testimonials-columns-1";
import { useI18n } from "~/lib/i18n";

const testimonials = [
  {
    text: "I finally understood algebra after years of struggling. The Somali explanations made all the difference.",
    image: "https://randomuser.me/api/portraits/women/1.jpg",
    name: "Ifrah",
    role: "Year 10 student",
  },
  {
    text: "My son went from a 4 to an 8 in six months. Lessons are clear, structured and motivating.",
    image: "https://randomuser.me/api/portraits/men/2.jpg",
    name: "Abdirahman",
    role: "Parent",
  },
  {
    text: "Short videos focused on exam-style questions—exactly what I needed for revision.",
    image: "https://randomuser.me/api/portraits/women/3.jpg",
    name: "Sumaya",
    role: "Year 11 student",
  },
  {
    text: "The bilingual approach is unique. I could help my daughter even though I’m not fluent in English.",
    image: "https://randomuser.me/api/portraits/men/4.jpg",
    name: "Mohamed",
    role: "Parent",
  },
  {
    text: "Clear methods, plenty of practice, and step-by-step solutions. It builds real confidence.",
    image: "https://randomuser.me/api/portraits/women/5.jpg",
    name: "Amina",
    role: "Student",
  },
  {
    text: "We used it alongside school lessons—massive improvement in exam technique.",
    image: "https://randomuser.me/api/portraits/women/6.jpg",
    name: "Hodan",
    role: "Parent",
  },
  {
    text: "Everything is explained in plain language first, then linked to exam wording. Brilliant.",
    image: "https://randomuser.me/api/portraits/men/7.jpg",
    name: "Yusuf",
    role: "Student",
  },
  {
    text: "As a teacher, I recommend it to EAL students—bilingual support is a game-changer.",
    image: "https://randomuser.me/api/portraits/women/8.jpg",
    name: "Layla",
    role: "Teacher",
  },
  {
    text: "Easy to follow, practical and exam-focused. Helped me jump two grades.",
    image: "https://randomuser.me/api/portraits/men/9.jpg",
    name: "Hamza",
    role: "Student",
  },
];

const firstColumn = testimonials.slice(0, 3);
const secondColumn = testimonials.slice(3, 6);
const thirdColumn = testimonials.slice(6, 9);

export default function TestimonialsSection() {
  const { t } = useI18n();
  return (
    <section id="testimonials" className="bg-background my-20 relative">
      <div className="container z-10 mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true }}
          className="flex flex-col items-center justify-center max-w-[540px] mx-auto"
        >
          <div className="flex justify-center">
            <div className="border py-1 px-4 rounded-lg">{t("testimonials.title")}</div>
          </div>
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-bold tracking-tighter mt-5">
            {t("testimonials.heading")}
          </h2>
          <p className="text-center mt-5 opacity-75">
            {t("testimonials.subtitle")}
          </p>
        </motion.div>

        <div className="flex justify-center gap-6 mt-10 [mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)] max-h-[740px] overflow-hidden">
          <TestimonialsColumn testimonials={firstColumn} duration={15} />
          <TestimonialsColumn testimonials={secondColumn} className="hidden md:block" duration={19} />
          <TestimonialsColumn testimonials={thirdColumn} className="hidden lg:block" duration={17} />
        </div>
      </div>
    </section>
  );
}


