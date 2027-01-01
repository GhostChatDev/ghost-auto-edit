declare const __SITE__: string; // SITE_URL, filled in by vite.config.ts

// Inside a phone app (npm run phone) the page lives on the phone, so its own address means nothing to other people.
export const isPhone = typeof window !== "undefined" && Boolean((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
// The address for links in emails and invites: your website's when this is a phone app.
export const homeAddress = () => (isPhone && __SITE__ ? __SITE__ : location.origin + (import.meta.env?.BASE_URL ?? "/"));
// Where Google or Apple sign-in sends the person back. On a phone app, a custom scheme returns straight to the app.
export const authRedirect = (phone = isPhone, scheme = "") => {
  const clean = scheme.trim().toLowerCase().replace(/:\/.*$/, "").replace(/:$/, "");
  if (phone && /^[a-z][a-z0-9+.-]*$/.test(clean)) return `${clean}://auth-callback`;
  return homeAddress();
};
