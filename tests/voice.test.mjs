// Voice engine logic with a fake SpeechRecognition (no browser needed).
import { createListener } from '../js/voice.js';
let fail = 0; const eq = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); if (!ok) { fail++; console.log('FAIL', n, '\n  got ', JSON.stringify(g), '\n  want', JSON.stringify(w)); } else console.log('ok  ', n); };
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const res = (alts, isFinal) => Object.assign(alts.map(t => ({ transcript: t })), { isFinal });

function fakeEngine(script) {            // script: array of per-session behaviours
  const sessions = [];
  class SR {
    constructor() { this.i = sessions.length; sessions.push(this); }
    start() { setTimeout(() => { this.onstart && this.onstart(); (script[this.i] || (() => { }))(this); }, 5); }
    stop() { setTimeout(() => this.onend && this.onend(), 5); }
    abort() { }
  }
  return { SR, sessions };
}

(async () => {
  // 1. two phrases across a restart are stitched, alternatives kept, duplicate final skipped
  let out = null, err = null;
  let e = fakeEngine([
    (s) => { s.onresult({ resultIndex: 0, results: [res(['2 किलो दाल', '2 kilo dal', 'do kilo dal'], true)] }); setTimeout(() => s.onend(), 10); },
    (s) => { s.onresult({ resultIndex: 0, results: [res(['2 किलो दाल'], true)] });  // engine repeats the old phrase (Android bug)
      s.onresult({ resultIndex: 0, results: [res(['5 किलो चावल'], true)] }); },
  ]);
  let L = createListener({ SR: e.SR, restartMs: 5, onFinal: a => { out = a; }, onError: x => { err = x; } });
  L.start(); await wait(80); eq('active while user holds', L.active, true);
  L.stop(); await wait(60);
  eq('stitched, dup skipped', out && out[0], '2 किलो दाल 5 किलो चावल');
  eq('has alternatives', out && out.length >= 1, true);
  eq('restarted once', e.sessions.length, 2);
  eq('no error', err, null);

  // 2. interim-only words are kept when engine never finalises
  out = null; e = fakeEngine([(s) => { s.onresult({ resultIndex: 0, results: [res(['2 kilo daal'], false)] }); }]);
  L = createListener({ SR: e.SR, restartMs: 5, onFinal: a => { out = a; } });
  L.start(); await wait(30); L.stop(); await wait(60);
  eq('interim kept on stop', out && out[0], '2 kilo daal');

  // 3. silence -> 'no-speech' error after user stops
  err = null; out = null; e = fakeEngine([(s) => { s.onerror({ error: 'no-speech' }); s.onend(); }, (s) => { s.onerror({ error: 'no-speech' }); s.onend(); }]);
  L = createListener({ SR: e.SR, restartMs: 5, onFinal: a => { out = a; }, onError: x => { err = x; } });
  L.start(); await wait(60); L.stop(); await wait(60);
  eq('silence -> no-speech', [out, err], [null, 'no-speech']);

  // 4. permission denied is reported once and stops listening
  err = null; e = fakeEngine([(s) => { s.onerror({ error: 'not-allowed' }); s.onend(); }]);
  L = createListener({ SR: e.SR, restartMs: 5, onError: x => { err = x; } });
  L.start(); await wait(60);
  eq('not-allowed reported', err, 'not-allowed'); eq('not active after fatal', L.active, false);

  // 5. auto-stops after maxMs even if user never releases
  out = null; e = fakeEngine([(s) => { s.onresult({ resultIndex: 0, results: [res(['1 kilo cheeni'], true)] }); setTimeout(() => s.onend(), 10); }, (s) => setTimeout(() => s.onend(), 10), (s) => setTimeout(() => s.onend(), 10), (s) => setTimeout(() => s.onend(), 10)]);
  L = createListener({ SR: e.SR, restartMs: 5, maxMs: 60, onFinal: a => { out = a; } });
  L.start(); await wait(250);
  eq('maxMs auto finish', [out && out[0], L.active], ['1 kilo cheeni', false]);

  console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})();
