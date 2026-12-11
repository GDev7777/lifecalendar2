export type Quote = {
  text: string;
  author: string;
};

export const QUOTES: Quote[] = [
  { text: "You could leave life right now. Let that determine what you do.", author: "Marcus Aurelius" },
  { text: "Waste no more time arguing what a good man should be. Be one.", author: "Marcus Aurelius" },
  { text: "The impediment to action advances action. What stands in the way becomes the way.", author: "Marcus Aurelius" },
  { text: "It is not death that a man should fear, but never beginning to live.", author: "Marcus Aurelius" },
  { text: "The best revenge is not to be like your enemy.", author: "Marcus Aurelius" },
  { text: "If it is not right, do not do it. If it is not true, do not say it.", author: "Marcus Aurelius" },
  { text: "The happiness of your life depends upon the quality of your thoughts.", author: "Marcus Aurelius" },
  { text: "Accept the things to which fate binds you, and love the people with whom fate brings you together.", author: "Marcus Aurelius" },
  { text: "A man’s worth is no greater than his ambitions.", author: "Marcus Aurelius" },
  { text: "Look well into yourself. There is a source of strength which will always spring up.", author: "Marcus Aurelius" },
  { text: "We suffer more often in imagination than in reality.", author: "Seneca" },
  { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca" },
  { text: "Begin at once to live, and count each separate day as a separate life.", author: "Seneca" },
  { text: "Luck is what happens when preparation meets opportunity.", author: "Seneca" },
  { text: "While we are postponing, life speeds by.", author: "Seneca" },
  { text: "He who is brave is free.", author: "Seneca" },
  { text: "As long as you live, keep learning how to live.", author: "Seneca" },
  { text: "The whole future lies in uncertainty: live immediately.", author: "Seneca" },
  { text: "If a man knows not to which port he sails, no wind is favorable.", author: "Seneca" },
  { text: "True happiness is to enjoy the present, without anxious dependence upon the future.", author: "Seneca" },
  { text: "It's not what happens to you, but how you react to it that matters.", author: "Epictetus" },
  { text: "No man is free who is not master of himself.", author: "Epictetus" },
  { text: "Don't explain your philosophy. Embody it.", author: "Epictetus" },
  { text: "First say to yourself what you would be; and then do what you have to do.", author: "Epictetus" },
  { text: "Wealth consists not in having great possessions, but in having few wants.", author: "Epictetus" },
  { text: "If you want to improve, be content to be thought foolish and stupid.", author: "Epictetus" },
  { text: "He is a wise man who does not grieve for the things which he has not.", author: "Epictetus" },
  { text: "Make the best use of what is in your power, and take the rest as it happens.", author: "Epictetus" },
  { text: "The key is to keep company only with people who uplift you.", author: "Epictetus" },
  { text: "No great thing is created suddenly.", author: "Epictetus" },
  { text: "How long are you going to wait before you demand the best for yourself?", author: "Epictetus" },
  { text: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
  { text: "When you arise in the morning, think of what a privilege it is to be alive.", author: "Marcus Aurelius" },
  { text: "Dwell on the beauty of life. Watch the stars, and see yourself running with them.", author: "Marcus Aurelius" },
  { text: "The soul becomes dyed with the color of its thoughts.", author: "Marcus Aurelius" },
  { text: "Very little is needed to make a happy life.", author: "Marcus Aurelius" },
  { text: "Do every act of your life as though it were the very last act of your life.", author: "Marcus Aurelius" },
  { text: "What we do now echoes in eternity.", author: "Marcus Aurelius" },
  { text: "Be tolerant with others and strict with yourself.", author: "Marcus Aurelius" },
  { text: "The universe is change; our life is what our thoughts make it.", author: "Marcus Aurelius" },
  { text: "Hang on to your youthful enthusiasms — you will be able to use them better when you are older.", author: "Seneca" },
  { text: "Life is long if you know how to use it.", author: "Seneca" },
  { text: "Throw me to the wolves and I will return leading the pack.", author: "Seneca" },
  { text: "Sometimes even to live is an act of courage.", author: "Seneca" },
  { text: "He who angers you conquers you.", author: "Epictetus" },
  { text: "Don't seek for everything to happen as you wish it would, but rather wish that everything happens as it actually will.", author: "Epictetus" },
  { text: "Progress is not achieved by luck or accident, but by working on yourself daily.", author: "Epictetus" },
  { text: "Man is not worried by real problems so much as by his imagined anxieties about real problems.", author: "Epictetus" },
  { text: "Attach yourself to what is spiritually superior, regardless of what other people think or do.", author: "Epictetus" },
  { text: "Other people's views and troubles can be contagious. Don't sabotage yourself by unwittingly adopting negative attitudes.", author: "Epictetus" },
  { text: "Today I escaped anxiety. Or no, I discarded it, because it was within me.", author: "Marcus Aurelius" },
  { text: "The first rule is to keep an untroubled spirit. The second is to look things in the face and know them for what they are.", author: "Marcus Aurelius" },
  { text: "Receive without pride, let go without attachment.", author: "Marcus Aurelius" },
  { text: "If you are pained by any external thing, it is not this thing that disturbs you, but your own judgment about it.", author: "Marcus Aurelius" },
  { text: "Think of yourself as dead. You have lived your life. Now take what's left and live it properly.", author: "Marcus Aurelius" },
  { text: "It is a rough road that leads to the heights of greatness.", author: "Seneca" },
  { text: "Associate with people who are likely to improve you.", author: "Seneca" },
  { text: "There is no easy way from the earth to the stars.", author: "Seneca" },
  { text: "To be everywhere is to be nowhere.", author: "Seneca" },
  { text: "We are more often frightened than hurt; and we suffer more from imagination than from reality.", author: "Seneca" },
];

export function quoteOfTheDay(dayIndex: number): Quote {
  const i = ((dayIndex % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[i];
}

/** Settings shape, kept structural so this file needs no import from ./config. */
type QuotePick = { source: "builtin" | "mine" | "mix"; show: "daily" | "shuffle" | "pin"; pin: number; list: Quote[] };

/** A small integer hash, so "shuffle" is stable for a whole day but jumps around between days. */
function scramble(n: number): number {
  let x = (n + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** The quote for a day, from the built-in set, the user's own, or both. Falls back to built-in when the user has none. */
export function pickQuote(settings: QuotePick, dayIndex: number): Quote {
  const mine = settings.list;
  const pool = settings.source === "mine" && mine.length ? mine : settings.source === "mix" && mine.length ? [...mine, ...QUOTES] : settings.source === "builtin" ? QUOTES : QUOTES;
  if (settings.show === "pin" && mine[settings.pin]) return mine[settings.pin];
  const n = pool.length;
  const i = settings.show === "shuffle" ? scramble(dayIndex) % n : ((dayIndex % n) + n) % n;
  return pool[i];
}

export type QuoteRun = { text: string; strong: boolean };

/** Splits a quote on *starred* runs. A star without a partner stays as typed. */
export function emphasisRuns(text: string): QuoteRun[] {
  const runs: QuoteRun[] = [];
  const re = /\*([^*]+)\*/g;
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index), strong: false });
    runs.push({ text: m[1], strong: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at), strong: false });
  return runs;
}

/** The quote without its emphasis stars and on one line, for places that draw plain text. */
export function plainQuote(text: string): string {
  return quoteLines(text).map((line) => emphasisRuns(line).map((r) => r.text).join("")).join(" ");
}

/** The lines the user typed. Stars pair up within a line, never across a line break. */
export function quoteLines(text: string): string[] {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  return lines.length ? lines : [""];
}

/** Words of a quote, each a list of runs, so "*hard thing*." keeps its full stop attached. */
export function emphasisWords(text: string): QuoteRun[][] {
  const words: QuoteRun[][] = [];
  let word: QuoteRun[] = [];
  for (const run of emphasisRuns(text)) {
    for (const part of run.text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (word.length) words.push(word);
        word = [];
      } else word.push({ text: part, strong: run.strong });
    }
  }
  if (word.length) words.push(word);
  return words;
}
