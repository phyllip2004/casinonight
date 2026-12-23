import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const reserved = /^(admin|administrator|house|dealer|casino_?night|moderator|support|system|official)$/i;

/** The winner's name is posted publicly without review, so names are checked when they are chosen. */
export function nameProblem(name: unknown): string | null {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Usernames are 3 to 16 letters, numbers or underscores.';
  if (reserved.test(name) || matcher.hasMatch(name) || matcher.hasMatch(name.replace(/[_\d]/g, ''))) return 'Please choose a different username.';
  return null;
}
