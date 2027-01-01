import { answer, type Env } from "./push.ts";

const names: (keyof Env)[] = [
  "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "PUSH_WEBHOOK_SECRET",
  "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT",
  "FCM_PROJECT_ID", "FCM_SERVICE_ACCOUNT_JSON",
  "APNS_KEY_ID", "APNS_TEAM_ID", "APNS_PRIVATE_KEY", "APNS_HOST", "APNS_TOPIC",
];
const env: Env = {};
for (const name of names) env[name] = Deno.env.get(name);

Deno.serve((req) => answer(req, env));
