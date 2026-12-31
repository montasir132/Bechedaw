import AuthLayout from "@/components/auth/AuthLayout";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata = {
  title: "Forgot Password | Bechedaw.com",
  description: "Request a password reset for your Bechedaw.com account.",
};

export default function ForgotPasswordPage() {
  return <AuthLayout brand={<AuthBrandPanel variant="sign-in" />} form={<ForgotPasswordForm />} />;
}
