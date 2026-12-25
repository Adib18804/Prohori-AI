import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth, AccountSuspendedError } from "@/contexts/AuthContext";
import AccountStatusScreen, { type SuspensionInfo } from "@/components/AccountStatusScreen";
import { Eye, EyeOff, Code2, Zap, Lock, KeyRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { cn } from "@/lib/utils";
import { ProhoriBrand } from "@/components/brand/ProhoriBrand";
import { API_BASE_URL } from "@/config/api";

const highlights = [
  {
    icon: Zap,
    title: "Check before your model",
    desc: "Receive a security verdict before your app calls its LLM",
  },
  {
    icon: Code2,
    title: "Built for integration",
    desc: "Call the Security Check API from your server",
  },
  {
    icon: Eye,
    title: "Understand the verdict",
    desc: "See a reason and risk details with each completed check",
  },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [organizationDomain, setOrganizationDomain] = useState("");
  const [requestedRole, setRequestedRole] = useState<"user" | "client_admin">("user");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [useCase, setUseCase] = useState("Security Assessment API");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [suspended, setSuspended] = useState<SuspensionInfo | null>(null);
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [loading, setLoading] = useState(false);
  const [showPasswordHelp, setShowPasswordHelp] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const reduceMotion = useReducedMotion();

  const handlePasswordResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMessage("");
    setResetLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.detail || "Could not send password reset email.");
      }
      setResetMessage(
        data?.message ||
          "If an account with that email exists, a password reset link has been sent."
      );
    } catch (err: any) {
      setResetError(err?.message || "Could not send password reset email.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuspended(null);
    setLoading(true);
    try {
      const user = isLogin
        ? await login(email, password)
        : await register(email, username, password, {
            full_name: fullName.trim() || undefined,
            organization: organization.trim() || undefined,
            organization_domain: organizationDomain.trim() || undefined,
            requested_role: requestedRole,
            use_case: useCase,
          });

      if (user?.approval_status === "pending") {
        setPendingVerification(true);
        setLoading(false);
        return;
      }

      // Normalise role exactly as AuthContext does.
      const normalizedRole = (user?.role ?? "")
        .trim()
        .toLowerCase()
        .replace(/_/g, "");

      const rawRedirect = new URLSearchParams(window.location.search).get("redirect");
      const safeRedirect = rawRedirect && rawRedirect.startsWith("/") ? rawRedirect : null;
      const redirectTo =
        safeRedirect ||
        (normalizedRole === "superadmin" || normalizedRole === "admin"
          ? "/admin"
          : "/dashboard");
      navigate(redirectTo);
    } catch (err) {
      if (err instanceof AccountSuspendedError) {
        setSuspended(err.suspension);
      } else {
        setError(err instanceof Error ? err.message : "Authentication failed");
      }
    } finally {
      setLoading(false);
    }
  };

  if (suspended) {
    return <AccountStatusScreen info={suspended} onBack={() => setSuspended(null)} />;
  }

  return (
    <div className="flex min-h-[100dvh] overflow-x-hidden bg-background">
      {/* Left – brand panel */}
      <div className="hidden lg:flex flex-col justify-between w-[46%] flex-shrink-0 relative overflow-hidden border-r border-border bg-surface/40">
        <div className="absolute inset-0 grid-pattern" />
        <div className="ambient-orb w-96 h-96 bg-primary -top-24 -left-24" />
        <div className="ambient-orb w-80 h-80 bg-accent bottom-10 -right-16" />

        <div className="relative p-10">
          <ProhoriBrand size="lg" subtitle="AI security gateway" />

          <div className="relative px-10 pb-6">
            <motion.h2
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="text-4xl font-bold tracking-tight leading-tight xl:text-5xl"
            >
              A security check
              <br />
              <span className="gradient-text">before your AI.</span>
            </motion.h2>
            <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
              Prohori screens a prompt and returns a verdict for your app to act on. If allowed, your app calls its own language model. The protected chat is a product demo.
            </p>
          </div>

          <div className="relative px-10 pb-10 space-y-5">
            {highlights.map((h, i) => (
              <motion.div
                key={h.title}
                initial={reduceMotion ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.45,
                  delay: reduceMotion ? 0 : 0.15 + i * 0.1,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex items-start gap-3"
              >
                <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                  <h.icon className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{h.title}</div>
                  <div className="text-sm text-muted-foreground">{h.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Right – auth form */}
      <div className="flex min-w-0 flex-1 items-center justify-center px-4 py-8 sm:p-6">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md rounded-3xl border border-indigo-100 bg-white/90 p-5 shadow-xl shadow-indigo-950/[0.06] backdrop-blur sm:p-8"
        >
          <div className="mb-8 lg:hidden"><ProhoriBrand size="md" subtitle="AI security gateway" /></div>

          <h1 className="text-3xl font-bold tracking-tight">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1.5 mb-6 text-sm leading-6 text-muted-foreground">
            {isLogin
              ? "Sign in to your Prohori workspace and API tools."
              : "Create an account to explore the Security Check API and protected chat demo."}
          </p>

          {notice && (
            <div role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900">
              {notice}
            </div>
          )}

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface border border-border mb-6">
            {(["login", "register"] as const).map((tab) => (
              <motion.button
                key={tab}
                type="button"
                onClick={() => setIsLogin(tab === "login")}
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                className={cn(
                  "min-h-11 py-2 text-sm font-medium rounded-md transition-all duration-200",
                  isLogin === (tab === "login")
                    ? "bg-primary/15 text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab === "login" ? "Login" : "Register"}
              </motion.button>
            ))}
          </div>

          <motion.form layout onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                required
              />
            </div>

            {!isLogin && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="requestedRole">Account Type</Label>
                    <select
                      id="requestedRole"
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value as "user" | "client_admin")}
                      className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <option value="user">Standard User</option>
                      <option value="client_admin">Company / Client Admin (Requires Approval)</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="organizationDomain">Company Domain (optional)</Label>
                    <Input
                      id="organizationDomain"
                      type="text"
                      value={organizationDomain}
                      onChange={(e) => setOrganizationDomain(e.target.value)}
                      placeholder="brac.net"
                    />
                  </div>
                </div>

                {pendingVerification && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Your Client Admin registration is <strong>pending Super Admin verification</strong>. You will gain access once approved.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="fullName">Full name</Label>
                    <Input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rahman"
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="alex_sec"
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="requestedRole">Account Type</Label>
                    <select
                      id="requestedRole"
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value as "user" | "client_admin")}
                      className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <option value="user">Standard User</option>
                      <option value="client_admin">Company / Client Admin (Requires Approval)</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="organizationDomain">Company Domain (optional)</Label>
                    <Input
                      id="organizationDomain"
                      type="text"
                      value={organizationDomain}
                      onChange={(e) => setOrganizationDomain(e.target.value)}
                      placeholder="brac.net"
                    />
                  </div>
                </div>

                {pendingVerification && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    Your Client Admin registration is <strong>pending Super Admin verification</strong>. You will gain access once approved.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="organization">Company / Organization</Label>
                    <Input
                      id="organization"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Acme AI Labs"
                      autoComplete="organization"
                    />
                  </div>
                  <div>
                    <Label htmlFor="useCase">Primary use case</Label>
                    <select
                      id="useCase"
                      value={useCase}
                      onChange={(e) => setUseCase(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <option value="Security Assessment API">Security Assessment API</option>
                      <option value="Protected Chat Workspace">Protected Chat Workspace</option>
                      <option value="Enterprise AI Governance">Enterprise AI Governance</option>
                      <option value="Research / Hackathon">Research / Hackathon</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <Label htmlFor="password">Password</Label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => setShowPasswordHelp(true)}
                    className="text-xs font-bold text-indigo-700 underline-offset-4 transition hover:text-cyan-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-700 focus-visible:outline-none"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-danger/10 border border-danger/30 text-danger text-sm px-3 py-2.5 flex items-center gap-2">
                <Lock className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="w-full"
            >
              {loading ? "Processing…" : isLogin ? "Sign in" : "Create account"}
            </Button>
          </motion.form>

          <p className="text-center text-xs text-muted-foreground mt-8">
            {isLogin
              ? "Your API key is managed separately in your workspace."
              : "Registration creates an account; it does not create a gateway API key."}
          </p>
          <button type="button" onClick={() => navigate('/developers')} className="mt-3 w-full text-center text-sm font-semibold text-primary transition hover:underline">
            Read the API quickstart
          </button>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
            <Link to="/privacy" className="transition hover:text-indigo-700">Privacy</Link>
            <Link to="/terms" className="transition hover:text-indigo-700">Terms</Link>
            <Link to="/security" className="transition hover:text-indigo-700">Security</Link>
          </div>
        </motion.div>
      </div>

      <Dialog
        open={showPasswordHelp}
        onOpenChange={(open) => {
          setShowPasswordHelp(open);
          if (open) {
            setResetEmail(email);
            setResetError("");
            setResetMessage("");
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl border-indigo-100 bg-white p-6 shadow-2xl">
          <DialogHeader className="pr-8 text-left">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <DialogTitle className="text-xl font-extrabold text-slate-900">Password recovery</DialogTitle>
            <DialogDescription className="pt-1 text-sm leading-6 text-slate-600">
              Enter your account email and we&apos;ll send you a secure link to reset your password.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePasswordResetRequest} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-email" className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Email address
              </Label>
              <Input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@company.com"
                className="h-11 rounded-xl border-slate-200"
              />
            </div>

            {resetError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {resetError}
              </div>
            )}

            {resetMessage && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-800">
                {resetMessage}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="submit"
                disabled={resetLoading || !resetEmail.trim()}
                className="min-h-11 flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
              >
                {resetLoading ? "Sending link..." : "Send reset link"}
              </Button>
              <button
                type="button"
                onClick={() => setShowPasswordHelp(false)}
                className="min-h-11 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
