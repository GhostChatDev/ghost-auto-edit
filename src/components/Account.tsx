import { lazy, Suspense } from "react";
import { hasAccounts } from "../online/config.ts";
import { closeAccount, useAccount } from "../online/account.ts";

// Put it once in an app. It shows nothing until someone opens their account, or comes back from a link in an email.
const AccountSheet = lazy(() => import("./AccountSheet.tsx"));
export function Account() {
  const a = useAccount();
  if (!hasAccounts) return null;
  return (
    <>
      {a.who && a.saving === "trouble" ? <p className="banner" role="alert">Your last changes are on this device, but not in your account yet. We keep trying.</p> : null}
      {a.open ? <Suspense fallback={null}><AccountSheet key={a.open} onClose={closeAccount} /></Suspense> : null}
    </>
  );
}
