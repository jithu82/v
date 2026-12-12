const { Pool } = require('pg');

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  'postgresql://postgres@localhost:5432/our_letters';

const isLocal =
  connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

const pool = new Pool({
  connectionString,
  ssl: isLocal ? false : { rejectUnauthorized: false }
});

const SEED_LETTERS = [
  {
    id: 'letter-1',
    title: 'Our little flower field at sunset',
    body: `Hey player two,\n\nIf we ever built a world together, I’d build our house right in the middle of a flower meadow just like this—with bees buzzing around, alliums by the door, and a bed right next to yours.\n\nNo matter how dark the cave gets, you’re always my favorite respawn point.\n\nAlways yours,\nMe`,
    theme: 'minecraft',
    dateLabel: 'Day 1 in our world'
  },
  {
    id: 'letter-2',
    title: 'After all the late-night study sessions',
    body: `Dr. Favorite Person,\n\nWhen the textbooks pile up and your eyes get tired, remember I’m right here with warm tea, a forehead kiss, and zero anatomy quizzes.\n\nMy heart rate still spikes every time you walk into the room—no stethoscope needed.\n\nPrescribed with all my love,\nMe`,
    theme: 'medical_students',
    dateLabel: 'Between lectures'
  },
  {
    id: 'letter-3',
    title: 'The way you look when you’re focused',
    body: `Hey love,\n\nI caught myself smiling at you again today when you didn’t notice. Even on ordinary days, just being near you feels like golden hour.\n\nAlways yours,\nMe`,
    theme: 'couples',
    dateLabel: 'A quiet afternoon'
  }
];

const SEED_REASONS = [
  { id: 'r-1', text: 'The way your eyes light up when you talk about something you love.' },
  { id: 'r-2', text: 'How you make even boring errands feel like a little adventure.' },
  { id: 'r-3', text: 'Your laugh—especially the quiet giggle when you try not to laugh.' },
  { id: 'r-4', text: 'The way you look back at me just to make sure I’m still there.' },
  { id: 'r-5', text: 'How kind you are to people even when nobody is watching.' },
  { id: 'r-6', text: 'The tiny details you remember about things I mentioned weeks ago.' },
  { id: 'r-7', text: 'How safe and calm I feel the second you’re around.' },
  { id: 'r-8', text: 'The cute faces you make when you’re thinking really hard.' },
  { id: 'r-9', text: 'How you somehow always know when I need a hug before I say a word.' },
  { id: 'r-10', text: 'Because being with you feels like coming home.' },
  { id: 'r-11', text: 'The sound of your voice when you’re still half asleep.' },
  { id: 'r-12', text: 'How effortlessly you make my worst days better.' }
];

const SEED_WONDERS = [
  {
    id: 'w-1',
    question: 'If you ever wonder whether I’m thinking about you…',
    answer: 'Yes. Probably right now, and definitely whenever a song comes on, or when I see something cute I want to show you.'
  },
  {
    id: 'w-2',
    question: 'If you ever wonder why I stare at you sometimes…',
    answer: 'Because I still can’t quite believe how pretty you are, and I’m trying to memorize every little smile.'
  },
  {
    id: 'w-3',
    question: 'If you ever wonder if you’re ever “too much”…',
    answer: 'Never. Every silly rant, every sleepy text, every little mood—I want all of it, always.'
  },
  {
    id: 'w-4',
    question: 'If you ever wonder who loves who more…',
    answer: 'Look at the password you used to get in here. I think we both know the answer.'
  }
];

const DEFAULT_REASONS_PIN_NOTE =
  "these are just few favourite things these are not the only reasons i love you . you are more than all these reasons . i love everything about you . there are many more things that i love about you but not realised at this point and many more things i will love about you which will unveil as we spent more time together . nee gurinchi complete ga theliyakunda nenu fake things rayanu baby.  As we experience more of life together, this collection will keep growing. I hope that even when we're old, I'll still be adding reasons to this little corner of our world.";

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS letters (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      theme TEXT NOT NULL DEFAULT 'couples',
      date_label TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS reasons (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      rank INTEGER,
      liked_by_writer BOOLEAN NOT NULL DEFAULT FALSE,
      liked_by_reader BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS wonders (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS app_notes (
      key TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`ALTER TABLE reasons ADD COLUMN IF NOT EXISTS rank INTEGER`);
  await pool.query(`ALTER TABLE reasons ADD COLUMN IF NOT EXISTS liked_by_writer BOOLEAN NOT NULL DEFAULT FALSE`);
  await pool.query(`ALTER TABLE reasons ADD COLUMN IF NOT EXISTS liked_by_reader BOOLEAN NOT NULL DEFAULT FALSE`);
  await pool.query(`
    WITH numbered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS rn
      FROM reasons
    )
    UPDATE reasons r
    SET rank = n.rn
    FROM numbered n
    WHERE r.id = n.id AND r.rank IS NULL
  `);

  await pool.query(`UPDATE letters SET theme = 'movies' WHERE theme = 'avengers'`);

  const { rows: letterRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM letters');
  if (letterRows[0].cnt === 0) {
    for (const l of SEED_LETTERS) {
      await pool.query(
        'INSERT INTO letters (id, title, body, theme, date_label) VALUES ($1, $2, $3, $4, $5)',
        [l.id, l.title, l.body, l.theme, l.dateLabel]
      );
    }
  }

  const { rows: reasonRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM reasons');
  if (reasonRows[0].cnt === 0) {
    for (let i = 0; i < SEED_REASONS.length; i++) {
      const r = SEED_REASONS[i];
      await pool.query('INSERT INTO reasons (id, text, rank) VALUES ($1, $2, $3)', [r.id, r.text, i + 1]);
    }
  }

  const { rows: wonderRows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM wonders');
  if (wonderRows[0].cnt === 0) {
    for (const w of SEED_WONDERS) {
      await pool.query('INSERT INTO wonders (id, question, answer) VALUES ($1, $2, $3)', [w.id, w.question, w.answer]);
    }
  }

  await pool.query(
    'INSERT INTO app_notes (key, content) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING',
    ['reasons_pin', DEFAULT_REASONS_PIN_NOTE]
  );
}

let initPromise = null;

function ensureDb() {
  if (!initPromise) {
    initPromise = initDb().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = { pool, initDb, ensureDb };
