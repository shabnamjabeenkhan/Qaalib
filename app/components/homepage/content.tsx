import { Button } from "~/components/ui/button";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

export default function ContentSection() {
  return (
    <section id="content" className="py-16 md:py-32">
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid gap-6 md:grid-cols-2 md:gap-12">
          <h2 className="text-4xl font-medium">
            Bilingual GCSE/IGCSE Maths, built for Somali learners.
          </h2>
          <div className="space-y-6">
            <p>
              Short, annotated video lessons in English + Somali, plus notes, quizzes, and progress tracking. Built to help students and adults reach GCSE/IGCSE goals.
            </p>
            <p>
              Start free with intro modules. Upgrade anytime for full access. Parental SMS updates available on progress milestones.
            </p>
            <div className="flex items-center gap-3">
              <Button asChild size="sm" className="gap-1 pr-1.5">
                <Link to="/sign-up">
                  <span>Get Started</span>
                  <ChevronRight className="size-2" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm" className="gap-1 pr-1.5">
                <Link to="/videos">
                  <span>Browse Videos</span>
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
