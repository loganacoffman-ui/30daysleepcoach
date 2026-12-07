import type { User } from '@supabase/supabase-js';

// Apple guideline 5.1.2(i): people must give explicit permission before their
// personal data is shared with a third-party AI service. Bump the version when
// the providers or the data shared change, so everyone is asked again.
export const AI_CONSENT_VERSION = 1;
export const AI_CONSENT_METADATA_KEY = 'ai_data_sharing_consent';

export type AiConsentRecord = { version: number; accepted_at: string };

export function hasAiConsent(user: Pick<User, 'user_metadata'> | null | undefined): boolean {
  const record = user?.user_metadata?.[AI_CONSENT_METADATA_KEY] as Partial<AiConsentRecord> | undefined;
  return typeof record?.version === 'number'
    && record.version >= AI_CONSENT_VERSION
    && typeof record.accepted_at === 'string';
}

export function aiConsentRecord(now: Date = new Date()): AiConsentRecord {
  return { version: AI_CONSENT_VERSION, accepted_at: now.toISOString() };
}
