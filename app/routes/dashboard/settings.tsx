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

export default function Page() {
  const profile = useQuery(api.profiles.get, {} as any);
  const saveProfile = useMutation(api.profiles.upsertOnboarding);

  const [examBoard, setExamBoard] = useState("");
  const [pathway, setPathway] = useState("");
  const [phone, setPhone] = useState("");
  const [smsOptIn, setSmsOptIn] = useState(false);

  useEffect(() => {
    if (profile) {
      setExamBoard(profile.examBoard || "");
      setPathway(profile.pathway || "");
      setPhone(profile.phone || "");
      setSmsOptIn(!!profile.smsOptIn);
    }
  }, [profile]);

  const onSave = async () => {
    await saveProfile({ examBoard: examBoard || undefined, pathway: pathway || undefined, phone: phone || undefined, smsOptIn } as any);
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
              <CardHeader className="pb-2"><CardTitle className="text-base">Profile preferences</CardTitle></CardHeader>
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
                      <Label>Exam board</Label>
                      <select className="border p-2 rounded w-full" value={examBoard} onChange={(e) => setExamBoard(e.target.value)}>
                        <option value="">Select…</option>
                        <option value="aqa">AQA</option>
                        <option value="edexcel">Pearson Edexcel</option>
                        <option value="ocr">OCR</option>
                        <option value="wjec">WJEC / Eduqas</option>
                        <option value="ccea">CCEA (Northern Ireland)</option>
                        <option value="caie">Cambridge International (CAIE)</option>
                      </select>
                    </div>
                    <div>
                      <Label>Subject</Label>
                      <select className="border p-2 rounded w-full" value={pathway} onChange={(e) => setPathway(e.target.value)}>
                        <option value="">Select…</option>
                        <option value="math-gcse">Maths (GCSE)</option>
                        <option value="biology-gcse">Biology (GCSE)</option>
                        <option value="physics-a-level">Physics (A-Level)</option>
                        <option value="chemistry-a-level">Chemistry (A-Level)</option>
                      </select>
                    </div>
                    <div>
                      <Label>Parent phone number (optional)</Label>
                      <Input placeholder="+44 7700 900123" value={phone} onChange={(e) => setPhone(e.target.value)} />
                      <label className="flex items-center gap-2 text-sm mt-2">
                        <input type="checkbox" checked={smsOptIn} onChange={(e) => setSmsOptIn(e.target.checked)} />
                        Receive SMS updates
                      </label>
                    </div>
                    <Button onClick={onSave}>Save changes</Button>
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
