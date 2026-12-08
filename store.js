const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const DEFAULT_DATA = {
  letters: [
    {
      id: 'letter-1',
      title: 'The way you look when you’re focused',
      body: `Hey love,\n\nI caught myself smiling at you again today when you didn’t notice. You were so focused on what you were doing, with that little crease between your eyebrows, and I just sat there thinking how lucky I am that I get to know you like this.\n\nEven on ordinary days, just being near you feels like golden hour.\n\nAlways yours,\nMe`,
      mood: 'sunshine',
      dateLabel: 'A quiet afternoon',
      createdAt: '2026-12-01T14:30:00.000Z',
      updatedAt: '2026-12-01T14:30:00.000Z'
    },
    {
      id: 'letter-2',
      title: 'For the days that feel a little heavy',
      body: `My favorite person,\n\nIf today felt long or tiring, I hope you remember that you don’t have to carry everything by yourself. You are softer, stronger, and more wonderful than you ever give yourself credit for.\n\nWhenever you want to rest your head, I’m right here.\n\nWith all my heart,\nMe`,
      mood: 'hug',
      dateLabel: 'Whenever you need it',
      createdAt: '2026-12-03T20:15:00.000Z',
      updatedAt: '2026-12-03T20:15:00.000Z'
    },
    {
      id: 'letter-3',
      title: 'Just because I missed you',
      body: `Hi,\n\nNo big occasion today. I just saw something that reminded me of your laugh and wanted to leave a little note here for you to find.\n\nThank you for making my world feel so warm.\n\nLove,\nMe`,
      mood: 'blush',
      dateLabel: 'Late night thought',
      createdAt: '2026-12-05T22:40:00.000Z',
      updatedAt: '2026-12-05T22:40:00.000Z'
    }
  ],
  reasons: [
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
  ],
  wonders: [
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
  ]
};

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_DATA, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

function writeStore(data) {
  ensureStore();
  const tmpPath = STORE_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

module.exports = { readStore, writeStore };
