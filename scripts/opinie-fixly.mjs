// Pobiera opinie z profilu Fixly (krkgaz) i zapisuje do opinie.json.
// Uruchamiane codziennie przez .github/workflows/opinie-fixly.yml
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const SLUG = 'fqrjfbsg'; // identyfikator profilu fixly.pl/profil/krkgaz
const API = 'https://api.fixly.pl/graphql?name=providerFeedbacks';
const QUERY = `query providerFeedbacks($slug: String!, $offset: Int = 0, $limit: Int = 3) {
  providerFeedbacksBySlug(slug: $slug, offset: $offset, limit: $limit) { comment authorFirstName cityName createdAt rating }
  profileBySlug(slug: $slug) { rating feedbacksCount }
}`;

const all = [];
let profile = null;
for (let offset = 0; offset < 1000; offset += 50) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 (KRKgaz opinie sync)' },
    body: JSON.stringify({ operationName: 'providerFeedbacks', variables: { slug: SLUG, offset, limit: 50 }, query: QUERY }),
  });
  if (!res.ok) throw new Error('Fixly HTTP ' + res.status);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  profile = json.data.profileBySlug;
  const page = json.data.providerFeedbacksBySlug || [];
  all.push(...page);
  if (page.length < 50) break;
}

const reviews = all
  .filter((x) => x.comment && x.comment.trim())
  .map((x) => ({ n: x.authorFirstName || 'Klient', c: x.cityName || '', d: String(x.createdAt).slice(0, 10), r: x.rating, t: x.comment.replace(/\s+/g, ' ').trim() }));

if (!reviews.length) throw new Error('Brak opinii w odpowiedzi – nie nadpisuję pliku');

const out = { source: 'https://fixly.pl/profil/krkgaz', rating: profile.rating, count: profile.feedbacksCount, reviews };
const text = JSON.stringify(out, null, 1) + '\n';
if (existsSync('opinie.json') && readFileSync('opinie.json', 'utf8') === text) {
  console.log('Bez zmian (' + reviews.length + ' opinii)');
} else {
  writeFileSync('opinie.json', text);
  console.log('Zapisano ' + reviews.length + ' opinii');
}
