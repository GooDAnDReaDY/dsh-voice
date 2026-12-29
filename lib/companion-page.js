// Minimal mobile companion microphone page (#484).
export function renderCompanionPage({ pairing = '' } = {}) {
  const pair = JSON.stringify(String(pairing || '')).replace(/</g, '\\u003c')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>dsh-voice companion</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#111;color:#eee;display:flex;flex-direction:column;align-items:center;gap:16px;padding:24px}#ptt{width:180px;height:180px;border-radius:50%;border:0;font-size:22px;font-weight:700;background:#2563eb;color:#fff;touch-action:none;user-select:none}#meter{width:80%;height:12px;background:#333;border-radius:6px;overflow:hidden}#bar{height:100%;width:0;background:#22c55e;transition:width 60ms linear}#text{white-space:pre-wrap;font-size:16px;min-height:80px;width:80%;background:#1c1c1c;border-radius:10px;padding:12px}#hint{font-size:13px;color:#fbbf24;width:80%;text-align:center}</style></head>
<body><h1 style="font-size:18px">dsh-voice companion microphone</h1>
<button id="ptt" type="button">Hold to talk</button><div id="meter"><div id="bar"></div></div><div id="text">Pairing...</div><div id="hint"></div>
<script>
(function(){
  const PAIRING = ${pair};
  const out = document.getElementById('text');
  const hint = document.getElementById('hint');
  const bar = document.getElementById('bar');
  function say(s){ out.textContent = s; }
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    hint.textContent = 'Microphone capture needs HTTPS (local TLS or a reverse proxy) or localhost. Some mobile browsers allow insecure LAN origins via a browser flag.';
  }
  let token = ''; let ws = null; let stream = null; let recorder = null; let audioCtx = null; let analyser = null;
  function wsUrl(){ return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/dsh-voice/ws/stream' }
  function connect(){
    return new Promise(function(resolve, reject){
      const sock = new WebSocket(wsUrl(), ['dsh-voice', 'dsh-voice-token.' + token]);
      sock.binaryType = 'arraybuffer';
      sock.onopen = function(){ ws = sock; sock.send(JSON.stringify({ type: 'init', mode: 'dictation', mimeType: 'audio/webm' })); resolve(sock); };
      sock.onerror = function(){ reject(new Error('socket error')); };
      sock.onclose = function(){ if (ws === sock) ws = null; };
      sock.onmessage = function(ev){
        try { const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ''); if (msg.type === 'interim') say(msg.text || '(listening...)'); else if (msg.type === 'final') say(msg.text || '(empty)'); else if (msg.type === 'error') say('Error: ' + (msg.error || 'stream error')); } catch (e) { /* ignore */ }
      };
    });
  }
  async function exchange(){
    const res = await fetch('/dsh-voice/companion/exchange', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pairing: PAIRING }) });
    const data = await res.json().catch(function(){ return {} });
    if (!data || !data.ok || !data.token) throw new Error((data && data.error && data.error.message) || 'pairing failed');
    token = data.token;
  }
  async function ensureMic(){
    if (stream) return stream;
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 256; src.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    (function tick(){ if (!analyser) return; analyser.getByteTimeDomainData(data); let peak = 0; for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128)); bar.style.width = Math.min(100, (peak / 96) * 100) + '%'; requestAnimationFrame(tick); })();
    return stream;
  }
  async function startTalk(){
    if (!token || !ws) { say('Reconnecting...'); await exchange(); await connect(); }
    await ensureMic();
    if (recorder) return;
    const mime = (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) ? 'audio/webm;codecs=opus' : '';
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    recorder.ondataavailable = function(ev){ if (ev.data && ev.data.size > 0 && ws && ws.readyState === 1) ws.send(ev.data); };
    recorder.start(1000);
    say('Listening...');
  }
  function stopTalk(){
    if (!recorder) return;
    try { recorder.stop(); } catch (e) { /* ignore */ }
    recorder = null;
    setTimeout(function(){ if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'finish' })); }, 200);
  }
  const btn = document.getElementById('ptt');
  btn.addEventListener('pointerdown', function(ev){ ev.preventDefault(); startTalk().catch(function(err){ say('Mic error: ' + err.message); }); });
  btn.addEventListener('pointerup', function(){ stopTalk(); });
  btn.addEventListener('pointercancel', function(){ stopTalk(); });
  exchange().then(function(){ return connect(); }).then(function(){ say('Ready. Hold the button to talk.'); }).catch(function(err){ say('Pairing failed: ' + (err && err.message ? err.message : err)); });
})();
</script></body></html>`
}
