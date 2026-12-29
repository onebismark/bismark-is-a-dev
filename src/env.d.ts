interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly SUPABASE_SERVICE_ROLE_KEY?: string;
  readonly RESEND_API_KEY?: string;
  readonly GITHUB_TOKEN?: string;
  readonly MXPASS_FEEDBACK_TO?: string;
  readonly MXPASS_GOOGLE_CLIENT_ID?: string;
  readonly MXPASS_GOOGLE_CLIENT_SECRET?: string;
  readonly MXPASS_DROPBOX_APP_KEY?: string;
  readonly MXPASS_DROPBOX_APP_SECRET?: string;
  readonly MXPASS_MICROSOFT_CLIENT_ID?: string;
  readonly MXPASS_MICROSOFT_CLIENT_SECRET?: string;
  readonly MXPASS_GOOGLE_API_KEY?: string;
  readonly MXPASS_GOOGLE_APP_ID?: string;
  readonly CONTACT_TO_EMAIL?: string;
  readonly CONTACT_FROM_EMAIL?: string;
  readonly ISR_BYPASS_TOKEN?: string;
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly TURNSTILE_SECRET_KEY?: string;
  readonly CRON_SECRET?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
