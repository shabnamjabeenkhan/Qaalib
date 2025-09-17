import type { Route } from "./+types/onboarding";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useAuth, useUser } from "@clerk/react-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Separator } from "~/components/ui/separator";
import { isValidPhoneNumber } from "libphonenumber-js";
import NavigationLoader from "~/components/navigation-loader";

const STEPS = ["Exam board", "Choose subject", "Parent SMS (optional)", "Done"] as const;

export async function loader({}: Route.LoaderArgs) {
  return {};
}

export default function Onboarding() {
  const navigate = useNavigate();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && adminEmails.includes(user.primaryEmailAddress.emailAddress.toLowerCase());

  const profile = useQuery(api.profiles.get, {} as any);
  const saveProfile = useMutation(api.profiles.upsertOnboarding);
  
  const [step, setStep] = useState(0);
  const [examBoard, setExamBoard] = useState<string>("");
  const [pathway, setPathway] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [smsOptIn, setSmsOptIn] = useState<boolean>(false);
  const validPhone = phone.trim().length > 0 && isValidPhoneNumber(phone, "GB");

  useEffect(() => {
    if (!validPhone && smsOptIn) setSmsOptIn(false);
  }, [validPhone, smsOptIn]);

  // Populate initial state from profile once it loads
  useEffect(() => {
    if (profile) {
      if (profile.examBoard) setExamBoard(profile.examBoard);
      if (profile.pathway) setPathway(profile.pathway);
      if (profile.phone) setPhone(profile.phone);
      if (profile.smsOptIn) setSmsOptIn(!!profile.smsOptIn);
    }
  }, [profile]);

  const canNext = useMemo(() => {
    if (step === 0) return examBoard.trim().length > 0;
    if (step === 1) return pathway.trim().length > 0;
    if (step === 2) {
      if (!smsOptIn) return true; // optional
      return validPhone;
    }
    return true;
  }, [step, examBoard, pathway, phone, smsOptIn, validPhone]);

  // Short-circuit render to avoid flashing the form while we determine the redirect
  if (!isSignedIn) {
    return (
      <>
        <div className="min-h-screen grid place-items-center"><NavigationLoader /></div>
        <Navigate to="/sign-in" replace />
      </>
    );
  }

  if (isAdmin) {
    return (
      <>
        <div className="min-h-screen grid place-items-center"><NavigationLoader /></div>
        <Navigate to="/admin" replace />
      </>
    );
  }

  if (profile === undefined) {
    // Loading profile; don't show the multi-step form yet
    return <div className="min-h-screen grid place-items-center"><NavigationLoader /></div>;
  }

  if (profile && (profile.onboardingComplete || profile.pathway)) {
    return (
      <>
        <div className="min-h-screen grid place-items-center"><NavigationLoader /></div>
        <Navigate to="/dashboard" replace />
      </>
    );
  }

  const onNext = async () => {
    if (step < STEPS.length - 1) {
      if (step === 0) {
        await saveProfile({ examBoard } as any);
      } else if (step === 2) {
        await saveProfile({ examBoard, pathway, phone: phone || undefined, smsOptIn } as any);
      }
      setStep((s) => s + 1);
    } else {
      await saveProfile({ examBoard, pathway, phone: phone || undefined, smsOptIn, onboardingComplete: true } as any);
      navigate("/dashboard");
    }
  };

  const onBack = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-xl shadow-lg">
        <CardContent className="p-6">
          <Stepper step={step} />
          <Separator className="my-6" />
          <div className="relative min-h-[360px] pb-16">
            <AnimatePresence mode="wait">
              {step === 0 && (
                <StepContainer key="step-0">
                  <div className="space-y-4">
                    <h2 className="text-xl font-semibold">Select your exam board</h2>
                    <p className="text-muted-foreground">Choose your UK exam board to personalise content.</p>
                    <div className="grid grid-cols-1 gap-3">
                      {[
                        { id: "aqa", label: "AQA" },
                        { id: "edexcel", label: "Pearson Edexcel" },
                        { id: "ocr", label: "OCR" },
                        { id: "wjec", label: "WJEC / Eduqas" },
                        { id: "ccea", label: "CCEA (Northern Ireland)" },
                        { id: "caie", label: "Cambridge International (CAIE)" },
                      ].map((s) => (
                        <label key={s.id} className={`border rounded-md px-4 py-3 cursor-pointer transition ${examBoard === s.id ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/50"}`}>
                          <input
                            type="radio"
                            className="hidden"
                            name="examBoard"
                            value={s.id}
                            checked={examBoard === s.id}
                            onChange={() => setExamBoard(s.id)}
                          />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  </div>
                </StepContainer>
              )}

              {step === 1 && (
                <StepContainer key="step-0">
                  <div className="space-y-4">
                    <h2 className="text-xl font-semibold">Choose your subject</h2>
                    <p className="text-muted-foreground">Pick the example subject to tailor your dashboard.</p>
                    <div className="grid grid-cols-1 gap-3">
                      {[
                        { id: "math-gcse", label: "Maths (GCSE)" },
                        { id: "biology-gcse", label: "Biology (GCSE)" },
                        { id: "physics-a-level", label: "Physics (A-Level)" },
                        { id: "chemistry-a-level", label: "Chemistry (A-Level)" },
                      ].map((s) => (
                        <label key={s.id} className={`border rounded-md px-4 py-3 cursor-pointer transition ${pathway === s.id ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/50"}`}>
                          <input
                            type="radio"
                            className="hidden"
                            name="pathway"
                            value={s.id}
                            checked={pathway === s.id}
                            onChange={() => setPathway(s.id)}
                          />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  </div>
                </StepContainer>
              )}

              {step === 2 && (
                <StepContainer key="step-2">
                  <div className="space-y-4">
                    <h2 className="text-xl font-semibold">Parent SMS notifications (optional)</h2>
                    <p className="text-muted-foreground">This is for parents only. Enter a number to receive progress updates.</p>
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="phone">Parent phone number</Label>
                        <Input id="phone" placeholder="+44 7700 900123" value={phone} onChange={(e) => setPhone(e.target.value)} />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={smsOptIn} onChange={(e) => setSmsOptIn(e.target.checked)} disabled={!validPhone} />
                        I agree to receive SMS updates about student progress.
                      </label>
                    </div>
                  </div>
                </StepContainer>
              )}

              {step === 3 && (
                <StepContainer key="step-3">
                  <div className="space-y-4 text-center">
                    <h2 className="text-xl font-semibold">You’re all set</h2>
                    <p className="text-muted-foreground">We’ve saved your preferences. Head to your dashboard to get started.</p>
                  </div>
                </StepContainer>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={onBack} disabled={step === 0}>
                Back
              </Button>
              <Button onClick={onNext} disabled={!canNext}>
                {step === STEPS.length - 1 ? "Finish" : "Continue"}
              </Button>
            </div>
            {step === 2 && phone.trim() !== "" && !validPhone && (
              <p className="text-destructive text-sm mt-2">
                Enter a valid phone number in international format (e.g. +44 7700 900123).
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-6">
      {STEPS.map((label, idx) => (
        <div key={label} className="flex items-center gap-2">
          <div className="relative">
            <motion.div
              className={`h-10 w-10 rounded-full grid place-items-center border ${idx <= step ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-foreground border-muted-foreground/20"}`}
              initial={{ scale: 0.9, opacity: 0.6 }}
              animate={{ scale: idx === step ? 1.05 : 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              {idx + 1}
            </motion.div>
            {idx < STEPS.length - 1 && (
              <motion.div
                className="absolute left-10 top-1/2 -translate-y-1/2 h-0.5 w-12"
                initial={{ backgroundColor: "hsl(var(--muted))" }}
                animate={{ backgroundColor: idx < step ? "hsl(var(--primary))" : "hsl(var(--muted))" }}
              />
            )}
          </div>
          <span className="hidden sm:inline text-sm">{label}</span>
        </div>
      ))}
    </div>
  );
}

function StepContainer({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      className="absolute inset-0 overflow-auto pr-1"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.div>
  );
}


