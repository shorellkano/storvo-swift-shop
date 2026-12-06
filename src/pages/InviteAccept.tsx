import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Check, Store } from "lucide-react";
import { ROLE_LABELS, ROLE_COLORS, type TeamRole } from "@/lib/teamPermissions";
import storvoLogo from "@/assets/storvo-logo.png";
import { toast } from "sonner";

type Preview = { store_name: string; logo_url: string | null; role: TeamRole; expires_at: string };

export default function InviteAccept() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const validToken = !!token && token.length >= 16 && token.length <= 256;

  useEffect(() => {
    let alive = true;
    setPreview(null); setAccepted(false); setError(""); setLoading(false);
    if (authLoading || !user || !validToken) return;
    setLoading(true);
    Promise.resolve((supabase as any).rpc("storvo_team_invitation_preview", { p_token: token }))
      .then(({ data, error: rpcError }) => {
        if (!alive) return;
        if (rpcError || !data) setError("This invitation is unavailable. Sign in with the verified email address the merchant invited, or request a new link.");
        else setPreview(data as Preview);
      })
      .catch(() => { if (alive) setError("Unable to check invitation. Please try again."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, user?.id, authLoading, validToken]);

  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick(); const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  const requestCode = async (address: string) => {
    const normalized = address.trim().toLowerCase();
    if (busy || seconds > 0 || !validToken || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return;
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({ email: normalized, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/invite/${encodeURIComponent(token!)}` } });
      if (authError) throw authError;
      setSentEmail(normalized); setCode(""); setRetryAt(Date.now() + 60000);
      toast.success("Check your inbox for your Storvo verification code.");
    } catch { toast.error("Unable to send the code. Please wait a moment and try again."); }
    finally { setBusy(false); }
  };

  const verifyCode = async () => {
    if (busy || !sentEmail || !/^\d{8}$/.test(code)) return;
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.verifyOtp({ email: sentEmail, token: code, type: "email" });
      if (authError) throw authError;
      setCode("");
    } catch { toast.error("Invalid or expired code. Check the code or request another."); }
    finally { setBusy(false); }
  };

  const accept = async () => {
    if (!preview || !user || !validToken || accepting) return;
    setAccepting(true);
    try {
      const { data, error: rpcError } = await (supabase as any).rpc("storvo_accept_team_invitation", { p_token: token });
      if (rpcError || !data?.accepted) throw new Error("Unable to accept this invitation. It may have expired or already been used.");
      if (data.store_id) sessionStorage.setItem(`storvo:active-store:${user.id}`, data.store_id);
      setAccepted(true); toast.success("You have joined the team.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to accept invitation."); }
    finally { setAccepting(false); }
  };

  return <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
    <div className="w-full max-w-md">
      <img src={storvoLogo} alt="Storvo" className="h-10 w-auto mx-auto mb-8" />
      <div className="rounded-2xl border border-border bg-card shadow-sm p-8 text-center space-y-4">
        {authLoading || loading ? <p className="text-muted-foreground">Checking invitation…</p> : !validToken || error ? <>
          <AlertCircle className="h-10 w-10 text-destructive mx-auto" />
          <h1 className="text-xl font-bold">Invitation unavailable</h1>
          <p className="text-sm text-muted-foreground">{error || "Invalid invitation link."}</p>
          {user && validToken ? <Button variant="outline" className="w-full" onClick={async () => { await signOut(); setSentEmail(""); setEmail(""); }}>Use another email</Button> : <Button variant="outline" className="w-full" onClick={() => navigate("/")}>Go to Storvo</Button>}
        </> : accepted ? <>
          <Check className="h-10 w-10 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-bold">Welcome to the team!</h1>
          <Button className="w-full" onClick={() => navigate("/dashboard")}>Go to Dashboard</Button>
        </> : !user ? <>
          <Store className="h-10 w-10 text-primary mx-auto" />
          <h1 className="text-xl font-bold">You have a Storvo invitation</h1>
          <p className="text-sm text-muted-foreground">Enter the email address the merchant invited. We'll send you a one-time code. No password needed.</p>
          {!sentEmail ? <form className="space-y-3 text-left" onSubmit={e => { e.preventDefault(); void requestCode(email); }}>
            <Label htmlFor="invite-email">Invited email address</Label>
            <Input id="invite-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
            <Button type="submit" className="w-full" disabled={busy || seconds > 0}>{busy ? "Sending…" : "Send verification code"}</Button>
          </form> : <form className="space-y-3 text-left" onSubmit={e => { e.preventDefault(); void verifyCode(); }}>
            <p className="text-sm">Code sent to <strong>{sentEmail}</strong>.</p>
            <Label htmlFor="invite-code">Eight-digit code</Label>
            <Input id="invite-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} />
            <Button type="submit" className="w-full" disabled={busy || code.length !== 8}>{busy ? "Verifying…" : "Verify email"}</Button>
            <Button type="button" variant="ghost" className="w-full" disabled={busy || seconds > 0} onClick={() => void requestCode(sentEmail)}>{seconds ? `Resend in ${seconds}s` : "Resend code"}</Button>
            <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => { setSentEmail(""); setCode(""); }}>Change email</Button>
          </form>}
          <Button variant="ghost" className="w-full" onClick={() => navigate(`/auth?redirect=${encodeURIComponent(`/invite/${token}`)}`)}>Use existing password instead</Button>
        </> : preview ? <>
          {preview.logo_url ? <img src={preview.logo_url} alt="" className="h-14 w-14 rounded-xl object-cover mx-auto" /> : <Store className="h-10 w-10 text-primary mx-auto" />}
          <h1 className="text-xl font-bold">Join {preview.store_name}</h1>
          <Badge variant="outline" className={ROLE_COLORS[preview.role]}>{ROLE_LABELS[preview.role]}</Badge>
          <p className="text-sm text-muted-foreground">Accepting as {user.email}</p>
          <Button className="w-full" disabled={accepting} onClick={accept}>{accepting ? "Accepting…" : "Accept Invitation"}</Button>
          <Button variant="outline" className="w-full" onClick={() => navigate("/")}>Decline</Button>
        </> : <p className="text-muted-foreground">Checking invitation…</p>}
      </div>
    </div>
  </div>;
}
