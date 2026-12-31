"use client";

/**
 * Shared profile settings UI for every role: loads GET /getProfile and saves
 * via PATCH /updateProfile. Email, role and sellerStatus are read-only (the
 * server rejects them with 403 anyway). Sellers additionally maintain their
 * public business profile (name + description shown on their listings).
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { fetchProfile, updateProfile, type Profile } from "@/lib/marketplace-api";
import NavAvatar from "@/components/shared/navbar/NavAvatar";
import type { UserRole } from "@/components/shared/navbar/nav-links";
import { ROLE_LABELS } from "./dashboard-nav";
import { useDashboardUser } from "./dashboard-user";
import StatusBadge from "./StatusBadge";
import LoadingState from "./LoadingState";
import ErrorState from "./ErrorState";
import ChangePassword from "./ChangePassword";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground";

const ROLE_BADGE_CLASS: Record<UserRole, string> = {
  user: "border-primary/40 bg-primary/10 text-primary",
  seller: "border-secondary/40 bg-secondary/10 text-secondary",
  admin: "border-danger/40 bg-danger/10 text-danger",
};

export default function ProfileSettings() {
  const sessionUser = useDashboardUser();
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<{ key: string; status: "error" | "ready"; message?: string }>({
    key: "",
    status: "ready",
  });
  const [retry, setRetry] = useState(0);

  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const requestKey = `${sessionUser.id}|${retry}`;
  // Derived loading: the tracked status belongs to an older request until this
  // one resolves (never setState synchronously inside the effect).
  const status: "loading" | "error" | "ready" = state.key === requestKey ? state.status : "loading";

  useEffect(() => {
    const ac = new AbortController();
    fetchProfile(ac.signal)
      .then((p) => {
        if (ac.signal.aborted) return;
        setProfile(p);
        setName(p.name ?? "");
        setImage(p.image ?? "");
        setPhone(p.phone ?? "");
        setAddress(p.address ?? "");
        setBusinessName(p.businessName ?? "");
        setBusinessDescription(p.businessDescription ?? "");
        setState({ key: requestKey, status: "ready" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        setState({
          key: requestKey,
          status: "error",
          message: e instanceof ApiError ? e.message : "Couldn't load your profile.",
        });
      });
    return () => ac.abort();
  }, [requestKey]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.danger("Name can't be empty.");
      return;
    }
    const isSeller = sessionUser.role === "seller";
    setSaving(true);
    try {
      await updateProfile({
        name: trimmedName,
        image: image.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(isSeller
          ? { businessName: businessName.trim(), businessDescription: businessDescription.trim() }
          : {}),
      });
      toast.success("Profile updated", { description: "Your changes have been saved." });
      // Session data (e.g. display name in the navbar) is re-read server-side.
      router.refresh();
    } catch (err) {
      toast.danger("Couldn't update profile", {
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (status === "loading") return <LoadingState label="Loading your profile…" />;
  if (status === "error") {
    return (
      <ErrorState
        title="Couldn't load your profile"
        message={state.message}
        onRetry={() => setRetry((n) => n + 1)}
      />
    );
  }

  const previewUser = {
    ...sessionUser,
    name: name.trim() || sessionUser.name,
    image: image.trim() || null,
  };

  return (
    <div className="space-y-6">
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      {/* Avatar / identity card */}
      <aside className="h-fit rounded-2xl border border-border bg-card p-6 text-center">
        <div className="flex justify-center">
          <NavAvatar user={previewUser} className="size-20" />
        </div>
        <p className="mt-4 truncate text-base font-extrabold text-foreground">
          {profile?.name || sessionUser.name}
        </p>
        <p className="truncate text-sm text-muted-foreground">{profile?.email || sessionUser.email}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <StatusBadge status={ROLE_LABELS[sessionUser.role]} className={ROLE_BADGE_CLASS[sessionUser.role]} />
          {profile?.sellerStatus ? (
            <StatusBadge status={profile.sellerStatus} className="capitalize" />
          ) : null}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          {ROLE_LABELS[sessionUser.role]} account · Member since{" "}
          {profile?.createdAt
            ? new Date(profile.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
            : "—"}
        </p>
      </aside>

      {/* Editable fields */}
      <form onSubmit={save} className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-base font-extrabold text-foreground">Profile details</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Update the fields below. Email and role are managed by the platform.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">Full name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
              className={`${inputClass} h-11`}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">Email</span>
            <input value={profile?.email ?? sessionUser.email} disabled className={`${inputClass} h-11`} />
          </label>
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-sm font-bold">
              Profile image URL <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              type="url"
              placeholder="https://example.com/avatar.jpg"
              className={`${inputClass} h-11`}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">
              Phone <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              autoComplete="tel"
              placeholder="+1 555 000 1234"
              className={`${inputClass} h-11`}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">
              Address <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              autoComplete="street-address"
              placeholder="House, road, area, city"
              className={`${inputClass} h-11`}
            />
          </label>
        </div>

        {/* Seller-only business profile */}
        {sessionUser.role === "seller" ? (
          <div className="mt-6 border-t border-border pt-5">
            <h3 className="text-base font-extrabold text-foreground">Business profile</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Shown publicly on your listings and storefront.
            </p>
            <div className="mt-4 grid gap-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-bold">Business name</span>
                <input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Rahim Electronics"
                  className={`${inputClass} h-11`}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-bold">Business description</span>
                <textarea
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder="What do you sell, and where?"
                  className={`${inputClass} resize-y py-2.5`}
                />
              </label>
            </div>
          </div>
        ) : null}

        <div className="mt-6">
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving || undefined}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Saving…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" /> Save changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
    <ChangePassword />
    </div>
  );
}
