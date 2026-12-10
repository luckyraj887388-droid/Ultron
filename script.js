const toast = document.querySelector('#toast');
const output = document.querySelector('#assistantOutput');
const input = document.querySelector('#commandInput');
const languageSelect = document.querySelector('#languageSelect');
const languageLabel = document.querySelector('#languageLabel');
const timers = new Set();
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
  const text = normalize(raw);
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
  const timerMatch = text.match(/(?:timer|टाइमर|alarm|अलार्म|remind me|yaad dilana)\s*(?:for|के लिए|ke liye)?\s*(\d+)\s*(seconds?|secs?|सेकंड|minutes?|mins?|मिनट|घंटे|hours?|घंटा)?/i);
  if (timerMatch) {
    const amount = Number(timerMatch[1]); const unit = timerMatch[2] || 'minutes'; const ms = /hour|घंट/.test(unit) ? amount * 3600000 : /minute|मिनट/.test(unit) ? amount * 60000 : amount * 1000;
    const timerId = setTimeout(() => { timers.delete(timerId); showToast(langText('Timer finished', 'टाइमर पूरा हो गया', 'Timer complete ho gaya')); say(langText('Your timer is finished.', 'आपका टाइमर पूरा हो गया है।', 'Aapka timer complete ho gaya hai.')); }, ms); timers.add(timerId); say(langText(`Timer set for ${amount} ${unit}.`, `${amount} ${unit} का टाइमर लगा दिया।`, `${amount} ${unit} ka timer set hai.`)); return;
  }
  if (/\b(search|सर्च|खोजो|ढूंढो|dhundo|search karo)\b/i.test(text)) {
    const query = extractAfter(raw, ['search', 'सर्च', 'खोजो', 'ढूंढो', 'dhundo', 'search karo']) || raw;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, '_blank', 'noopener'); say(langText(`Searching for ${query}.`, `${query} के लिए सर्च कर रहा हूँ।`, `${query} search kar raha hoon.`)); return;
  }
  if (/^(time|समय|टाइम|kitne baje|date|तारीख)/i.test(text)) { say(new Date().toLocaleString(languageSelect.value === 'en-IN' ? 'en-IN' : 'hi-IN', { dateStyle: 'full', timeStyle: 'short' })); return; }
  say(langText('I did not understand that. Try “help” to see commands.', 'मैं समझ नहीं पाया। कमांड देखने के लिए “मदद” लिखें।', 'Samajh nahi aaya. Commands ke liye “help” likho.'));
}

document.querySelector('#sendBtn').addEventListener('click', () => { runCommand(input.value); input.value = ''; input.focus(); });
input.addEventListener('keydown', event => { if (event.key === 'Enter') document.querySelector('#sendBtn').click(); });
languageSelect.addEventListener('change', () => { const label = languageSelect.options[languageSelect.selectedIndex].text; languageLabel.textContent = label; input.placeholder = languageSelect.value === 'hi-IN' ? 'कोशिश करें: टास्क दूध खरीदना / 25 * 4' : languageSelect.value === 'hinglish' ? 'Try: task add karo / note meeting 5 baje' : 'Try: add task buy milk / calculate 25 * 4'; });
document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => { const tool = button.dataset.tool; input.value = tool === 'calculator' ? 'calculate ' : tool === 'timer' ? 'timer 5 minutes' : tool === 'notes' ? 'list notes' : 'list tasks'; input.focus(); }));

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

function updateClock() { document.querySelector('#clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }
saveState(); updateClock(); setInterval(updateClock, 30000);
