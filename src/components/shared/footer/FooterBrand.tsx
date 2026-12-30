import NavbarLogo from "@/components/shared/navbar/NavbarLogo";
import FooterSocials from "./FooterSocials";

export default function FooterBrand() {
  return (
    <div className="max-w-sm">
      <NavbarLogo />
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        A community marketplace giving pre-owned goods a second life — buy
        safely, sell simply.
      </p>
      <div className="mt-5">
        <FooterSocials />
      </div>
    </div>
  );
}
