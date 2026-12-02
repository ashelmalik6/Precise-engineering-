import type { Lang, SystemSettings, SystemUser } from '../types';

const LEADING_TITLE_REGEX =
  /^(?:م\.|م\/|مهندسة|مهندس|أستاذة|أستاذ|دكتورة|دكتور|د\.|أ\.|eng\.?|arch\.?|dr\.?|mr\.?|mrs\.?|ms\.?|prof\.?)\s+/i;

const COMPOUND_FIRST_TOKENS = new Set(['عبد', 'أبو', 'ابو', 'أم', 'ام']);

/**
 * Extracts a friendly first/short name from a user account's displayName or username.
 * Examples:
 * - "ماك" -> "ماك"
 * - "Mak service" -> "Mak"
 * - "علي حسن" -> "علي"
 * - "م. لؤي حسين درار (المدير العام)" -> "لؤي"
 */
export function extractUserFirstName(
  user?: Pick<SystemUser, 'displayName' | 'username'> | null
): string {
  if (!user) return '';

  let cleaned = (user.displayName || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip up to two consecutive honorific prefixes (e.g., "م. أ. علي")
  for (let i = 0; i < 2; i += 1) {
    const next = cleaned.replace(LEADING_TITLE_REGEX, '').trim();
    if (next === cleaned) break;
    cleaned = next;
  }

  if (!cleaned) {
    const rawUsername = (user.username || '').trim();
    if (!rawUsername) return '';
    return rawUsername.split(/[._@-]/)[0] || rawUsername;
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';

  if (COMPOUND_FIRST_TOKENS.has(tokens[0]) && tokens.length > 1) {
    return `${tokens[0]} ${tokens[1]}`;
  }

  return tokens[0];
}

/**
 * Builds the localized welcome greeting for the currently active/unlocked user account.
 * Respects custom Admin greeting overrides in SystemSettings when configured, while
 * dynamically personalizing greetings for every other account ("مرحباً ماك", "مرحباً علي", etc.).
 */
export function buildAccountGreeting(
  user: Pick<SystemUser, 'id' | 'displayName' | 'username'> | null | undefined,
  settings: Pick<SystemSettings, 'greetingAr' | 'greetingEn'>,
  lang: Lang
): string {
  const firstName = extractUserFirstName(user);
  const customAr = settings.greetingAr?.trim() || '';
  const customEn = settings.greetingEn?.trim() || '';

  const isDefaultAdmin = user?.id === 'usr_admin';
  const isDefaultArGreeting =
    !customAr || customAr === 'مرحباً لؤي' || customAr === 'مرحبا لؤي';
  const isDefaultEnGreeting = !customEn || customEn === 'Welcome Loai';

  if (lang === 'ar') {
    if (isDefaultAdmin && !isDefaultArGreeting) {
      return customAr;
    }
    if (firstName) {
      return `مرحباً ${firstName}`;
    }
    return customAr || 'مرحباً';
  }

  if (isDefaultAdmin && !isDefaultEnGreeting) {
    return customEn;
  }
  if (isDefaultAdmin && isDefaultEnGreeting) {
    return 'Welcome Loai';
  }
  if (firstName) {
    return `Welcome ${firstName}`;
  }
  return customEn || 'Welcome';
}
