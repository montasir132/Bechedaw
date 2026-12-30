"use client";

/**
 * Seller application: GET /getMyApplication shows where the buyer stands
 * (none / pending / rejected / approved) and POST /applySeller submits a new
 * one. The ID document is read client-side into a base64 image data URL
 * (png, jpeg or webp, ≤ 4MB — exactly what the server validates) and is
 * never displayed back: it's admin-only data.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Clock, FileText, ShieldCheck, X } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { applySeller, fetchMyApplication, formatDate, type MyApplication } from "@/lib/marketplace-api";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ErrorState from "@/components/dashboard/ErrorState";
import LoadingState from "@/components/dashboard/LoadingState";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { RoleGuard, useDashboardUser } from "@/components/dashboard/dashboard-user";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground";

const errorClass = "text-xs font-semibold text-danger";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

type SectionStatus = "loading" | "error" | "ready";

function ApplicationContent() {
  const user = useDashboardUser();

  const [data, setData] = useState<MyApplication | null>(null);
  const [state, setState] = useState<{ key: string; status: Exclude<SectionStatus, "loading"> }>({ key: "", status: "ready" });
  const [errorMsg, setErrorMsg] = useState("");
  const [retry, setRetry] = useState(0);

  const requestKey = `${user.id}|application|${retry}`;
  const status: SectionStatus = state.key === requestKey ? state.status : "loading";

  /* -------------------------------- form -------------------------------- */

  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [document, setDocument] = useState<{ dataUrl: string; name: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchMyApplication(ac.signal)
      .then((d) => {
        if (ac.signal.aborted) return;
        setData(d);
        // Seed the form from the account's saved business profile while the
        // response lands — never from a separate render-phase effect.
        setBusinessName((prev) => prev || d.businessName || "");
        setBusinessDescription((prev) => prev || d.businessDescription || "");
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setErrorMsg(e instanceof ApiError ? e.message : "Couldn't load your application.");
        setState({ key: requestKey, status: "error" });
      });
    return () => ac.abort();
  }, [requestKey, user.id]);

  const load = useCallback(() => setRetry((n) => n + 1), []);

  const readFile = useCallback((file: File | undefined) => {
    setErrors((e) => ({ ...e, document: "" }));
    setServerError(null);
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrors((e) => ({ ...e, document: "Use a PNG, JPEG or WebP image." }));
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrors((e) => ({ ...e, document: "The document must be 4MB or smaller." }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDocument({ dataUrl: String(reader.result ?? ""), name: file.name });
    reader.onerror = () => setErrors((e) => ({ ...e, document: "Couldn't read that file — try another." }));
    reader.readAsDataURL(file);
  }, []);

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    const name = businessName.trim();
    const desc = businessDescription.trim();
    if (name.length < 2 || name.length > 120) errs.businessName = "Business name must be 2-120 characters.";
    if (desc.length < 10 || desc.length > 1000) errs.businessDescription = "Description must be 10-1000 characters.";
    if (!document) errs.document = "Attach your ID document (NID or equivalent).";
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errs = validate();
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    setSubmitting(true);
    setServerError(null);
    try {
      await applySeller({
        businessName: businessName.trim(),
        businessDescription: businessDescription.trim(),
        nidOrDocument: document!.dataUrl,
      });
      toast.success("Application submitted", {
        description: "Our team will review it — you'll see the decision right here.",
      });
      setDocument(null);
      if (fileRef.current) fileRef.current.value = "";
      load();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Couldn't submit your application. Please try again.";
      setServerError(message);
      toast.danger("Couldn't submit your application", { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  /* ------------------------------- render ------------------------------- */

  if (status === "loading") return <LoadingState label="Loading your application…" />;

  if (status === "error") {
    return (
      <>
        <DashboardPageHeader
          title="Seller Application"
          description="Apply once with your business details and ID, and sell after our admins approve you."
        />
        <ErrorState title="Couldn't load your application" message={errorMsg} onRetry={load} />
      </>
    );
  }

  const application = data?.application ?? null;
  const sellerStatus = data?.sellerStatus ?? null;
  const alreadySeller = user.role === "seller";

  const banner = (() => {
    if (alreadySeller) {
      return {
        tone: "success" as const,
        icon: BadgeCheck,
        title: "You're an approved seller",
        body: "Your application was approved. Create listings, manage orders and track your sales from your dashboard.",
        action: (
          <Link
            href="/dashboard/listings/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Add a listing <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ),
      };
    }
    if (application?.status === "pending" || sellerStatus === "pending") {
      return {
        tone: "warning" as const,
        icon: Clock,
        title: "Your application is under review",
        body: `Submitted ${formatDate(application?.createdAt)}. An admin is checking your business details and ID document — the decision will appear on this page.`,
        action: null,
      };
    }
    if (application?.status === "rejected") {
      return {
        tone: "danger" as const,
        icon: FileText,
        title: "Your last application was rejected",
        body: application.reviewMessage
          ? `Reviewer's note: ${application.reviewMessage}`
          : "You can fix the details below and apply again.",
        action: null,
      };
    }
    return null;
  })();

  const showForm = !alreadySeller && application?.status !== "pending" && sellerStatus !== "pending";

  return (
    <>
      <DashboardPageHeader
        title="Seller Application"
        description="Apply once with your business details and ID, and sell after our admins approve you. Your ID document is visible only to admins."
      />

      {banner && (
        <div
          role="status"
          className={`mb-6 flex items-start gap-3 rounded-2xl border px-4 py-4 ${
            banner.tone === "success"
              ? "border-success/40 bg-success/10"
              : banner.tone === "warning"
                ? "border-[#EAB308]/50 bg-[#EAB308]/10"
                : "border-danger/30 bg-danger/5"
          }`}
        >
          <span
            className={`mt-0.5 inline-flex size-8 shrink-0 place-items-center rounded-full ${
              banner.tone === "success"
                ? "bg-success/15 text-success"
                : banner.tone === "warning"
                  ? "bg-[#EAB308]/20 text-[#A16207]"
                  : "bg-danger/10 text-danger"
            }`}
          >
            <banner.icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-extrabold ${
                banner.tone === "success" ? "text-success" : banner.tone === "warning" ? "text-[#A16207]" : "text-danger"
              }`}
            >
              {banner.title}
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{banner.body}</p>
            {application?.status && (
              <div className="mt-2 flex items-center gap-2">
                <StatusBadge status={application.status} className="capitalize" />
                {application.reviewedAt && (
                  <span className="text-xs font-semibold text-muted-foreground">
                    Reviewed {formatDate(application.reviewedAt)}
                  </span>
                )}
              </div>
            )}
          </div>
          {banner.action}
        </div>
      )}

      {showForm && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-extrabold text-foreground">Apply to sell</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Every application is reviewed by hand. Accurate information speeds up approval.
            </p>

            {serverError && (
              <div role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
                {serverError}
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="businessName" className="mb-1.5 block text-sm font-bold text-foreground">
                  Business name <span className="text-danger">*</span>
                </label>
                <input
                  id="businessName"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Dawn Electronics"
                  maxLength={120}
                  aria-invalid={Boolean(errors.businessName)}
                  aria-describedby={errors.businessName ? "businessName-error" : undefined}
                  className={inputClass}
                />
                {errors.businessName && (
                  <p id="businessName-error" className={errorClass}>
                    {errors.businessName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="businessDescription" className="mb-1.5 block text-sm font-bold text-foreground">
                  What do you sell? <span className="text-danger">*</span>
                </label>
                <textarea
                  id="businessDescription"
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  placeholder="Describe the items you plan to list — categories, condition, where you source them…"
                  rows={5}
                  maxLength={1000}
                  aria-invalid={Boolean(errors.businessDescription)}
                  aria-describedby={errors.businessDescription ? "businessDescription-error" : undefined}
                  className={`${inputClass} min-h-32 resize-y`}
                />
                <div className="mt-1 flex items-center justify-between gap-2">
                  {errors.businessDescription ? (
                    <p id="businessDescription-error" className={errorClass}>
                      {errors.businessDescription}
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="text-xs font-semibold text-muted-foreground">{businessDescription.length}/1000</span>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-bold text-foreground">
                  ID document (NID or equivalent) <span className="text-danger">*</span>
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload your ID document"
                  aria-invalid={Boolean(errors.document)}
                  onChange={(e) => readFile(e.target.files?.[0])}
                  className="block w-full cursor-pointer rounded-xl border border-dashed border-border bg-muted/40 px-3.5 py-3 text-sm font-semibold text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
                />
                {errors.document && <p className={errorClass}>{errors.document}</p>}

                {document && (
                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- user upload preview, local data URL */}
                    <img src={document.dataUrl} alt="ID document preview" className="size-14 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{document.name}</p>
                      <p className="text-xs font-semibold text-muted-foreground">Ready to submit · admin-only</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDocument(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                      aria-label="Remove the attached document"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
                <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
                  PNG, JPEG or WebP · max 4MB. Stored server-side and shown only to admins during review.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              {submitting ? "Submitting…" : "Submit application"}
              {!submitting && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </form>

          <aside className="h-fit rounded-2xl border border-border bg-card p-5">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-pink-light text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-sm font-extrabold text-foreground">What happens next</h3>
            <ol className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">
              <li>
                <span className="font-bold text-foreground">1. Admin review</span> — a human checks your business details
                and ID document.
              </li>
              <li>
                <span className="font-bold text-foreground">2. Decision</span> — approved or rejected, with a note, right
                here on this page.
              </li>
              <li>
                <span className="font-bold text-foreground">3. Start selling</span> — approval adds the seller role, and
                your listings enter moderation.
              </li>
            </ol>
            <p className="mt-4 rounded-xl bg-muted/60 px-3 py-2.5 text-xs font-semibold leading-5 text-muted-foreground">
              One pending application at a time. Admin accounts can&apos;t apply, and there&apos;s no public admin
              registration.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}

export default function ApplicationPage() {
  return (
    <RoleGuard allow={["user", "seller"]}>
      <ApplicationContent />
    </RoleGuard>
  );
}
