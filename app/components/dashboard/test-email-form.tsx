import { useState } from "react";
import { useAction } from "convex/react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Mail, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../convex/_generated/api";
import { useI18n } from "~/lib/i18n";

export function TestEmailForm() {
  const { t } = useI18n();
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const sendTestEmail = useAction(api.sendEmails.sendTestEmailToAddress);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!toEmail) {
      toast.error(t("email.enterEmail"));
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(toEmail)) {
      toast.error(t("email.enterValid"));
      return;
    }

    setIsLoading(true);
    try {
      const result = await sendTestEmail({
        toEmail,
        subject: subject || undefined,
        message: message || undefined,
      });
      
      if (result.success) {
        toast.success(t("email.sent"));
        // Reset form
        setToEmail("");
        setSubject("");
        setMessage("");
      }
    } catch (error) {
      console.error("Failed to send test email:", error);
      
      // Handle specific Resend validation errors
      if (error instanceof Error && error.message.includes("You can only send testing emails")) {
        toast.error(t("email.sandboxOnly"));
      } else if (error instanceof Error && error.message.includes("domain not verified")) {
        toast.error(t("email.domainNotVerified"));
      } else {
        toast.error(error instanceof Error ? error.message : "Failed to send test email");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5" />
          {t("email.test.title")}
        </CardTitle>
        <CardDescription>
          {t("email.test.desc")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="toEmail">{t("email.to")}</Label>
            <Input
              id="toEmail"
              type="email"
              placeholder={t("email.placeholder")}
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="subject">{t("email.subject")}</Label>
            <Input
              id="subject"
              type="text"
              placeholder="Test Email from Qaalib"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={isLoading}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="message">{t("email.message")}</Label>
            <Textarea
              id="message"
              placeholder="Custom message for your test email..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={isLoading}
              rows={4}
            />
          </div>
          
          <Button type="submit" disabled={isLoading} className="w-full min-w-[160px]">
            {isLoading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("email.sending")}</>) : (<><Send className="mr-2 h-4 w-4" /> {t("email.send")}</>)}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
} 