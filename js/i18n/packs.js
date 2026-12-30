// Language list + dictionaries. Key = the Hinglish text used in the app.
import en from './en.js';
import hi from './hi.js';
export const LANGS = [
  { code: 'hinglish', name: 'Hinglish (default)', html: 'hi' },
  { code: 'en', name: 'English', html: 'en' },
  { code: 'hi', name: 'हिन्दी (Hindi)', html: 'hi' },
];
export const PACKS = { en, hi };
