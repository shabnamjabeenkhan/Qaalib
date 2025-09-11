"use client";
import SubscriptionStatus from "~/components/subscription-status";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Skeleton } from "~/components/ui/skeleton";
import { toast } from "sonner";
import { useIsMobile } from "~/hooks/use-mobile";
import { Loader2 } from "lucide-react";
import { isValidPhoneNumber } from "libphonenumber-js";
import { useI18n } from "~/lib/i18n";

export default function Page() {
  const { t } = useI18n();
  const profile = useQuery(api.profiles.get, {} as any);
  const saveProfile = useMutation(api.profiles.upsertOnboarding);

  const [examBoard, setExamBoard] = useState("");
  const [pathway, setPathway] = useState("");
  const [phone, setPhone] = useState("");
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const isMobile = useIsMobile();
  const validPhone = phone.trim().length > 0 && isValidPhoneNumber(phone, "GB");

  // If phone becomes invalid, ensure opt-in is turned off
  useEffect(() => {
    if (!validPhone && smsOptIn) setSmsOptIn(false);
  }, [validPhone, smsOptIn]);

  useEffect(() => {
    if (profile) {
      setExamBoard(profile.examBoard || "");
      setPathway(profile.pathway || "");
      setPhone(profile.phone || "");
      setSmsOptIn(!!profile.smsOptIn);
    }
  }, [profile]);

  const onSave = async () => {
    setSaving(true);
    try {
      await saveProfile({
        examBoard: examBoard || undefined,
        pathway: pathway || undefined,
        phone: phone || undefined,
        smsOptIn,
      } as any);
      toast.success("Settings saved", {
        // i18n toast message
        position: isMobile ? "bottom-center" : "bottom-right",
      });
    } catch (err) {
      toast.error(t("settings.saveFailed"), {
        position: isMobile ? "bottom-center" : "bottom-right",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            <SubscriptionStatus />
          </div>
          <div className="px-4 lg:px-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">{t("settings.profile")}</CardTitle></CardHeader>
              <CardContent>
                {profile === undefined ? (
                  <div className="space-y-2">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <Label>{t("settings.examBoard")}</Label>
                      <select className="border p-2 rounded w-full" value={examBoard} onChange={(e) => setExamBoard(e.target.value)}>
                        <option value="">{t("settings.select")}</option>
                        <option value="aqa">AQA</option>
                        <option value="edexcel">Pearson Edexcel</option>
                        <option value="ocr">OCR</option>
                        <option value="wjec">WJEC / Eduqas</option>
                        <option value="ccea">CCEA (Northern Ireland)</option>
                        <option value="caie">Cambridge International (CAIE)</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t("settings.subject")}</Label>
                      <select className="border p-2 rounded w-full" value={pathway} onChange={(e) => setPathway(e.target.value)}>
                        <option value="">{t("settings.select")}</option>
                        <option value="math-gcse">Maths (GCSE)</option>
                        <option value="biology-gcse">Biology (GCSE)</option>
                        <option value="physics-a-level">Physics (A-Level)</option>
                        <option value="chemistry-a-level">Chemistry (A-Level)</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t("settings.parentPhone")}</Label>
                      <Input placeholder="+44 7700 900123" value={phone} onChange={(e) => setPhone(e.target.value)} />
                      <label className="flex items-center gap-2 text-sm mt-2">
                        <input type="checkbox" checked={smsOptIn} onChange={(e) => setSmsOptIn(e.target.checked)} disabled={!validPhone} />
                        {t("settings.sms")}
                      </label>
                    </div>
                    <Button onClick={onSave} disabled={saving || (phone.trim() !== "" && !validPhone)}>
                      {saving && <Loader2 className="animate-spin" />}
                      {saving ? t("settings.saving") : t("settings.saveChanges")}
                    </Button>
                    {phone.trim() !== "" && !validPhone && (
                      <p className="text-destructive text-sm mt-2">{t("settings.invalidPhone")}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
