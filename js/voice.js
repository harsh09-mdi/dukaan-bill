// Push-to-talk speech recognition (Web Speech API), hardened for phones.
//
// Why not `continuous = true`?  On Android Chrome it repeats earlier words and stops unpredictably.
// Instead we run single-shot recognitions and *restart* them while the user is still holding / has toggled
// the mic on, then stitch the finals together (skipping duplicates). Several alternatives per phrase are
// kept so the parser can pick the transcript that makes the most sense (helps in noisy shops).
const GSR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const voiceSupported = !!GSR;

export const VOICE_LANGS = [
  ['hi-IN', 'Hindi / Hinglish'], ['en-IN', 'English (India)'], ['pa-IN', 'Punjabi'], ['mr-IN', 'Marathi'],
  ['gu-IN', 'Gujarati'], ['bn-IN', 'Bangla'], ['ta-IN', 'Tamil'], ['te-IN', 'Telugu'], ['kn-IN', 'Kannada'],
];

const FATAL = ['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported', 'bad-grammar'];

export function createListener({ lang = 'hi-IN', onInterim, onFinal, onState, onError, SR = GSR, maxMs = 30000, restartMs = 120 } = {}) {
  if (!SR) return null;
  let rec = null, finals = [], interim = '', engineOn = false, want = false, startedAt = 0, emitted = true;
  let lastErr = '', fatal = '', stopTimer = null, restartTimer = null;
  const state = (s) => onState && onState(s);
  const joined = () => (finals.map(f => f[0]).join(' ') + ' ' + interim).trim();

  function finish() {
    if (emitted) return; emitted = true;
    clearTimeout(stopTimer); clearTimeout(restartTimer); state('idle');
    if (fatal) { const f = fatal; fatal = ''; onError && onError(f); return; }
    const segs = finals.slice();
    if (interim.trim()) segs.push([interim.trim()]);          // words the engine never finalised
    if (!segs.length) { onError && onError(lastErr === 'no-speech' ? 'no-speech' : 'empty'); return; }
    const alts = [0, 1, 2].map(k => segs.map(s => s[k] || s[0]).join(' ')).filter((t, i, a) => t && a.indexOf(t) === i);
    onFinal && onFinal(alts);
  }

  function build() {
    const r = new SR();
    r.lang = lang; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    r.onstart = () => { engineOn = true; state('listening'); };
    r.onresult = (ev) => {
      interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const alts = [...res].map(a => String(a.transcript || '').trim()).filter(Boolean);
        if (!alts.length) continue;
        if (res.isFinal) { const last = finals[finals.length - 1]; if (!last || last[0] !== alts[0]) finals.push(alts); interim = ''; }
        else interim = alts[0];
      }
      onInterim && onInterim(joined());
    };
    r.onerror = (e) => { lastErr = (e && e.error) || 'error'; if (FATAL.includes(lastErr)) { want = false; fatal = lastErr; } };
    r.onend = () => {
      engineOn = false;
      if (want && Date.now() - startedAt < maxMs) {          // user still talking -> listen again
        restartTimer = setTimeout(() => {
          if (!want) return finish();
          rec = build(); try { rec.start(); } catch { want = false; finish(); }
        }, restartMs);
        return;
      }
      want = false; finish();
    };
    return r;
  }

  function start() {
    if (want || engineOn) return;
    finals = []; interim = ''; lastErr = ''; fatal = ''; emitted = false; want = true; startedAt = Date.now();
    rec = build();
    try { rec.start(); } catch (e) { want = false; emitted = true; state('idle'); onError && onError('start-failed'); }
  }
  function stop() {
    want = false; clearTimeout(restartTimer);
    if (engineOn && rec) { try { rec.stop(); } catch { /* ignore */ } } else finish();
    clearTimeout(stopTimer); stopTimer = setTimeout(finish, 2000); // safety net if onend never arrives
  }
  function abort() { want = false; emitted = true; clearTimeout(stopTimer); clearTimeout(restartTimer); try { rec && rec.abort(); } catch { /* ignore */ } state('idle'); }
  return { start, stop, abort, get active() { return want || engineOn; }, setLang(l) { lang = l; } };
}
