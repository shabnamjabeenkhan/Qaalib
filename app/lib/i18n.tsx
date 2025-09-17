"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type SupportedLanguage = "en" | "so";

type Dictionary = Record<string, string>;

type I18nContextValue = {
  lang: SupportedLanguage;
  setLang: (lang: SupportedLanguage) => void;
  t: (key: string) => string;
};

const I18N_STORAGE_KEY = "qaalib.lang";

const en: Dictionary = {
  "brand.name": "Qaalib Tutors",
  dashboard: "Dashboard",
  login: "Login",
  signup: "Sign Up",
  pricing: "Pricing",
  forum: "Forum",
  account: "Account",
  settings: "Settings",
  signout: "Sign Out",
  upgradePlan: "Upgrade Plan",
  chooseYourPlan: "Choose your plan",
  supportYourLearning: "Support your learning and unlock all modules.",
  purchase: "Purchase",
  redirecting: "Redirecting…",
  active: "Active",
  monthShort: "mo",
  yearShort: "yr",
  admin: "Admin",
  // Hero
  "hero.title": "Bilingual GCSE/IGCSE Maths that actually clicks",
  "hero.subtitle": "Clear, exam-focused lessons explained in both English and Somali—so students truly understand and parents can follow along.",
  "hero.video.alt": "How Qaalib works",
  // Content section
  "content.title": "Bilingual GCSE/IGCSE Maths, built for Somali learners.",
  "content.p1": "Short, annotated video lessons in English + Somali, plus notes, quizzes, and progress tracking. Built to help students and adults reach GCSE/IGCSE goals.",
  "content.p2": "Start free with intro modules. Upgrade anytime for full access. Parental SMS updates available on progress milestones.",
  "content.cta.getStarted": "Get Started",
  "content.cta.browseVideos": "Browse Videos",
  // Pricing
  "pricing.title": "Simple, Affordable Plans",
  "pricing.subtitle": "Choose the plan that fits your needs. All plans include full access to our platform.",
  "pricing.loading": "Loading plans...",
  "pricing.popular": "Popular",
  "pricing.currentPlan": "Current Plan",
  "pricing.settingUpCheckout": "Setting up checkout...",
  "pricing.currentPlanCheck": "✓ Current Plan",
  "pricing.managePlan": "Manage Plan",
  "pricing.getStarted": "Get Started",
  "pricing.bestValueAnnual": "Best value — annual billing",
  "pricing.bestValueSave": "Best value — save $${amount} vs monthly",
  "pricing.userHasOther": "You have an active subscription that's not shown above. Contact support for assistance.",
  "pricing.noPlans": "No plans available.",
  "pricing.benefit.1": "Bilingual GCSE/IGCSE maths lessons (English + Somali)",
  "pricing.benefit.2": "Step‑by‑step worked examples and exam strategies",
  "pricing.benefit.3": "Module progress tracking and completion badges",
  "pricing.benefit.4": "In‑lesson summary notes + your own saved study notes",
  "pricing.benefit.5": "Past paper PDF viewer with resources for each module",
  // FAQ
  "faq.title": "Frequently Asked Questions",
  "faq.q1": "What ages is Qaalib for?",
  "faq.a1": "Primarily GCSE/IGCSE Maths learners (roughly 12–16). Lessons are structured from foundations to higher-tier topics.",
  "faq.q2": "Is the teaching bilingual?",
  "faq.a2": "Yes. Every concept is explained in both English and Somali so students fully understand, and parents can follow progress.",
  "faq.q3": "How do subscriptions and refunds work?",
  "faq.a3": "Monthly or Yearly subscription with cancel-anytime. If you experience a billing issue, contact support within 7 days for help.",
  "faq.q4": "How will parents get notified about progress?",
  "faq.a4": "Parents can receive email updates about completed lessons and quiz results. SMS/WhatsApp alerts are coming soon.",
  "faq.q5": "What’s included in the plan?",
  "faq.a5": "All lessons, worked examples, topic quizzes, and ongoing updates. No hidden fees.",
  "faq.q6": "Can I use it on mobile?",
  "faq.a6": "Yes. Qaalib works on phones, tablets, and desktops.",
  // Footer
  "footer.copyright": "© {year} Qaalib, All rights reserved",
  // Core features
  "core.seamless": "Everything working together ",
  "core.seamless.em": "seamlessly",
  "core.auth": "Auth",
  "core.auth.desc": "Clerk integration for secure user management.",
  "core.payments": "Payments",
  "core.payments.desc": "Polar-powered subscriptions & billing.",
  "core.rt": "Real-Time Data",
  "core.rt.desc": "Convex database with live queries & mutations.",
  "core.emails": "Emails",
  "core.emails.desc": "Transactional & marketing emails with Resend.",
  "core.docker": "Dockerized",
  "core.docker.desc": "Container-ready for any platform.",
  "core.rapid": "Rapid Setup",
  "core.rapid.desc": "Docs & guides for fast onboarding.",
  // Testimonials
  "testimonials.title": "Testimonials",
  "testimonials.heading": "What students and parents say",
  "testimonials.subtitle": "Real stories from learners using Qaalib to prepare for GCSE/IGCSE Maths.",
  // Sidebar / Dashboard
  "sidebar.dashboard": "Dashboard",
  "sidebar.adminPanel": "Admin Panel",
  "sidebar.modules": "Modules",
  "sidebar.markComplete": "Mark as complete",
  "sidebar.markIncomplete": "Mark as incomplete",
  // Dashboard main
  "dash.selectModule": "Select a module from the sidebar",
  "dash.completed": "Completed",
  "dash.markComplete": "Mark complete",
  "dash.summary": "Summary",
  "dash.notes": "Notes",
  "dash.resources": "Resources",
  "dash.noResources": "No resources",
  "dash.videoUnavailable": "Video for this module isn’t available yet.",
  "dash.lockedContent": "Locked content — upgrade to watch",
  // Notes editor actions
  "dash.addNotes": "Add notes…",
  "dash.save": "Save",
  "dash.saving": "Saving…",
  // Settings page
  "settings.profile": "Profile preferences",
  "settings.examBoard": "Exam board",
  "settings.select": "Select…",
  "settings.subject": "Subject",
  "settings.parentPhone": "Parent phone number (optional)",
  "settings.sms": "Receive SMS updates",
  "settings.saving": "Saving…",
  "settings.saveChanges": "Save changes",
  "settings.saved": "Settings saved",
  "settings.saveFailed": "Failed to save settings",
  "settings.invalidPhone": "Enter a valid phone number in international format (e.g. +44 7700 900123).",
  // Subscription status
  "sub.title": "Subscription Status",
  "sub.disabled": "Subscription functionality is currently disabled.",
  "sub.requiresBackend": "Subscription data requires backend services.",
  "sub.signInPrompt": "Please sign in to view your subscription details",
  "sub.loading": "Loading subscription details...",
  "sub.none": "You don't have an active subscription",
  "sub.manage": "Manage your subscription and billing",
  "sub.amount": "Amount",
  "sub.nextBilling": "Next Billing",
  "sub.na": "N/A",
  "sub.willCancel": "Your subscription will be canceled at the end of the current billing period.",
  "sub.manageBtn": "Manage Subscription",
  "sub.loadingBtn": "Loading...",
  // Chat
  "chat.na.title": "Chat Not Available",
  "chat.na.body": "Chat functionality is currently disabled or requires backend services.",
  "chat.cfgErr.title": "Chat Configuration Error",
  "chat.cfgErr.body": "Chat functionality requires proper backend configuration.",
  "chat.placeholder": "Say something...",
  "chat.send": "Send",
  // Student progress
  "sp.overall": "Overall Progress",
  "sp.modulesCompleted": "Modules completed",
  "sp.velocity": "Velocity",
  "sp.modsPerDay": "mods/day",
  "sp.remaining": "Remaining",
  "sp.modules": "modules",
  "sp.eta": "Expected completion date",
  "sp.projected": "Expected completion date",
  "sp.dailyCompletions": "Daily Completions",
  "sp.last30": "Last 30 days",
  // Test email form
  "email.test.title": "Test Email Functionality",
  "email.test.desc": "Send a test email to verify your email configuration is working correctly.",
  "email.to": "To Email Address *",
  "email.subject": "Subject (Optional)",
  "email.message": "Message (Optional)",
  "email.placeholder": "test@example.com",
  "email.sending": "Sending Test Email",
  "email.send": "Send Test Email",
  "email.enterEmail": "Please enter an email address",
  "email.enterValid": "Please enter a valid email address",
  "email.sent": "Test email sent. Check your inbox (and spam folder).",
  "email.sandboxOnly": "When using sandbox domain, you can only send to your Resend account email address. Please enter the email you used to sign up for Resend, or verify a custom domain.",
  "email.domainNotVerified": "Domain not verified. Either use 'onboarding@resend.dev' as sender email, or verify your custom domain in Resend dashboard.",
  // About me
  "about.title": "About the Tutor",
  "about.leadTutor": "Lead Tutor",
  "about.subject": "GCSE/IGCSE Mathematics",
  "about.years": "Years teaching",
  "about.students": "Students supported",
  "about.bilingual": "Bilingual",
  "about.langs": "English & Somali",
  "about.p1": "Assalaamu 'alaykum. My name is Mahamood Ismail. I have over 18 years of experience helping hundreds of students pass their GCSE/IGCSE Maths exams with confidence. I explain every concept step-by-step in both English and Somali so nothing gets lost in translation.",
  "about.p2": "I focus on understanding first, then exam technique—bridging language gaps so you learn faster and retain more.",
};

