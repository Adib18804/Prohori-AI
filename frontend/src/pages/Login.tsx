import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth, AccountSuspendedError } from "@/contexts/AuthContext";
import AccountStatusScreen, { type SuspensionInfo } from "@/components/AccountStatusScreen";
import {
  Eye,
  EyeOff,
  Code2,
  ShieldCheck,
  Sparkles,
  Lock,
  KeyRound,
  ArrowRight,
  Building2,
  CheckCircle2,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Input, Label } from "@/components/ui/Input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { cn } from "@/lib/utils";
import { ProhoriBrand } from "@/components/brand/ProhoriBrand";
import { API_BASE_URL } from "@/config/api";

const highlights = [
  {
    icon: ShieldCheck,
    title: "Screen every prompt before your LLM",
    desc: "Detect prompt injections, jailbreaks, and policy risks in real time before inference.",
  },
  {
    icon: Sparkles,
    title: "Explainable security verdicts",
    desc: "Inspect clear reasoning, risk scores, and audit trails for every decision.",
  },
  {
    icon: Code2,
    title: "API Gateway & Multi-Tenant Workspace",
    desc: "Integrate via REST API or deploy a protected team chat workspace with RBAC.",
  },
];

const selectClassName =
  "flex h-10 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/15";

const inputClassName =
  "h-10 rounded-xl border-stone-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition-colors focus-visible:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-600/15";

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
  const [requestedRole, setRequestedRole] = useState<"user" | "client_admin" | "prohori_admin">("user");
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
            organization: requestedRole === "client_admin" ? organization.trim() || undefined : undefined,
            organization_domain: requestedRole === "client_admin" ? organizationDomain.trim() || undefined : undefined,
            requested_role: requestedRole,
            use_case: requestedRole === "client_admin" ? useCase : undefined,
          });

      if (user?.approval_status === "pending") {
        setPendingVerification(true);
        setLoading(false);
        return;
      }

      const normalizedRole = (user?.role ?? "")
        .trim()
        .toLowerCase()
        .replace(/_/g, "");

      const rawRedirect = new URLSearchParams(window.location.search).get("redirect");
      const safeRedirect = rawRedirect && rawRedirect.startsWith("/") ? rawRedirect : null;
      const redirectTo =
        safeRedirect ||
        (normalizedRole === "superadmin" || normalizedRole === "admin" || normalizedRole === "prohoriadmin"
          ? "/admin"
          : normalizedRole === "clientadmin"
            ? "/company-workspace"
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
    <div className="flex min-h-[100dvh] overflow-x-hidden bg-[#fbfaf8] text-slate-900">
      {/* Left – brand & product showcase panel */}
      <div className="relative hidden w-[44%] flex-shrink-0 flex-col justify-between overflow-hidden border-r border-stone-200/80 bg-[#f3f2ee] p-10 lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(15, 118, 110, 0.14) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-12 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />

        <div className="relative">
          <Link to="/" className="inline-block">
            <ProhoriBrand size="lg" subtitle="AI Security Gateway" />
          </Link>
        </div>

        <div className="relative my-auto py-10">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-white/80 px-3 py-1 text-xs font-semibold text-teal-800 shadow-2xs backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
            Explainable AI Defense Platform
          </div>

          <motion.h2
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="text-4xl font-bold tracking-tight text-slate-950 leading-[1.15] xl:text-[2.75rem]"
          >
            Every prompt defended.
            <br />
            <span className="bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 bg-clip-text text-transparent">
              Every verdict explained.
            </span>
          </motion.h2>

          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-600">
            Prohori screens prompts before they reach your language model and returns a transparent security verdict for your application or team workspace.
          </p>

          <div className="mt-8 space-y-3">
            {highlights.map((h, i) => (
              <motion.div
                key={h.title}
                initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.4,
                  delay: reduceMotion ? 0 : 0.1 + i * 0.08,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex items-start gap-3.5 rounded-2xl border border-stone-200/80 bg-white/75 p-4 shadow-2xs backdrop-blur-sm"
              >
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                  <h.icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{h.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-slate-600">{h.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-stone-200/80 pt-5 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
            REST Security API
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
            Protected Chat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
            Multi-Tenant RBAC
          </span>
        </div>
      </div>

      {/* Right – auth form */}
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            "w-full rounded-3xl border border-stone-200/90 bg-white p-6 shadow-[0_8px_30px_rgb(15,23,42,0.04)] transition-all duration-300 sm:p-8",
            isLogin ? "max-w-[440px]" : "max-w-[520px]"
          )}
        >
          <div className="mb-6 lg:hidden">
            <Link to="/" className="inline-block">
              <ProhoriBrand size="md" subtitle="AI Security Gateway" />
            </Link>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[26px]">
              {isLogin ? "Sign in to Prohori" : "Create your account"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {isLogin
                ? "Access your protected workspace, API keys, and audit logs."
                : "Get started with the Security Check API and protected chat workspace."}
            </p>
          </div>

          {notice && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-sm font-medium text-amber-900"
            >
              {notice}
            </div>
          )}

          {/* Segmented mode switcher */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-stone-200/80 bg-[#f3f2ee] p-1">
            {(["login", "register"] as const).map((tab) => {
              const active = isLogin === (tab === "login");
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setIsLogin(tab === "login");
                    setError("");
                    setPendingVerification(false);
                  }}
                  className={cn(
                    "h-9 rounded-lg text-sm font-semibold transition-all duration-200",
                    active
                      ? "bg-white text-slate-950 shadow-xs ring-1 ring-stone-200/70"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {tab === "login" ? "Sign in" : "Create account"}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                Work or personal email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                className={inputClassName}
                required
              />
            </div>

            {!isLogin && (
              <>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-xs font-semibold text-slate-700">
                      Full name
                    </Label>
                    <Input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rahman"
                      autoComplete="name"
                      className={inputClassName}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="username" className="text-xs font-semibold text-slate-700">
                      Username
                    </Label>
                    <Input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="alex_sec"
                      autoComplete="username"
                      className={inputClassName}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="requestedRole" className="text-xs font-semibold text-slate-700">
                    Account type
                  </Label>
                  <select
                    id="requestedRole"
                    value={requestedRole}
                    onChange={(e) =>
                      setRequestedRole(e.target.value as "user" | "client_admin" | "prohori_admin")
                    }
                    className={selectClassName}
                  >
                    <option value="user">Standard User</option>
                    <option value="client_admin">Client / Company Admin (Approval)</option>
                    <option value="prohori_admin">System Admin — Prohori Team (Approval)</option>
                  </select>
                </div>

                {requestedRole === "client_admin" && (
                  <>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="organization" className="text-xs font-semibold text-slate-700">
                          Organization
                        </Label>
                        <Input
                          id="organization"
                          type="text"
                          value={organization}
                          onChange={(e) => setOrganization(e.target.value)}
                          placeholder="Acme AI Labs"
                          autoComplete="organization"
                          className={inputClassName}
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="organizationDomain" className="text-xs font-semibold text-slate-700">
                            Company domain
                          </Label>
                          <span className="text-[11px] text-slate-400">Optional</span>
                        </div>
                        <Input
                          id="organizationDomain"
                          type="text"
                          value={organizationDomain}
                          onChange={(e) => setOrganizationDomain(e.target.value)}
                          placeholder="company.com"
                          className={inputClassName}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="useCase" className="text-xs font-semibold text-slate-700">
                        Primary use case
                      </Label>
                      <select
                        id="useCase"
                        value={useCase}
                        onChange={(e) => setUseCase(e.target.value)}
                        className={selectClassName}
                      >
                        <option value="Security Assessment API">Security Assessment API</option>
                        <option value="Protected Chat Workspace">Protected Chat Workspace</option>
                        <option value="Enterprise AI Governance">Enterprise AI Governance</option>
                        <option value="Research / Hackathon">Research / Hackathon</option>
                      </select>
                    </div>
                  </>
                )}

                {requestedRole === "client_admin" && !pendingVerification && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-teal-900">
                    <Building2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-teal-700" />
                    <span>
                      Client Admin accounts require Super Admin approval before workspace management features are unlocked.
                    </span>
                  </div>
                )}

                {requestedRole === "prohori_admin" && !pendingVerification && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-indigo-900">
                    <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-indigo-700" />
                    <span>
                      System Admin accounts are for Prohori AI technical support staff and require Super Admin approval before accessing the Control Center.
                    </span>
                  </div>
                )}

                {pendingVerification && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                    Your <strong>{requestedRole === "prohori_admin" ? "System Admin" : "Client Admin"}</strong> registration is <strong>pending Super Admin verification</strong>. You will gain access once approved.
                  </div>
                )}
              </>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
                  Password
                </Label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => setShowPasswordHelp(true)}
                    className="text-xs font-semibold text-teal-700 underline-offset-4 transition hover:text-teal-800 hover:underline focus-visible:outline-none"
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
                  placeholder="Enter your password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  className={cn(inputClassName, "pr-10")}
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
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <Lock className="h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{loading ? "Processing..." : isLogin ? "Sign in" : "Create account"}</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 space-y-3 text-center">
            <p className="text-xs text-slate-500">
              {isLogin
                ? "Gateway API keys are managed inside your workspace."
                : "Registration creates an account; gateway API keys are issued in the Developer Portal."}
            </p>
            <button
              type="button"
              onClick={() => navigate("/developers")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 transition hover:text-teal-800 hover:underline"
            >
              Read the API quickstart
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-stone-100 pt-4 text-xs font-medium text-slate-500">
            <Link to="/privacy" className="transition hover:text-teal-700">
              Privacy
            </Link>
            <Link to="/terms" className="transition hover:text-teal-700">
              Terms
            </Link>
            <Link to="/security" className="transition hover:text-teal-700">
              Security
            </Link>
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
        <DialogContent className="max-w-md rounded-2xl border-stone-200 bg-white p-6 shadow-2xl">
          <DialogHeader className="pr-8 text-left">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
              <KeyRound className="h-5 w-5" />
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900">Password recovery</DialogTitle>
            <DialogDescription className="pt-1 text-sm leading-6 text-slate-600">
              Enter your account email and we&apos;ll send you a secure link to reset your password.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePasswordResetRequest} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-email" className="text-xs font-semibold text-slate-700">
                Email address
              </Label>
              <Input
                id="reset-email"
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@company.com"
                className={inputClassName}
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
              <button
                type="submit"
                disabled={resetLoading || !resetEmail.trim()}
                className="min-h-11 flex-1 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resetLoading ? "Sending link..." : "Send reset link"}
              </button>
              <button
                type="button"
                onClick={() => setShowPasswordHelp(false)}
                className="min-h-11 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-stone-50"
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
