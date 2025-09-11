export default function AboutMeSection() {
  return (
    <section id="about" className="py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-6">
        <div className="max-w-3xl mx-auto text-center space-y-2">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">About the Tutor</h2>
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
                <div className="font-medium">Lead Tutor</div>
                <div className="text-muted-foreground text-sm">GCSE/IGCSE Mathematics</div>
              </div>
            </div>
          </div>

          {/* Copy + stats */}
          <div className="md:col-span-2">
            <p className="text-muted-foreground text-base md:text-lg">
              Assalaamu 'alaykum. My name is [Tutor Name]. I have over 18 years of experience helping hundreds of students pass their GCSE/IGCSE Maths exams with confidence. I explain every concept step-by-step in both English and Somali so nothing gets lost in translation.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center mt-6">
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">18+</div>
                <div className="text-muted-foreground text-sm">Years teaching</div>
              </div>
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">500+</div>
                <div className="text-muted-foreground text-sm">Students supported</div>
              </div>
              <div className="rounded-2xl border p-4">
                <div className="text-3xl font-bold">Bilingual</div>
                <div className="text-muted-foreground text-sm">English & Somali</div>
              </div>
            </div>

            <p className="text-muted-foreground text-sm md:text-base mt-4 text-center md:text-left">
              I focus on understanding first, then exam technique—bridging language gaps so you learn faster and retain more.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}