// Somali translations (Af-Soomaali). Some terms kept in English when commonly used in tech context.
const so: Dictionary = {
  "brand.name": "Qaalib",
  dashboard: "Dashboard",
  login: "Gal",
  signup: "Isdiiwaan geli",
  pricing: "Qiimeynta",
  forum: "Wadahadal",
  account: "Akoon",
  settings: "Dejinta",
  signout: "Ka bax",
  upgradePlan: "Kordhi Qorshaha",
  chooseYourPlan: "Dooro qorshahaaga",
  supportYourLearning: "Taageer barashadaada oo fur dhammaan casharrada.",
  purchase: "Iibso",
  redirecting: "Waxaa lagu leexinayaa…",
  active: "Firfircoon",
  monthShort: "bil",
  yearShort: "sano",
  admin: "Maamul",
  // Hero
  "hero.title": "Xisaab GCSE/IGCSE laba‑luqadood ah oo si dhab ah u fahamsiinaya",
  "hero.subtitle": "Casharro imtixaan‑ku‑saleysan oo ku sharraxan Ingiriisi iyo Af‑Soomaali—ardaydu si dhab ah bay u fahmaan, waalidkuna way la socon karaan.",
  "hero.video.alt": "Sida Qaalib u shaqeeyo",
  // Content section
  "content.title": "Xisaab GCSE/IGCSE laba‑luqadood ah, loogu talagalay ardayda Soomaaliyeed.",
  "content.p1": "Casharro muuqaal ah oo gaagaaban oo la sharraxay (Ingiriisi + Af‑Soomaali), qoraallo, imtixaano kooban, iyo dabagal horumar.",
  "content.p2": "Ka bilow casharrada hordhaca ah bilaash. U cusbooneysii mar kasta si aad u hesho dhammaan gelitaanka. Waalidku waxay heli karaan SMS marka la gaaro yoolalka.",
  "content.cta.getStarted": "Bilow",
  "content.cta.browseVideos": "Daawo Fiidiyowyada",
  // Pricing
  "pricing.title": "Qorshayaal sahlan oo la awoodi karo",
  "pricing.subtitle": "Dooro qorshaha kugu habboon. Dhammaan qorshayaashu waxay leeyihiin gelitaan buuxa.",
  "pricing.loading": "Qorshayaal ayaa soo degaya…",
  "pricing.popular": "Caan",
  "pricing.currentPlan": "Qorshaha hadda",
  "pricing.settingUpCheckout": "Checkout ayaa diyaarsanaya…",
  "pricing.currentPlanCheck": "✓ Qorshaha hadda",
  "pricing.managePlan": "Maamul qorshaha",
  "pricing.getStarted": "Bilow",
  "pricing.bestValueAnnual": "Qiimaha ugu fiican — lacag‑bixin sanadle ah",
  "pricing.bestValueSave": "Qiimaha ugu fiican — badbaadi $${amount} marka la barbar dhigo bil kasta",
  "pricing.userHasOther": "Waxaad leedahay rukumo firfircoon oo aan kor ku xusin. La xiriir taageerada.",
  "pricing.noPlans": "Qorshayaal ma jiraan.",
  "pricing.benefit.1": "Casharro xisaabeed laba‑luqadood (Ingiriisi + Af‑Soomaali)",
  "pricing.benefit.2": "Tusaalooyin tallaabo‑tallaabo ah iyo xeelado imtixaan",
  "pricing.benefit.3": "Dabagalka horumarka module‑yada iyo calaamado dhammaystir",
  "pricing.benefit.4": "Qoraallo kooban oo casharka dhexdiisa ah + qoraalladaada",
  "pricing.benefit.5": "Akhriska PDF‑yada past paper‑rada module kasta",
  // FAQ
  "faq.title": "Su’aalaha Inta Badan La Isweydiiyo",
  "faq.q1": "Da’ noocee ah ayuu Qaalib u yahay?",
  "faq.a1": "Ugu horrayn ardayda Xisaabta GCSE/IGCSE (qiyaastii 12–16). Casharradu waxay ka socdaan aasaas ilaa heer sare.",
  "faq.q2": "Ma laba‑luqadood baa wax lagu dhigaa?",
  "faq.a2": "Haa. Mawduuc kasta waxaa lagu sharraxaa Ingiriisi iyo Af‑Soomaali si ardaydu u fahmaan, waalidkuna ula socdaan.",
  "faq.q3": "Sidee bay rukumadu iyo lacag‑celinta u shaqeeyaan?",
  "faq.a3": "Rukumo bille ah oo la joojin karo mar kasta. Haddii dhibaato ka timaado lacag bixinta, la xiriir taageerada 7 maalmood gudahood.",
  "faq.q4": "Sidee waalidiintu u heli doonaan wargelin horumar?",
  "faq.a4": "Waalidiintu waxay heli karaan iimayl ku saabsan casharrada dhammaystiran iyo natiijooyinka imtixaanka. SMS/WhatsApp ayaa dhowaan imanaya.",
  "faq.q5": "Maxaa ku jira qorshaha?",
  "faq.a5": "Dhammaan casharrada, tusaalooyinka la xalliyay, imtixaanada mawduuca, iyo cusboonaysiinta joogtada ah. Ma jiraan kharashyo qarsoon.",
  "faq.q6": "Ma mobilada ayaan ku isticmaali karaa?",
  "faq.a6": "Haa. Qaalib wuxuu ka shaqeeyaa telefoon, tablet, iyo kumbuyuutar.",
  // Footer
  "footer.copyright": "© {year} Qaalib, Xuquuqda oo dhan waa la dhowray",
  // Core features
  "core.seamless": "Wax walba si wadajir ah ayey u shaqeynayaan ",
  "core.seamless.em": "si habsami leh",
  "core.auth": "Aqoonsi",
  "core.auth.desc": "Clerk oo ammaan ah oo maamula isticmaalayaasha.",
  "core.payments": "Lacag-bixin",
  "core.payments.desc": "Rukumo iyo biilal uu wado Polar.",
  "core.rt": "Xog Waqti‑dhab ah",
  "core.rt.desc": "Keyd‑xogeedka Convex oo leh su’aalo/mutaashino toos ah.",
  "core.emails": "Emails",
  "core.emails.desc": "Fariimo ganacsi iyo macaamiil oo Resend.",
  "core.docker": "Docker",
  "core.docker.desc": "Diyaar u ah weel (container) meel kasta.",
  "core.rapid": "Dejin Degdeg ah",
  "core.rapid.desc": "Dukumentiyo iyo hageyaal degdeg kuugu bilowda.",
  // Testimonials
  "testimonials.title": "Faallooyin",
  "testimonials.heading": "Waxa ay ardaydu iyo waalidiintu ka yiraahdeen",
  "testimonials.subtitle": "Sheekooyin dhabta ah ee diyaargarowga GCSE/IGCSE.",
  // Sidebar / Dashboard
  "sidebar.dashboard": "Dashboard",
  "sidebar.adminPanel": "Guddi Maamul",
  "sidebar.modules": "Module‑yo",
  "sidebar.markComplete": "Calaamadee dhammaystiran",
  "sidebar.markIncomplete": "Calaamadee aan dhammaystirnayn",
  // Dashboard main
  "dash.selectModule": "Ka dooro module‑ga dhinaca",
  "dash.completed": "La dhammaystiray",
  "dash.markComplete": "Calaamadee dhammaystiran",
  "dash.summary": "Kooban",
  "dash.notes": "Qoraallo",
  "dash.resources": "Kheyraad",
  "dash.noResources": "Kheyraad ma jiro",
  "dash.videoUnavailable": "Fiidiyowga module‑gan weli lama heli karo.",
  "dash.lockedContent": "Waxyaabaha la xannibay — u cusbooneysii si aad u daawato",
  // Notes editor actions
  "dash.addNotes": "Ku qor qoraallo…",
  "dash.save": "Kaydi",
  "dash.saving": "Waxaa la kaydinayaa…",
  // Settings page
  "settings.profile": "Doorbidyada profile‑ka",
  "settings.examBoard": "Guddiga imtixaanka",
  "settings.select": "Dooro…",
  "settings.subject": "Mawduuc",
  "settings.parentPhone": "Lambarka taleefanka waalidka (ikhtiyaari)",
  "settings.sms": "Hel cusboonaysiin SMS",
  "settings.saving": "Waxaa la kaydinayaa…",
  "settings.saveChanges": "Kaydi isbeddellada",
  "settings.saved": "Dejinta waa la kaydiyay",
  "settings.saveFailed": "Kaydinta waa ku guuldareysatay",
  "settings.invalidPhone": "Geli lambar sax ah oo caalami ah (tusaale +44 7700 900123).",
  // Subscription status
  "sub.title": "Xaaladda Rukummada",
  "sub.disabled": "Rukummadu waa naafo hadda.",
  "sub.requiresBackend": "Xogta rukummadu waxay u baahan tahay adeegyada backend.",
  "sub.signInPrompt": "Gali si aad u aragto faahfaahinta rukummadaada",
  "sub.loading": "Xogta rukummada ayaa soo degaysa…",
  "sub.none": "Ma lihid rukumo firfircoon",
  "sub.manage": "Maamul rukummadaada iyo biilka",
  "sub.amount": "Lacag",
  "sub.nextBilling": "Lacag‑bixinta xigta",
  "sub.na": "Ma jiro",
  "sub.willCancel": "Rukummadaada waa la joojin doonaa dhammaadka muddadan hadda.",
  "sub.manageBtn": "Maamul Rukummada",
  "sub.loadingBtn": "Waxaa la rarayaa…",
  // Chat
  "chat.na.title": "Chat lama heli karo",
  "chat.na.body": "Chat‑ka waa naafo ama wuxuu u baahan yahay adeegyo backend.",
  "chat.cfgErr.title": "Qalad qaabeyn chat",
  "chat.cfgErr.body": "Chat‑ku wuxuu u baahan yahay qaabeyn sax ah.",
  "chat.placeholder": "Wax sheeg…",
  "chat.send": "Soo dir",
  // Student progress
  "sp.overall": "Horumarka Guud",
  "sp.modulesCompleted": "Module‑yo la dhammaystiray",
  "sp.velocity": "Xawaare",
  "sp.modsPerDay": "mod/maalin",
  "sp.remaining": "Hadhay",
  "sp.modules": "module‑yo",
  "sp.eta": "Waqtiga la filayo",
  "sp.projected": "Qiyaasta dhammaadka",
  "sp.dailyCompletions": "Dhammaystir Maalinle",
  "sp.last30": "30kii maalmood ee la soo dhaafay",
  // Test email form
  "email.test.title": "Tijaabi Email‑ka",
  "email.test.desc": "Soo dir email tijaabo ah si aad u xaqiijiso qaabeynta email‑ka.",
  "email.to": "Cinwaanka Email‑ka *",
  "email.subject": "Mawduuc (Ikhtiyaari)",
  "email.message": "Fariin (Ikhtiyaari)",
  "email.placeholder": "test@example.com",
  "email.sending": "Email tijaabo ah ayaa la diraa",
  "email.send": "Dir Email Tijaabo",
  "email.enterEmail": "Geli cinwaan email",
  "email.enterValid": "Geli cinwaan email sax ah",
  "email.sent": "Email tijaabo ah waa la diray. Ka hubi sanduuqaaga (iyo spam).",
  "email.sandboxOnly": "Marka la isticmaalayo sandbox, waxaad u diri kartaa kaliya email‑kaaga Resend. Ama xaqiiji domain gaar ah.",
  "email.domainNotVerified": "Domain lama xaqiijin. Isticmaal 'onboarding@resend.dev' ama xaqiiji domain‑kaaga.",
  // About me
  "about.title": "Ku saabsan Bare‑ga",
  "about.leadTutor": "Bare Sare",
  "about.subject": "Xisaab GCSE/IGCSE",
  "about.years": "Sano waxbarid",
  "about.students": "Arday la taageeray",
  "about.bilingual": "Laba‑luqadood",
  "about.langs": "Ingiriisi & Af‑Soomaali",
  "about.p1": "Asalaamu calaykum. Magacaygu waa [Tutor Name]. In ka badan 18 sano ayaan arday badan ku caawiyay inay ku gudbaan imtixaanka GCSE/IGCSE Xisaabta. Mawduuc kasta waxaan u sharraxaa tallaabo‑tallaabo Ingiriisi iyo Af‑Soomaali si aan wax u lumin.",
  "about.p2": "Waxaan diiradda saaraa fahamka marka hore, dabadeed farsamada imtixaanka—si aan u buuxiyo farqiga luqadda oo aad si dhakhso leh u barato.",
};

const DICTS: Record<SupportedLanguage, Dictionary> = { en, so };

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>(() => {
    try {
      const saved = (typeof window !== "undefined" && localStorage.getItem(I18N_STORAGE_KEY)) as SupportedLanguage | null;
      if (saved === "en" || saved === "so") return saved;
      const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "en";
      return nav.startsWith("so") ? "so" : "en";
    } catch {
      return "en";
    }
  });

  const setLang = useCallback((l: SupportedLanguage) => {
    setLangState(l);
    try { localStorage.setItem(I18N_STORAGE_KEY, l); } catch {}
  }, []);

  useEffect(() => {
    try { document.documentElement.lang = lang; } catch {}
  }, [lang]);

  const t = useCallback((key: string) => {
    const dict = DICTS[lang] || en;
    return dict[key] ?? en[key] ?? key;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return (
    <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Graceful fallback if provider isn't mounted yet (SSR/edge cases)
    return {
      lang: "en" as SupportedLanguage,
      setLang: () => {},
      t: (key: string) => (DICTS.en[key] ?? key),
    } as I18nContextValue;
  }
  return ctx;
}


