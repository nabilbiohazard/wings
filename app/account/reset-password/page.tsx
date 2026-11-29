import { HeaderBackdrop } from "@/components/header-backdrop";
import { PasswordSettings } from "@/components/commerce/password-settings";

export default function ResetPasswordPage() {
  return (
    <main className="commerce-page min-h-screen pb-20">
      <HeaderBackdrop />
      <div className="site-container py-16">
        <div className="commerce-panel mx-auto max-w-md">
          <PasswordSettings reset />
        </div>
      </div>
    </main>
  );
}
