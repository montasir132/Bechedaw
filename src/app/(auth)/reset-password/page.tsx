import AuthLayout from "@/components/auth/AuthLayout";
import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata = {
  title: "Reset Password | Bechedaw.com",
  description: "Set a new password for your Bechedaw.com account using a one-time reset code.",
};

interface ResetPasswordPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const sp = await searchParams;
  const raw = sp.code ?? sp.token;
  const initialToken = typeof raw === "string" ? raw.slice(0, 200) : "";
  return <AuthLayout brand={<AuthBrandPanel variant="sign-in" />} form={<ResetPasswordForm initialToken={initialToken} />} />;
}
