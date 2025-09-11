import { Navbar } from "./navbar";
import { HeroVideoDialog } from "~/components/ui/hero-video-dialog";

export default function HeroSection({
  loaderData,
}: {
  loaderData?: { isSignedIn: boolean; hasActiveSubscription: boolean };
}) {
  return (
    <section id="hero">
      <Navbar loaderData={loaderData} />
      <div className="bg-muted dark:bg-background py-24 md:py-32">
        <div className="mx-auto max-w-3xl px-6 text-center space-y-6">
          <h1 className="text-balance text-4xl font-semibold md:text-5xl">
            Bilingual GCSE/IGCSE Maths that actually clicks
          </h1>
          <p className="text-muted-foreground text-lg md:text-xl">
            Clear, exam-focused lessons explained in both English and Somali—so students truly understand and parents can follow along.
          </p>
        </div>

        <div className="mx-auto max-w-5xl px-6 mt-10">
          <HeroVideoDialog
            animationStyle="from-center"
            videoSrc="https://youtu.be/nUk47WSiS30?feature=shared"
            thumbnailSrc="/kaizen.png"
            thumbnailAlt="How Qaalib works"
          />
        </div>
      </div>
    </section>
  );
}


