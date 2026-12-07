import { describe, expect, it } from 'vitest';
import { AI_CONSENT_METADATA_KEY, AI_CONSENT_VERSION, aiConsentRecord, hasAiConsent } from '../mobile/consent/aiConsent';

const user = (metadata: Record<string, unknown>) => ({ user_metadata: metadata });

describe('AI data-sharing consent', () => {
  it('is missing for a new user or no user', () => {
    expect(hasAiConsent(user({}))).toBe(false);
    expect(hasAiConsent(null)).toBe(false);
  });

  it('is granted by a current-version record', () => {
    const record = aiConsentRecord(new Date('2026-12-07T05:00:00Z'));
    expect(record).toEqual({ version: AI_CONSENT_VERSION, accepted_at: '2026-12-07T05:00:00.000Z' });
    expect(hasAiConsent(user({ [AI_CONSENT_METADATA_KEY]: record }))).toBe(true);
  });

  it('asks again when the consent version is older or the record is malformed', () => {
    expect(hasAiConsent(user({ [AI_CONSENT_METADATA_KEY]: { version: AI_CONSENT_VERSION - 1, accepted_at: '2026-01-01T00:00:00Z' } }))).toBe(false);
    expect(hasAiConsent(user({ [AI_CONSENT_METADATA_KEY]: { version: AI_CONSENT_VERSION } }))).toBe(false);
    expect(hasAiConsent(user({ [AI_CONSENT_METADATA_KEY]: true }))).toBe(false);
  });
});
