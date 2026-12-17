// Datos de prueba para la API local. Nunca corre contra producción:
// se niega si la URL no es 127.0.0.1 / localhost.
//
// Uso (desde la raíz de la app):  node scripts/seed-local.js
// API_URL es opcional y por defecto apunta a http://localhost:3055.
//
// Usuario de prueba local (solo existe en tu máquina):
//   correo:      prueba@flashcardia.test
//   contraseña:  flashcardia-local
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

function localUrl() {
  const url = new URL(process.env.API_URL || 'http://localhost:3055');
  if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1'].includes(url.hostname) || url.username || url.password) {
    throw new Error(`Me niego a sembrar datos en ${url}: este script es solo para la API local.`);
  }
  return url.origin;
}

(async () => {
  const url = localUrl();
  async function request(path, { method = 'GET', body, token, auth = false } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (auth) headers.Origin = 'http://localhost:8083';
    const response = await fetch(`${url}${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${data.message || data.error || ''}`);
    return data;
  }

  let session;
  try {
    session = await request('/api/auth/sign-up/email', {
      method: 'POST', auth: true,
      body: { email: TEST_EMAIL, password: TEST_PASSWORD, name: 'Usuario de prueba' },
    });
  } catch (signupError) {
    try {
      session = await request('/api/auth/sign-in/email', {
        method: 'POST', auth: true, body: { email: TEST_EMAIL, password: TEST_PASSWORD },
      });
    } catch (signinError) {
      throw new Error(`No se pudo crear ni autenticar el usuario: ${signupError.message}; ${signinError.message}`);
    }
  }
  const token = session.token;
  if (!token) throw new Error('La API no devolvió un token para el usuario de prueba.');

  // Crea el mazo con sus tarjetas si no existe. Devuelve su id.
  async function ensureDeck(title, cards) {
    const decks = await request('/api/data/decks', { token });
    const existing = decks.find((deck) => deck.title === title);
    if (existing) return existing.id;
    const deck = await request('/api/data/decks', { method: 'POST', token, body: { title } });
    for (const [front_word, definition, spanish_meaning, phonetic, examples] of cards) {
      await request('/api/data/cards', {
        method: 'POST', token,
        body: { deck_id: deck.id, front_word, definition, spanish_meaning, phonetic, examples },
      });
    }
    return deck.id;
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

  // Libros: un segundo usuario («lector») sube dos libros cortos; «Prueba comunidad» se comparte y la cuenta
  // de prueba (administradora en local, ADMIN_EMAILS) lo aprueba; «Prueba revisión» queda esperando revisión.
  if (process.env.SEED_TEST_DECKS === '1') {
    const READER_EMAIL = 'lector@flashcardia.test';
    let reader;
    try {
      reader = await request('/api/auth/sign-up/email', { method: 'POST', auth: true, body: { email: READER_EMAIL, password: TEST_PASSWORD, name: 'Lector de prueba' } });
    } catch {
      reader = await request('/api/auth/sign-in/email', { method: 'POST', auth: true, body: { email: READER_EMAIL, password: TEST_PASSWORD } });
    }
    const readerToken = reader.token;
    await request('/api/data/profile', { token: readerToken }); // crea su perfil (el nombre sale en Comunidad)
    const text = (n) => `Chapter ${n} of this short test book. ` + 'The cat sat quietly near the window and watched the people walking in the street. '.repeat(4);
    const shortBook = (title) => ({ title, author: 'Lector de prueba', level: 'A2', source_format: 'txt', chapters: [{ title: 'Chapter 1', body: text(1) }, { title: 'Chapter 2', body: text(2) }] });
    let mine = null;
    try { mine = await request('/api/books/mine', { token: readerToken }); } catch (e) { console.log(`API sin Libros, no se siembran libros de prueba (${e.message})`); }
    if (mine) for (const [title, approve] of [['Prueba comunidad', true], ['Prueba revisión', false]]) {
      if (mine.uploaded.some((b) => b.title === title)) continue;
      const { id } = await request('/api/books', { method: 'POST', token: readerToken, body: shortBook(title) });
      await request(`/api/books/${id}/share`, { method: 'POST', token: readerToken, body: { rights_declared: true } });
      if (approve) {
        try { await request(`/api/books/${id}/review`, { method: 'POST', token, body: { decision: 'approve' } }); }
        catch (e) { console.log(`No pude aprobar «${title}» (¿la API corre con ADMIN_EMAILS?): ${e.message}`); }
      }
      console.log(`Libro de prueba "${title}" (${id})`);
    }
  }

  console.log(`Listo. Usuario ${TEST_EMAIL} · mazo "${DECK_TITLE}" (${deckId}) con ${CARDS.length} tarjetas.`);
})().catch((e) => {
  console.error('Seed falló:', e.message || e);
  process.exit(1);
});
