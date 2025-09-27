Main Todos:

- Zak's dad: record 1–2 min video showing lesson style (whiteboard + bilingual)
- Zak's dad: collect real student testimonials (with permission) for landing page
- Zak's dad: review and confirm landing page translations; provide corrections
- Zak's dad: provide tutor photo/classroom image for About section
- Zak's dad: verify FAQ accuracy; send updates for edits

- Zak: review design system (colors/fonts) and propose changes if needed
- Zak: propose improved dashboard layout for chapters → modules hierarchy

- Dev: Improve Design of the landing page + import key info from qaalibacademy.com
- Dev: Implement per‑module quizzes (admin‑authored MCQs) and gate completion on pass
- Dev: Add modules and chapters based on what Zak was able to get from his Dad. (Ask Obaid for details)
- Dev: Implement SMS notifications end‑to‑end (Convex actions + Twilio send/limits); verify working


Design components we need:

- Landing page
  - Navbar
  - Hero + Video (so that they see exactly how they're going to be taught)
  - About Me Section (Experience & Proof of Impact)
    - Helped 100s of students etc. (https://bundui.io/components/count-animation)
  - Testimonials
  - Pricing
  - FAQ
  - Footer
- Dashboard
  - Cards for the metrics containers
  - Checkbox button (optional)
  - File Upload button
  - Use a markdown editor (tiptap?) so that admins can edit the summary section of each module.
  - Feedback modal after they complete a module (https://ui.lndev.me/components/feedback-interaction)

Extra features:
  - Use uploadthing for file storage.
  - AI chat functionality where students can ask questions about the lecture and it has context of both the lecture and the notes and the PDF book content. (gpt-4o-mini?)