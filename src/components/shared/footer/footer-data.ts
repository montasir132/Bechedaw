export interface FooterLink {
  label: string;
  href: string;
}

export interface SocialLink {
  label: string;
  href: string;
}

export const quickLinks: readonly FooterLink[] = [
  { label: "Home", href: "/" },
  { label: "Marketplace", href: "/marketplace" },
  { label: "Become a Seller", href: "/become-seller" },
  { label: "About Us", href: "/about" },
];

export const supportLinks: readonly FooterLink[] = [
  { label: "Contact Us", href: "/contact" },
  { label: "FAQs", href: "/faq" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
];

export const socialLinks: readonly SocialLink[] = [
  { label: "Facebook", href: "https://www.facebook.com" },
  { label: "Instagram", href: "https://www.instagram.com" },
  { label: "X (Twitter)", href: "https://x.com" },
  { label: "YouTube", href: "https://www.youtube.com" },
];
