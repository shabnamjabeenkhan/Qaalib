[] Make sure the ETA calculation is accurate. (i.e. based on how many modules they are completing per day)
[] Use uploadthing for file storage.
[] Make the platform internationalized for Somalia students.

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
  - Dropdown
  - Button
  - Cards for the metrics containers
  - Checkbox button (optional)
  - Chart (use evilcharts) - done
  - File Upload button
  - Use a markdown editor (tiptap?) so that admins can edit the summary section of each module.
  - Feedback modal after they complete a module (https://ui.lndev.me/components/feedback-interaction)

Extra:
  - Custom loadig spinner to be used across the app between page loads
  - Video card loader - npx shadcn@latest add "https://motion-primitives.com/c/border-trail.json" (https://motion-primitives.com/docs/border-trail)
  

Extra features:
  - AI chat functionality where students can ask questions about the lecture and it has context of both the lecture and the notes and the PDF book content. (gpt-4o-mini?)