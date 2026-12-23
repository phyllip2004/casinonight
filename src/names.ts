import { RegExpMatcher, TextCensor, asteriskCensorStrategy, englishDataset, englishRecommendedTransformers } from 'obscenity';

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());
const reserved = /^(admin|administrator|house|dealer|casino_?night|moderator|support|system|official)$/i;

/** The winner's name is posted publicly without review, so names are checked when they are chosen. */
export function nameProblem(name: unknown): string | null {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Usernames are 3 to 16 letters, numbers or underscores.';
  if (reserved.test(name) || matcher.hasMatch(name) || matcher.hasMatch(name.replace(/[_\d]/g, ''))) return 'Please choose a different username.';
  return null;
}

/** Tidies a chat message: one line, no hidden characters, bad words starred out. Links are refused, to keep out scams. */
export function cleanChat(raw: string): { text: string } | { error: string } {
  const text = raw.normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]/gu, c => (c === '\u200d' ? c : ' ')).replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim();
  if ([...text].length > 200) return { error: 'Messages can be up to 200 characters.' };
  if (/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|gg|me|ly|app|dev|xyz|info|link|site|ru|tv|uk)\b/i.test(text)) return { error: 'Links are not allowed in the chat.' };
  return { text: censor.applyTo(text, matcher.getAllMatches(text)) };
}
