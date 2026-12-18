// Ready-made brains. The code is the same in every language; only the
// comments are translated, so the player reads them in their own language.

export const PRESET_IDS = ['normal', 'workaholic', 'social', 'sunday', 'chaos'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export type BrainLocale = 'en' | 'el';

interface Comments {
  intro: string[];
  needs: string[];
  clock: string;
  effort: string;
  memory: string;
  body: string;
  people: string;
  home: string;
  temp: string;
  goal: string;
  ai: string;
  yours: string;
  presets: Record<Exclude<PresetId, 'normal'>, string>;
}

const COMMENTS: Record<BrainLocale, Comments> = {
  en: {
    intro: ['Every part of the score goes in its own box,', 'so you can see where it came from.'],
    needs: ['1. NEEDS: the emptier one is,', '   the louder it shouts'],
    clock: '2. CLOCK: sleep, meals, office hours',
    effort: '3. EFFORT: laziness has an opinion',
    memory: '4. MEMORY: what turned out well before',
    body: '5. BODY: what the body asks for today',
    people: '6. PEOPLE: doing things together',
    home: '   The flat: someone has to tidy up',
    temp: '7. TEMPERATURE: too cold or too hot?',
    goal: '8. FUTURE: the life goal and the job',
    ai: '9. THINKOULA: ask the AI, pay for more, or buy a phone for it',
    yours: 'YOUR PART',
    presets: {
      workaholic: 'Never clocks out',
      social: 'People first',
      sunday: 'Work? What work?',
      chaos: 'Whatever happens, happens',
    },
  },
  el: {
    intro: ['Κάθε κομμάτι του σκορ μπαίνει στο δικό του κουτί,', 'για να φαίνεται από πού ήρθε.'],
    needs: ['1. ΑΝΑΓΚΕΣ: όσο πιο άδεια,', '   τόσο πιο δυνατά φωνάζει'],
    clock: '2. ΡΟΛΟΙ: ύπνος, γεύματα, ωράριο',
    effort: '3. ΚΟΠΟΣ: η τεμπελιά έχει γνώμη',
    memory: '4. ΜΝΗΜΗ: ό,τι βγήκε σε καλό',
    body: '5. ΣΩΜΑ: τι ζητάει σήμερα το σώμα',
    people: '6. ΑΝΘΡΩΠΟΙ: πράγματα μαζί με τον άλλον',
    home: '   Το σπίτι: κάποιος πρέπει να μαζέψει',
    temp: '7. ΘΕΡΜΟΚΡΑΣΙΑ: κρυώνει ή ζεσταίνεται;',
    goal: '8. ΜΕΛΛΟΝ: ο στόχος ζωής και η δουλειά',
    ai: '9. THINKOULA: ρώτα την, πλήρωσε για παραπάνω, ή πάρε κινητό',
    yours: 'ΤΟ ΔΙΚΟ ΣΟΥ ΚΟΜΜΑΤΙ',
    presets: {
      workaholic: 'Δεν σχολάει ποτέ',
      social: 'Πρώτα οι άνθρωποι',
      sunday: 'Ποια δουλειά;',
      chaos: 'Ό,τι βγει',
    },
  },
};

const EXTRA: Record<Exclude<PresetId, 'normal'>, string[]> = {
  workaholic: ['if (a.id === "work") why.mine += 110;'],
  social: ['if (a.gives.social > 0) why.mine += 45;'],
  sunday: ['if (a.duty) why.mine -= 200;', 'if (a.gives.fun > 0) why.mine += 20;'],
  chaos: ['why.mine += Math.random() * 120;'],
};

export function brainSource(preset: PresetId, locale: BrainLocale): string {
  const c = COMMENTS[locale];
  const yours =
    preset === 'normal'
      ? `  // ${c.yours}\n`
      : `  // ${c.yours}: ${c.presets[preset]}\n` + EXTRA[preset].map((l) => `  ${l}\n`).join('');
  return `function score(a, me, t) {
  // ${c.intro[0]}
  // ${c.intro[1]}
  const why = { need: 0, clock: 0, money: 0, effort: 0, habit: 0, bored: 0, body: 0, people: 0, home: 0, temp: 0, goal: 0, ai: 0, mine: 0 };

  // ${c.needs[0]}
  // ${c.needs[1]}
  for (const n in a.gives) {
    const lack = (100 - me.needs[n]) / 100;
    const panic = lack > 0.75 ? 3 : 1;
    let love = 1;
    if (n === "social")
      love = 0.5 + me.traits.sociable;
    if (n === "fun" || n === "purpose")
      love = 0.5 + me.traits.curious;
    why.need += a.gives[n] * lack * lack * panic * love;
  }

  // ${c.clock}
  if (a.night && (t.hour >= 23 || t.hour < 7))
    why.clock += 45;
  if (a.night && t.hour >= 7 && t.hour < 22)
    why.clock -= 40;
  if (a.meal && [8, 13, 14, 20].includes(t.hour))
    why.clock += 22;
  if (a.morning && t.hour >= 7 && t.hour < 10)
    why.clock += 25;
  if (a.duty) {
    const open = t.weekday && t.hour >= 9
      && t.hour < 17;
    why.clock += open ? 25 + 50 * me.traits.discipline
                      : -80;
    if (me.money < 40) why.money += 25;
    why.money += Math.min(60, me.debt / 2);
  }

  // ${c.effort}
  why.effort -= a.effort * 2 * me.traits.lazy;

  // ${c.memory}
  why.habit += me.habits[a.id];
  why.bored -= me.bored[a.id];

  // ${c.body}
  why.body += me.body.wants[a.id] || 0;

  // ${c.people}
  if (a.joint && me.relation) {
    const r = me.relation;
    why.people += 8 + 25 * (me.traits.sociable - 0.5) - r.tension / 4;
    if (r.kind === "partner") why.people += 6;
    if (a.afterFight)
      why.people += r.tension / 2 + 20 - 40 * me.traits.stubborn;
  }

  // ${c.home}
  if (a.cleans)
    why.home += (me.mess - 35) * (0.4 + me.traits.discipline / 2);

  // ${c.temp}
  if (me.temp.feel === "cold" && a.warms)
    why.temp += 8 + 8 * me.temp.off;
  if (me.temp.feel === "hot" && a.cools)
    why.temp += 8 + 8 * me.temp.off;

  // ${c.goal}
  if (me.goal)
    why.goal += (me.goal.wants[a.id] || 0) * (0.5 + me.traits.discipline);
  if (a.duty && me.career.warnings > 0)
    why.goal += 15 * me.career.warnings;
  if (a.id === "jobhunt")
    why.goal += 40 + me.debt / 20;

  // ${c.ai}
  if (a.asksAI && me.ai.advice === 0)
    why.ai += 4 + (100 - me.needs.calm) / 6 + (me.goal ? 4 : 0) + 10 * me.traits.curious;
  if (a.id === "aiPlus")
    why.ai += me.ai.limitHits > 1 && me.money > 400 ? 15 * me.traits.curious : -40;
  if (a.id === "buyPhone" && me.money > 800 && !me.ai.devices.some((d) => d !== "pc"))
    why.ai += 20 * me.traits.curious;
  // Big purchases only with money to spare.
  if ((a.id === "buyPhone" || a.id === "buyLaptop") && me.money < a.cost * 2.5)
    why.money -= 40;

${yours}
  return why;
}`;
}

/** Which preset a source is, in any language, or null for custom code. */
export function presetOf(src: string): PresetId | null {
  for (const p of PRESET_IDS) for (const l of ['en', 'el'] as const) if (brainSource(p, l) === src) return p;
  return null;
}
