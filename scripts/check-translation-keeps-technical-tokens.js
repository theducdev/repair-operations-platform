// Checks that every number, command, path and Latin term of an original catalogue text survives in its translation.
const { generate } = require('./generate-seed-files');

// Terms that were translated or corrected on purpose. Key: "where|token".
const ALLOWED = {
  'C04-0001|Expender': 'Spelling corrected to Expander',
  'F17-0001|IDT82P*****DPLL': 'Two terms written without a space in the original, both kept',
  'N01-0126 note|for': 'English preposition translated',
  'EC085 note|ok': 'Plain word translated'
};

const TOKEN = /[A-Za-z0-9_]+(?:[.\-\/:*+^][A-Za-z0-9_*]+)*\**/g;
const QUOTED = /["”“]([^"”“]*)["”“]/g;

function missingTokens(from, to) {
  const wanted = new Set(from.match(TOKEN) || []);
  for (const m of from.matchAll(QUOTED)) { if (m[1].trim() && !/[\u3400-\u9fff]/.test(m[1])) wanted.add(m[1].trim()); }
  return [...wanted].filter((t) => !to.includes(t));
}

function checkTranslations() {
  const problems = [], used = new Set(), pairs = generate().pairs;
  pairs.forEach(({ where, from, to }) => {
    missingTokens(from, to).forEach((token) => {
      const key = where + '|' + token;
      if (ALLOWED[key]) used.add(key);
      else problems.push(key + '\n    ' + from + '\n    ' + to);
    });
    if (/[\u3400-\u9fff]/.test(to)) problems.push(where + ': Han characters left in ' + to);
  });
  Object.keys(ALLOWED).forEach((k) => { if (!used.has(k)) problems.push('Unused allowlist entry: ' + k); });
  return { problems, checked: pairs.length };
}
module.exports = { checkTranslations, missingTokens };

if (require.main === module) {
  const { problems, checked } = checkTranslations();
  problems.forEach((p) => console.log(p));
  console.log(problems.length ? problems.length + ' problems' : 'OK: ' + checked + ' translated texts keep their technical terms');
  process.exitCode = problems.length ? 1 : 0;
}
