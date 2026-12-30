import type { Metadata } from "next";
import Link from "next/link";
import { LegalLayout, ReviewNote, type LegalSection } from "@/components/legal/legal-layout";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Terms & Conditions | Bechedaw.com",
  description: "The terms for using Bechedaw.com.",
};

const sections: LegalSection[] = [
  { id: "introduction", title: "Introduction", content: (<>
    <p>These terms govern your use of Bechedaw.com, a community marketplace where people browse and buy pre-owned listings and sellers list items for sale. By using the platform you agree to them.</p>
    <ReviewNote>This draft reflects the functionality built for the project. The owner or legal counsel must review it before it is relied on.</ReviewNote>
  </>) },
  { id: "eligibility", title: "User Eligibility", content: (<>
    <p>You must be able to form a binding agreement to use Bechedaw and must provide accurate information when you register.</p>
    <ReviewNote>Set a minimum age if required.</ReviewNote>
  </>) },
  { id: "account-roles", title: "Accounts and Roles", content: (<>
    <p>You can register with email or, where offered, sign in with Google. Accounts have one of three roles:</p>
    <ul>
      <li><strong>User (buyer)</strong> — can browse and purchase listings.</li>
      <li><strong>Seller</strong> — can list and sell items after an application is approved.</li>
      <li><strong>Admin</strong> — reviews listings and seller applications and manages the platform.</li>
    </ul>
    <p>Admin accounts <strong>cannot be registered publicly</strong>; they are created by the platform team. You are responsible for keeping your sign-in details secure and for activity under your account.</p>
  </>) },
  { id: "buyer-responsibilities", title: "Buyer Responsibilities", content: (<ul><li>Provide accurate details, including a valid shipping address, when ordering.</li><li>Check the listing and its price before you confirm a purchase.</li><li>Use the platform lawfully and respectfully toward sellers and other users.</li></ul>) },
  { id: "buying-process", title: "Buying Process", content: (<p>Buyers browse available listings — optionally filtered by category, condition, location and price — open a listing and check out through Stripe&apos;s hosted payment page. An order is created once payment succeeds and its status can be followed in your account. Availability and delivery are decided by the seller.</p>) },
  { id: "order-cancellation", title: "Order Cancellation", content: (<>
    <p>Whether and when an order can be cancelled depends on its status. If you leave the payment page before completing checkout, no payment is taken and you can start again later.</p>
    <ReviewNote>Define the real cancellation rules and any refund treatment. None are promised here.</ReviewNote>
  </>) },
  { id: "seller-responsibilities", title: "Seller Responsibilities", content: (<ul><li>Complete a seller application with accurate business information and an identity document for verification.</li><li>Keep listing information accurate, honest and up to date, including photos of the actual item.</li><li>Handle the orders you receive and update their status through to delivery.</li><li>Comply with the laws that apply to the goods you sell.</li></ul>) },
  { id: "listing-rules", title: "Listing Rules", content: (<>
    <p>Listings must be described honestly, with correct prices and without misleading or unlawful content. Every listing is moderated: Bechedaw may reject or remove listings that break these rules, and sellers must not circumvent moderation.</p>
    <ReviewNote>Add any further listing requirements (prohibited goods, image rules, categories) the business wants to enforce.</ReviewNote>
  </>) },
  { id: "payment-transactions", title: "Payment and Transactions", content: (<>
    <p>Payments are processed by <strong>Stripe</strong> through its hosted checkout page; card details are not collected by Bechedaw. The payment options and amounts are shown at checkout, and you agree to pay the amounts shown for your order.</p>
    <ReviewNote>Name the payment provider, state any fees, and define failed-payment and refund handling.</ReviewNote>
  </>) },
  { id: "reviews", title: "Reviews", content: (<>
    <p>Reviews may only be written against real orders. Reviews must be honest and must not contain unlawful, abusive or promotional content. Bechedaw may remove reviews that break these rules.</p>
  </>) },
  { id: "prohibited-activities", title: "Prohibited Activities", content: (<ul><li>Providing false information, including fake seller applications or identity documents.</li><li>Attempting to access accounts or data that are not yours.</li><li>Interfering with or disrupting the platform, or trying to bypass moderation.</li><li>Posting unlawful, misleading or abusive content, or selling prohibited goods.</li></ul>) },
  { id: "account-suspension", title: "Account Suspension", content: (<>
    <p>Bechedaw may suspend or restrict an account — including suspending a seller — that breaks these terms or puts the platform or other users at risk.</p>
    <ReviewNote>Define the process, notice and appeal steps, if any.</ReviewNote>
  </>) },
  { id: "limitation-of-liability", title: "Limitation of Liability", content: (<>
    <p>The platform is provided on an “as available” basis. Sellers are responsible for the items they list and the delivery they provide; Bechedaw is a marketplace connecting buyers and sellers.</p>
    <ReviewNote>The extent to which liability can be limited depends on applicable law. Legal counsel must write this section.</ReviewNote>
  </>) },
  { id: "changes-to-terms", title: "Changes to Terms", content: (<p>We may update these terms as the platform changes. The “Last updated” date shows the latest revision, and continued use after a change means you accept the updated terms.</p>) },
  { id: "contact-information", title: "Contact Information", content: (<p>Questions about these terms? Please use our <Link href="/contact">contact page</Link>.{siteConfig.contact.email && <> You can also write to {siteConfig.contact.email}.</>}</p>) },
];

export default function TermsPage() {
  return <LegalLayout eyebrow="Legal" title="Terms & Conditions" intro="The ground rules for using Bechedaw as a buyer or seller." lastUpdated={siteConfig.legalLastUpdated} sections={sections} />;
}
