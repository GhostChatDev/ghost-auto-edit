// The contact form's rules, apart from the screen (tests/web.test.ts).
export type Letter = { name: string; email: string; message: string };
export function problems(l: Letter): Partial<Letter> {
  const p: Partial<Letter> = {};
  if (!l.name.trim()) p.name = "Write your name, so we know who to answer.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email.trim())) p.email = "Write your full email, like sam@example.com.";
  if (l.message.trim().length < 3) p.message = "Write a few words about what you need.";
  return p;
}
export const letter = (to: string, about: string, l: Letter) => `mailto:${to}?subject=${encodeURIComponent(`${about}: ${l.name.trim()}`)}&body=${encodeURIComponent(`${l.message.trim()}\n\n${l.name.trim()}\n${l.email.trim()}`)}`;
