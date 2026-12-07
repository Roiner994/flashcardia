// Datos de prueba para el Supabase LOCAL (supabase start). Nunca corre contra producción:
// se niega si la URL no es 127.0.0.1 / localhost.
//
// Uso (desde la raíz de la app):  node scripts/seed-local.js
// Lee SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del entorno; si faltan, los toma de `npx supabase status -o env`.
//
// Usuario de prueba local (solo existe en tu máquina):
//   correo:      prueba@flashcardia.test
//   contraseña:  flashcardia-local
const { execSync } = require('child_process');
const { createClient } = require('@supabase/supabase-js');

const TEST_EMAIL = 'prueba@flashcardia.test';
const TEST_PASSWORD = 'flashcardia-local';
const DECK_TITLE = 'Travel';

// La fonética va sin barras: la app las pone al mostrarla.
const CARDS = [
  ['recommend', 'To suggest something as good or suitable', 'recomendar', 'ˌrekəˈmend', ['Could you recommend a good place to eat?']],
  ['luggage', 'Bags and suitcases you travel with', 'equipaje', 'ˈlʌɡɪdʒ', ['My luggage is too heavy.']],
  ['boarding pass', 'The document that lets you get on a plane', 'pase de abordar', 'ˈbɔːrdɪŋ pæs', ["I can't find my boarding pass."]],
  ['schedule', 'A plan of times for events', 'horario', 'ˈskedʒuːl', ["What's the schedule for tomorrow?"]],
  ['delay', 'When something happens later than planned', 'retraso', 'dɪˈleɪ', ['The flight has a two hour delay.']],
  ['aisle', 'The passage between rows of seats', 'pasillo', 'aɪl', ["I'd like an aisle seat, please."]],
];

function localEnv() {
  let url = process.env.SUPABASE_URL;
  let key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    const out = execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const get = (name) => (out.match(new RegExp(`^${name}="?([^"\\n]+)"?`, 'm')) || [])[1];
    url = url || get('API_URL');
    key = key || get('SERVICE_ROLE_KEY');
  }
  if (!url || !key) throw new Error('No encontré el Supabase local. ¿Corriste `npx supabase start`?');
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url)) {
    throw new Error(`Me niego a sembrar datos en ${url}: este script es solo para el Supabase local.`);
  }
  return { url, key };
}

(async () => {
  const { url, key } = localEnv();
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (listError) throw listError;
  let user = list.users.find((u) => u.email === TEST_EMAIL);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: 'Usuario de prueba' },
    });
    if (error) throw error;
    user = data.user;
  }

  // Crea el mazo con sus tarjetas si no existe. Devuelve su id.
  async function ensureDeck(title, cards) {
    const { data: existing, error: deckError } = await admin.from('decks').select('id').eq('user_id', user.id).eq('title', title);
    if (deckError) throw deckError;
    if (existing?.[0]?.id) return existing[0].id;
    const { data, error } = await admin.from('decks').insert({ title, user_id: user.id }).select('id').single();
    if (error) throw error;
    const base = Date.now();
    const rows = cards.map(([front_word, definition, spanish_meaning, phonetic, examples], i) => ({
      deck_id: data.id,
      front_word,
      definition,
      spanish_meaning,
      phonetic,
      examples,
      created_at: new Date(base + i * 1000).toISOString(),
    }));
    const { error: cardsError } = await admin.from('cards').insert(rows);
    if (cardsError) throw cardsError;
    return data.id;
  }

  const deckId = await ensureDeck(DECK_TITLE, CARDS);

  // SEED_TEST_DECKS=1: mazos aparte para las pruebas de los módulos (cada verificador usa el suyo).
  if (process.env.SEED_TEST_DECKS === '1') {
    const extra = {
      'Prueba juegos': CARDS,
      'Prueba lecturas': CARDS,
      'Prueba fotos': [
        ['dusk', 'The time just before night', 'anochecer', 'dʌsk', ['We arrived at dusk.']],
        ['lens', 'A curved piece of glass', 'lente', 'lenz', ['He cleaned the lens.']],
      ],
      'Prueba mini': CARDS.slice(0, 2),
      'Prueba extensión': [CARDS[0]],
    };
    for (const [title, cards] of Object.entries(extra)) {
      console.log(`Mazo de prueba "${title}" (${await ensureDeck(title, cards)})`);
    }
  }

  console.log(`Listo. Usuario ${TEST_EMAIL} · mazo "${DECK_TITLE}" (${deckId}) con ${CARDS.length} tarjetas.`);
})().catch((e) => {
  console.error('Seed falló:', e.message || e);
  process.exit(1);
});
