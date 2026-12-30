import AuthLayout from "@/components/auth/AuthLayout";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import SignUpForm from "@/components/auth/SignUpForm";

export const metadata = {
  title: "Sign Up | Bechedaw.com",
  description:
    "Create your Bechedaw.com account to buy and sell pre-owned goods with your community.",
};

export default function SignUpPage() {
  return (
    <AuthLayout brand={<AuthBrandPanel />} form={<SignUpForm />} />
  );
}
