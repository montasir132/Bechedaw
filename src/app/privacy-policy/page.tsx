import { LegalLayout, LegalSection, ReviewNote } from "@/components/legal/legal-layout";
import { siteConfig } from "@/lib/siteConfig";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Bechedaw.com",
  description: "How Bechedaw.com handles your information.",
};

const sections: LegalSection[] = [
  { id: "introduction", title: "Introduction", content: (<>
    <p>Bechedaw.com is a community marketplace where people browse pre-owned listings, buy items with secure checkout and apply to sell. This policy explains what information the platform handles and why.</p>
    <ReviewNote>This draft is based on the features implemented in the project. The business owner or legal counsel must confirm every statement before it is published.</ReviewNote>
  </>) },
  { id: "information-we-collect", title: "Information We Collect", content: (<>
    <p>The platform handles four broad kinds of information:</p>
    <ul><li>Account information you give us when you register or sign in.</li><li>Listing and seller-application information created when you sell.</li><li>Order and payment information created when you buy or sell.</li><li>Technical and session information needed to keep you signed in and the site working.</li></ul>
  </>) },
  { id: "account-information", title: "Account Information", content: (<>
    <p>This can include your name, email address, and the role of your account. Roles are <strong>user</strong> (buyer), <strong>seller</strong> and <strong>admin</strong>. If you register with email and password, your credentials are used to verify your identity when you sign in.</p>
    <ReviewNote>Confirm exactly which profile fields are collected (e.g. phone number, address, profile photo).</ReviewNote>
  </>) },
  { id: "seller-application-documents", title: "Seller Applications and ID Documents", content: (<>
    <p>To become a seller you submit a business name, a business description and an identity document (such as your NID). This information is collected to verify who is selling on the platform.</p>
    <ul><li>Your ID document is visible <strong>only to admins</strong> who review applications — it is never shown publicly on listings or your profile.</li><li>Admin accounts cannot be registered publicly; admins are created by the platform team.</li></ul>
    <ReviewNote>Confirm how long ID documents are retained and how a rejected applicant can request deletion.</ReviewNote>
  </>) },
  { id: "listing-order-information", title: "Listings, Orders and Reviews", content: (<>
    <p>When you list an item, the platform records the listing details, images, status (including moderation decisions) and view counts. When you buy, the order records the item, amount, status and the shipping address you provide at checkout. Sellers see the orders for their own items so they can deliver them. Reviews are tied to real orders.</p>
    <ReviewNote>Confirm exactly which buyer details (name, shipping address, contact) are shared with the seller for fulfilment.</ReviewNote>
  </>) },
  { id: "how-we-use-information", title: "How We Use Information", content: (<>
    <ul><li>To create and secure your account and sign you in.</li><li>To display listings and moderate them before they go live.</li><li>To process, display and manage orders and payments.</li><li>To review seller applications and verify sellers.</li><li>To respond to messages sent to support.</li><li>To maintain and protect the platform.</li></ul>
    <ReviewNote>If information will ever be used for marketing, analytics or personalisation, that must be added here.</ReviewNote>
  </>) },
  { id: "authentication-google", title: "Authentication and Google Sign-In", content: (<>
    <p>You may be able to sign in with your Google account. When you do, Google tells us that you authorised the sign-in and shares the basic profile details you approve, which we use to create or find your Bechedaw account. We do not receive your Google password.</p>
    <ReviewNote>Confirm the Google scopes requested (typically name, email and profile picture).</ReviewNote>
  </>) },
  { id: "cookies-sessions", title: "Cookies and Session Information", content: (<>
    <p>Bechedaw uses cookies or similar browser storage to keep you signed in and to make core features work, such as remembering your session.</p>
    <ReviewNote>Confirm whether the cart, preferences, analytics or any advertising technologies use cookies or local storage. None are claimed here.</ReviewNote>
  </>) },
  { id: "payments", title: "Payments (Stripe)", content: (<>
    <p>Payments for purchases are processed by <strong>Stripe</strong> through its hosted checkout page. Card details are entered on Stripe&apos;s page and are not sent to or stored by Bechedaw. We receive the payment status, amount and order reference needed to run the order.</p>
    <ReviewNote>Confirm the exact Stripe data retained (e.g. session id, payment status) and whether refunds are issued through Stripe.</ReviewNote>
  </>) },
  { id: "data-security", title: "Data Security", content: (<>
    <p>We take reasonable steps to protect information handled by the platform. No online service can guarantee absolute security, so we cannot promise that information will never be accessed without authorisation.</p>
    <ReviewNote>Describe specific safeguards (such as encryption or password hashing) only after the development team confirms them.</ReviewNote>
  </>) },
  { id: "third-party-services", title: "Third-Party Services", content: (<>
    <p>The platform relies on outside services to operate, such as Google for sign-in and Stripe for payments. These services handle information under their own policies.</p>
    <ReviewNote>List every provider actually used: hosting, database, image storage, payment processing, email, analytics.</ReviewNote>
  </>) },
  { id: "data-retention", title: "Data Retention", content: (<>
    <p>We keep account, listing and order records for as long as they are needed to run the service and keep accurate order history.</p>
    <ReviewNote>No retention periods or deletion schedules have been defined. The owner must decide them — especially for seller ID documents.</ReviewNote>
  </>) },
  { id: "user-rights", title: "User Rights", content: (<>
    <p>You can review and update the profile details available in your account. To ask about accessing, correcting or deleting your information — including questions about an ID document submitted with a seller application — contact us using the details below.</p>
    <ReviewNote>The rights users have depend on the laws that apply to the business. Legal counsel should confirm and expand this section.</ReviewNote>
  </>) },
  { id: "contact-information", title: "Contact Information", content: (<>
    <p>For privacy questions, please use our <Link href="/contact">contact page</Link>.{siteConfig.contact.email && <> You can also write to {siteConfig.contact.email}.</>}</p>
  </>) },
  { id: "policy-updates", title: "Policy Updates", content: (<p>We may update this policy as the platform changes. The “Last updated” date at the top of this page shows when it was most recently revised.</p>) },
];

export default function PrivacyPolicyPage() {
  return <LegalLayout eyebrow="Legal" title="Privacy Policy" intro="What information Bechedaw handles, and how." lastUpdated={siteConfig.legalLastUpdated} sections={sections} />;
}
