const toast = document.querySelector('#toast');
const output = document.querySelector('#assistantOutput');
const input = document.querySelector('#commandInput');
const languageSelect = document.querySelector('#languageSelect');
const languageLabel = document.querySelector('#languageLabel');
const timers = new Set();
let wakeRecognition = null;
let wakeEnabled = false;
const alarms = new Set();
let toastTimer;

const state = {
  notes: JSON.parse(localStorage.getItem('ultron-notes') || '[]'),
  tasks: JSON.parse(localStorage.getItem('ultron-tasks') || '[]')
};

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
}
function say(message) {
  output.textContent = message;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = languageSelect.value === 'en-IN' ? 'en-IN' : 'hi-IN';
    window.speechSynthesis.speak(utterance);
  }
}
function saveState() {
  localStorage.setItem('ultron-notes', JSON.stringify(state.notes));
  localStorage.setItem('ultron-tasks', JSON.stringify(state.tasks));
  document.querySelector('#noteCount').textContent = state.notes.length;
  document.querySelector('#taskCount').textContent = state.tasks.length;
}
function speakGreeting() {
  say(langText('Yes, I am listening. What should I do?', 'जी, मैं सुन रहा हूँ। मुझे क्या करना है?', 'Haan, main sun raha hoon. Kya karna hai?'));
}
function requestNotifications() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}
function announceAlarm(message) {
  showToast(message);
  if ('Notification' in window && Notification.permission === 'granted') new Notification('Ultron alarm', { body: message });
  say(message);
}
function getWeather() {
  if (!navigator.geolocation) { say(langText('Location is not supported in this browser.', 'इस ब्राउज़र में लोकेशन उपलब्ध नहीं है।', 'Is browser mein location support nahi hai.')); return; }
  say(langText('Getting your current temperature…', 'आपका वर्तमान तापमान देख रहा हूँ…', 'Aapke area ka current temperature dekh raha hoon…'));
  navigator.geolocation.getCurrentPosition(async position => {
    try {
      const { latitude, longitude } = position.coords;
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,weather_code&timezone=auto`);
      const data = await response.json();
      const current = data.current;
      const unit = data.current_units?.temperature_2m || '°C';
      say(langText(`It is ${current.temperature_2m}${unit} now. Feels like ${current.apparent_temperature}${unit}.`, `अभी तापमान ${current.temperature_2m}${unit} है। महसूस ${current.apparent_temperature}${unit} हो रहा है।`, `Abhi temperature ${current.temperature_2m}${unit} hai. Feels like ${current.apparent_temperature}${unit}.`));
    } catch { say(langText('I could not fetch the temperature right now.', 'अभी तापमान नहीं मिल पाया।', 'Abhi temperature fetch nahi ho paya.')); }
  }, () => say(langText('Please allow location access to check temperature.', 'तापमान देखने के लिए लोकेशन की अनुमति दें।', 'Temperature ke liye location permission allow karo.')));
}
function startAlarm(raw) {
  const match = raw.match(/(?:alarm|wake me|अलार्म|जगाना|जगा देना).*?(\d{1,2})(?::(\d{2}))?\s*(am|pm|बजे|बजकर)?/i);
  if (!match) { say(langText('Tell me a time, for example: set an alarm for 4 PM.', 'समय बताइए, जैसे: 4 बजे का अलार्म लगाओ।', 'Time batao, jaise: 4 PM ka alarm laga do.')); return true; }
  let hour = Number(match[1]); const minute = Number(match[2] || 0); const suffix = (match[3] || '').toLowerCase();
  if (suffix === 'pm' && hour < 12) hour += 12; if (suffix === 'am' && hour === 12) hour = 0;
  const target = new Date(); target.setHours(hour, minute, 0, 0); if (target <= new Date()) target.setDate(target.getDate() + 1);
  const delay = target.getTime() - Date.now(); const alarmId = setTimeout(() => { alarms.delete(alarmId); announceAlarm(langText('Your alarm is ringing.', 'आपका अलार्म बज रहा है।', 'Aapka alarm baj raha hai.')); }, delay); alarms.add(alarmId);
  requestNotifications(); say(langText(`Alarm set for ${target.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. Keep this tab open.`, `${target.toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' })} का अलार्म लगा दिया। यह टैब खुला रखें।`, `${target.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} ka alarm set hai. Tab open rakho.`)); return true;
}
function langText(en, hi, hinglish) {
  return languageSelect.value === 'hi-IN' ? hi : languageSelect.value === 'hinglish' ? hinglish : en;
}
function normalize(text) { return text.toLowerCase().trim(); }
function extractAfter(text, words) {
  const match = text.match(new RegExp(`(?:${words.join('|')})\\s+(.+)`, 'i'));
  return match ? match[1].trim() : '';
}
function calculate(expression) {
  const cleaned = expression.replace(/(calculate|calc|गणना|hisab|hisaab)/gi, '').replace(/[^0-9+*/().%\- ]/g, '').trim();
  if (!cleaned || !/^[0-9+*/().%\- ]+$/.test(cleaned)) return null;
  try { return Function(`"use strict"; return (${cleaned})`)(); } catch { return null; }
}
function runCommand(raw) {
  const wake = raw.match(/^(?:hey|हाय|हे)?\s*(?:ultron|altron|अल्ट्रॉन|अल्ट्रोन)\b[,:.!]?\s*/i);
  if (wake) raw = raw.slice(wake[0].length).trim();
  const text = normalize(raw);
  if (!text && wake) { speakGreeting(); return; }
  if (!text) return;
  if (/^(help|commands|मदद|सहायता|kya kar sakte|what can you do)/i.test(text)) {
    say(langText('I can save notes, manage tasks, calculate, set timers, search the web, tell time, and speak responses.', 'मैं नोट्स और टास्क सेव कर सकता हूँ, कैलकुलेट कर सकता हूँ, टाइमर लगा सकता हूँ, वेब सर्च कर सकता हूँ और जवाब बोल सकता हूँ।', 'Main notes aur tasks save kar sakta hoon, calculation, timer, web search aur voice reply kar sakta hoon.')); return;
  }
  if (/^(note|नोट|लिखो|save note|याद रखो|yaad rakh|likho)/i.test(text)) {
    const note = extractAfter(raw, ['note', 'नोट', 'लिखो', 'save note', 'याद रखो', 'yaad rakh', 'likho']);
    if (!note) { say(langText('Tell me what to save after “note”.', '“नोट” के बाद लिखें कि क्या सेव करना है।', '“note” ke baad likho kya save karna hai.')); return; }
    state.notes.push({ text: note, at: new Date().toISOString() }); saveState(); say(langText(`Saved note: ${note}`, `नोट सेव हो गया: ${note}`, `Note save ho gaya: ${note}`)); return;
  }
  if (/^(task|todo|टास्क|काम|करना है|add task|kaam)/i.test(text)) {
    const task = extractAfter(raw, ['task', 'todo', 'टास्क', 'काम', 'करना है', 'add task', 'kaam']);
    if (!task) { say(langText('Tell me the task to add.', 'बताइए कौन सा टास्क जोड़ना है।', 'Batao kaunsa task add karna hai.')); return; }
    state.tasks.push({ text: task, done: false, at: new Date().toISOString() }); saveState(); say(langText(`Task added: ${task}`, `टास्क जुड़ गया: ${task}`, `Task add ho gaya: ${task}`)); return;
  }
  if (/^(list tasks|show tasks|tasks|मेरे काम|टास्क दिखाओ|kaam dikhao)/i.test(text)) {
    const list = state.tasks.length ? state.tasks.map((task, i) => `${i + 1}. ${task.done ? '✓' : '○'} ${task.text}`).join(' | ') : langText('No tasks yet.', 'अभी कोई टास्क नहीं है।', 'Abhi koi task nahi hai.');
    say(list); return;
  }
  if (/^(clear notes|delete notes|नोट साफ|notes clear|notes hatao)/i.test(text)) {
    state.notes = []; saveState(); say(langText('All notes cleared.', 'सभी नोट्स हटा दिए गए।', 'Saare notes clear ho gaye.')); return;
  }
  if (/^(calculate|calc|गणना|hisab|hisaab)/i.test(text) || /^[0-9][0-9+*/().%\- ]+$/.test(text)) {
    const result = calculate(raw); say(result === null ? langText('I could not calculate that.', 'मैं इसकी गणना नहीं कर पाया।', 'Calculation samajh nahi aaya.') : `= ${result}`); return;
  }
  const timerMatch = text.match(/(?:timer|टाइमर|remind me|yaad dilana)\s*(?:for|के लिए|ke liye)?\s*(\d+)\s*(seconds?|secs?|सेकंड|minutes?|mins?|मिनट|घंटे|hours?|घंटा)?/i);
  if (timerMatch) {
    const amount = Number(timerMatch[1]); const unit = timerMatch[2] || 'minutes'; const ms = /hour|घंट/.test(unit) ? amount * 3600000 : /minute|मिनट/.test(unit) ? amount * 60000 : amount * 1000;
    const timerId = setTimeout(() => { timers.delete(timerId); showToast(langText('Timer finished', 'टाइमर पूरा हो गया', 'Timer complete ho gaya')); say(langText('Your timer is finished.', 'आपका टाइमर पूरा हो गया है।', 'Aapka timer complete ho gaya hai.')); }, ms); timers.add(timerId); say(langText(`Timer set for ${amount} ${unit}.`, `${amount} ${unit} का टाइमर लगा दिया।`, `${amount} ${unit} ka timer set hai.`)); return;
  }
  if (/\b(alarm|wake me|अलार्म|जगाना|जगा देना)\b/i.test(text)) { startAlarm(raw); return; }
  if (/\b(weather|temperature|तापमान|मौसम|garmi|thand)\b/i.test(text)) { getWeather(); return; }
  if (/\b(search|सर्च|खोजो|ढूंढो|dhundo|search karo)\b/i.test(text)) {
    const query = extractAfter(raw, ['search', 'सर्च', 'खोजो', 'ढूंढो', 'dhundo', 'search karo']) || raw;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank', 'noopener'); say(langText(`Searching for ${query}.`, `${query} के लिए सर्च कर रहा हूँ।`, `${query} search kar raha hoon.`)); return;
  }
  if (/^(time|समय|टाइम|kitne baje|date|तारीख)/i.test(text)) { say(new Date().toLocaleString(languageSelect.value === 'en-IN' ? 'en-IN' : 'hi-IN', { dateStyle: 'full', timeStyle: 'short' })); return; }
  say(langText('I did not understand that. Try “help” to see commands.', 'मैं समझ नहीं पाया। कमांड देखने के लिए “मदद” लिखें।', 'Samajh nahi aaya. Commands ke liye “help” likho.'));
}

function setWakeStatus(active) {
  wakeEnabled = active;
  const status = document.querySelector('#wakeStatus'); const button = document.querySelector('#wakeBtn');
  status.classList.toggle('active', active); status.innerHTML = `<i></i> ${active ? 'Listening for “Hey Ultron”' : 'Wake mode off'}`;
  button.classList.toggle('active', active); button.textContent = active ? '◉ Stop “Hey Ultron”' : '◉ Start “Hey Ultron”';
}
function startWakeMode() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { say(langText('Wake-word listening is not supported in this browser. Use the microphone button instead.', 'इस ब्राउज़र में वेक-वर्ड उपलब्ध नहीं है। माइक्रोफोन बटन इस्तेमाल करें।', 'Is browser mein wake-word support nahi hai. Mic button use karo.')); return; }
  if (wakeRecognition) { wakeEnabled = false; wakeRecognition.stop(); wakeRecognition = null; setWakeStatus(false); return; }
  requestNotifications(); wakeEnabled = true; wakeRecognition = new Recognition(); wakeRecognition.continuous = true; wakeRecognition.interimResults = false; wakeRecognition.lang = languageSelect.value === 'hinglish' ? 'hi-IN' : languageSelect.value;
  wakeRecognition.onstart = () => { setWakeStatus(true); showToast('Say “Hey Ultron”'); };
  wakeRecognition.onresult = event => { const phrase = event.results[event.results.length - 1][0].transcript.trim(); if (/\b(hey\s+)?(ultron|altron)\b|हे\s*(अल्ट्रॉन|अल्ट्रोन)/i.test(phrase)) { const command = phrase.replace(/^.*?\b(?:hey\s+)?(?:ultron|altron)\b[,:.!]?\s*/i, '').trim(); command ? runCommand(command) : speakGreeting(); } };
  wakeRecognition.onerror = event => { if (event.error !== 'no-speech') showToast('Wake listener needs microphone permission'); };
  wakeRecognition.onend = () => { if (wakeEnabled) { try { wakeRecognition.start(); } catch {} } else setWakeStatus(false); };
  try { wakeRecognition.start(); } catch { setWakeStatus(false); showToast('Microphone could not start'); }
}

document.querySelector('#sendBtn').addEventListener('click', () => { runCommand(input.value); input.value = ''; input.focus(); });
input.addEventListener('keydown', event => { if (event.key === 'Enter') document.querySelector('#sendBtn').click(); });
languageSelect.addEventListener('change', () => { const label = languageSelect.options[languageSelect.selectedIndex].text; languageLabel.textContent = label; input.placeholder = languageSelect.value === 'hi-IN' ? 'कोशिश करें: टास्क दूध खरीदना / 25 * 4' : languageSelect.value === 'hinglish' ? 'Try: task add karo / note meeting 5 baje' : 'Try: add task buy milk / calculate 25 * 4'; });
document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => { const tool = button.dataset.tool; if (tool === 'wake') { startWakeMode(); return; } if (tool === 'weather') { getWeather(); return; } input.value = tool === 'calculator' ? 'calculate ' : tool === 'timer' ? 'timer 5 minutes' : tool === 'notes' ? 'list notes' : 'list tasks'; input.focus(); }));

document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => { const action = button.dataset.action; if (action === 'Search') input.value = 'search '; else if (action === 'Music') say(langText('Music controls are ready for a future audio provider.', 'म्यूजिक कंट्रोल भविष्य के ऑडियो प्रोवाइडर के लिए तैयार हैं।', 'Music controls future audio provider ke liye ready hain.')); else showToast(`${action} activated`); input.focus(); }));
document.querySelector('#themeToggle').addEventListener('click', () => { document.body.classList.toggle('light-mode'); showToast(document.body.classList.contains('light-mode') ? 'Ambient mode enabled' : 'Dark mode enabled'); });
document.querySelector('#muteBtn').addEventListener('click', event => { event.currentTarget.classList.toggle('active'); showToast(event.currentTarget.classList.contains('active') ? 'Assistant muted' : 'Assistant unmuted'); });
document.querySelector('#pauseBtn').addEventListener('click', event => { event.currentTarget.classList.toggle('active'); event.currentTarget.querySelector('span').textContent = event.currentTarget.classList.contains('active') ? 'Ⅱ' : '▶'; event.currentTarget.querySelector('small').textContent = event.currentTarget.classList.contains('active') ? 'Pause' : 'Resume'; showToast(event.currentTarget.classList.contains('active') ? 'Assistant paused' : 'Assistant resumed'); });
document.querySelector('#stopBtn').addEventListener('click', () => { window.speechSynthesis?.cancel(); showToast('Session stopped'); });
document.querySelector('#settingsBtn').addEventListener('click', () => say(langText('Settings: choose a language, use local notes and tasks, and allow microphone access for voice input.', 'सेटिंग्स: भाषा चुनें, लोकल नोट्स और टास्क इस्तेमाल करें, और वॉइस इनपुट के लिए माइक्रोफोन की अनुमति दें।', 'Settings mein language choose karo, local notes/tasks use karo aur voice input ke liye mic allow karo.')));

document.querySelector('#voiceBtn').addEventListener('click', () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { say(langText('Voice input is not supported in this browser. Type your command instead.', 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कमांड टाइप करें।', 'Is browser mein voice input support nahi hai. Command type karo.')); return; }
  const recognition = new Recognition(); recognition.lang = languageSelect.value === 'hinglish' ? 'hi-IN' : languageSelect.value; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onstart = () => showToast('Listening…'); recognition.onresult = event => { input.value = event.results[0][0].transcript; runCommand(input.value); input.value = ''; }; recognition.onerror = () => showToast('Microphone input was not available'); recognition.start();
});

document.querySelectorAll('.panel').forEach(panel => panel.addEventListener('pointermove', event => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const rect = panel.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width - .5; const y = (event.clientY - rect.top) / rect.height - .5; panel.style.transform = `perspective(900px) rotateX(${y * -2}deg) rotateY(${x * 2}deg) translateY(-3px)`; }));
document.querySelectorAll('.panel').forEach(panel => panel.addEventListener('pointerleave', () => { panel.style.transform = ''; }));

function updateClock() { document.querySelector('#clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }
saveState(); updateClock(); setInterval(updateClock, 30000);
