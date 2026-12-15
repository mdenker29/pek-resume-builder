// A fake "Gemini" for local development and tests (used when GEMINI_MOCK=1, or in dev with no key).
// It behaves like a slightly over-eager model: upgrades some verbs and sometimes adds an unsupported claim,
// so the review screen's flags and follow-up questions can be exercised without a real API key.
const UPGRADES = [
  [/^(i )?(set up|setup|organized|planned|ran)\b/i, 'Organized'],
  [/^(i )?(helped (with|run)?|assisted( with)?)\b/i, 'Coordinated'],
  [/^(i )?(made|created|built)\b/i, 'Built'],
  [/^(i )?(did|worked on|work on)\b/i, 'Executed'],
  [/^(i )?(taught|tutored)\b/i, 'Tutored'],
  [/^(i )?(wrote)\b/i, 'Wrote'],
  [/^(i )?(shadowed)\b/i, 'Shadowed'],
  [/^(i )?(grade|graded)\b/i, 'Graded'],
];
const FALLBACK = ['Supported', 'Delivered', 'Contributed', 'Managed'];

export function mockDraft(entries, targetKeywords = []) {
  return {
    entries: entries.map((e) => {
      const facts = [e.description, ...e.followUps.map((f) => f.a)].join('. ');
      const clauses = facts.split(/[.;\n]+|,\s+and\s+|\s+and\s+(?=[a-z]+ed\b)/i).map((s) => s.trim()).filter((s) => s.length > 8).slice(0, 3);
      const bullets = clauses.map((c, i) => {
        let text = c.replace(/^i\s+/i, '');
        let verb = null;
        for (const [re, v] of UPGRADES) if (re.test(c)) { verb = v; text = text.replace(re, '').trim(); break; }
        if (!verb) verb = FALLBACK[i % FALLBACK.length];
        const sentence = `${verb} ${text.charAt(0).toLowerCase()}${text.slice(1)}`.replace(/\s+/g, ' ').replace(/\.$/, '');
        return { text: sentence.charAt(0).toUpperCase() + sentence.slice(1), flagged: false, flagNote: '' };
      });
      // Over-eager on purpose: a leadership claim on the first bullet if the person never said "led".
      if (bullets[0] && !/\b(led|lead)\b/i.test(facts) && /organiz|ran|planned|set up/i.test(facts)) {
        bullets[0].text = bullets[0].text.replace(/^Organized/, 'Led');
        bullets[0].flagged = true;
        bullets[0].flagNote = "added 'led' — you said you organized it; ok?";
      }
      // Tailoring, over-eager on purpose: works in a posting keyword the member never mentioned (the server flags it)
      const unsupported = targetKeywords.find((k) => !facts.toLowerCase().includes(k.toLowerCase()));
      if (bullets[1] && unsupported) bullets[1].text = `${bullets[1].text} with a focus on ${unsupported}`;
      const hasNumber = /\d/.test(facts) || /\b(twelve|twenty|dozen|hundred)\b/i.test(facts);
      return {
        id: e.id,
        bullets,
        followUpQuestions: hasNumber || e.followUps.length ? [] : ['About how many people were involved or reached?'],
      };
    }),
  };
}
