import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  MessageSquare,
  BookOpen,
  Download,
  Plus,
  Trash2,
  RefreshCw,
  Smile,
  Layers,
  Volume2,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Copy,
  ArrowUp,
  ArrowDown,
  Upload,
  X
} from 'lucide-react';
import { cn } from './lib/utils';
import {
  Language,
  DialogueEntry,
  VocabularyEntry,
  DisplayMode,
  LANGUAGES
} from './types';

const STORAGE_KEY = 'dialogue-creator-manual-v1';

type SavedState = {
  language: Language;
  topic: string;
  entries: DialogueEntry[];
  vocabulary: VocabularyEntry[];
};

const makeId = () => Math.random().toString(36).substring(2, 11);

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const normalizeAnswer = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[，。！？、,.!?;；:："'“”‘’()（）[\]]/g, '')
    .replace(/\s+/g, ' ');

function loadSavedState(): SavedState {
  const fallback: SavedState = {
    language: 'Chinese',
    topic: '',
    entries: [],
    vocabulary: []
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return {
      language: LANGUAGES.some(l => l.value === parsed.language)
        ? (parsed.language as Language)
        : 'Chinese',
      topic: typeof parsed.topic === 'string' ? parsed.topic : '',
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : []
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [saved] = useState<SavedState>(loadSavedState);
  const [language, setLanguage] = useState<Language>(saved.language);
  const [topic, setTopic] = useState(saved.topic);
  const [entries, setEntries] = useState<DialogueEntry[]>(saved.entries);
  const [vocabulary, setVocabulary] = useState<VocabularyEntry[]>(saved.vocabulary);
  const [mode, setMode] = useState<DisplayMode>('chat');
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<'correct' | 'wrong' | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ language, topic, entries, vocabulary })
      );
    } catch {
      // Salvataggio locale non disponibile: editor resta utilizzabile.
    }
  }, [language, topic, entries, vocabulary]);

  const quizEntries = useMemo(
    () => entries.filter(e => e.text.trim() && e.translation.trim()),
    [entries]
  );

  const addEntry = () => {
    const last = entries[entries.length - 1];
    const side = last?.side === 'left' ? 'right' : 'left';
    setEntries([
      ...entries,
      {
        id: makeId(),
        speaker: side === 'left' ? 'Character A' : 'Character B',
        text: '',
        translation: '',
        pronunciation: '',
        side
      }
    ]);
  };

  const removeEntry = (id: string) => {
    setEntries(entries.filter(e => e.id !== id));
  };

  const updateEntry = (id: string, updates: Partial<DialogueEntry>) => {
    setEntries(entries.map(e => (e.id === id ? { ...e, ...updates } : e)));
  };

  const duplicateEntry = (index: number) => {
    const copy = { ...entries[index], id: makeId() };
    setEntries([
      ...entries.slice(0, index + 1),
      copy,
      ...entries.slice(index + 1)
    ]);
  };

  const moveEntry = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    [next[index], next[target]] = [next[target], next[index]];
    setEntries(next);
  };

  const parseImport = (): DialogueEntry[] => {
    return importText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const separator = line.includes('\t')
          ? '\t'
          : line.includes(';')
            ? ';'
            : line.includes('|')
              ? '|'
              : null;
        const parts = separator
          ? line.split(separator).map(p => p.trim())
          : [line];
        const side: 'left' | 'right' = index % 2 === 0 ? 'left' : 'right';

        if (parts.length >= 4) {
          return {
            id: makeId(),
            speaker: parts[0] || (side === 'left' ? 'Character A' : 'Character B'),
            text: parts[1] || '',
            translation: parts[2] || '',
            pronunciation: parts.slice(3).join(' ') || '',
            side
          };
        }
        if (parts.length === 3) {
          return {
            id: makeId(),
            speaker: side === 'left' ? 'Character A' : 'Character B',
            text: parts[0],
            translation: parts[1],
            pronunciation: parts[2],
            side
          };
        }
        if (parts.length === 2) {
          return {
            id: makeId(),
            speaker: side === 'left' ? 'Character A' : 'Character B',
            text: parts[0],
            translation: parts[1],
            pronunciation: '',
            side
          };
        }
        return {
          id: makeId(),
          speaker: side === 'left' ? 'Character A' : 'Character B',
          text: parts[0],
          translation: '',
          pronunciation: '',
          side
        };
      })
      .filter(e => e.text || e.translation);
  };

  const importEntries = (replace: boolean) => {
    const imported = parseImport();
    if (imported.length === 0) {
      setNotice('Nessuna riga da importare. Incolla una battuta per riga.');
      return;
    }
    setEntries(replace ? imported : [...entries, ...imported]);
    setImportText('');
    setShowImport(false);
    setNotice(`${imported.length} righe importate e salvate in questo browser.`);
  };

  const addVocabulary = () => {
    setVocabulary([
      ...vocabulary,
      { id: makeId(), word: '', translation: '', pronunciation: '' }
    ]);
  };

  const updateVocabulary = (id: string, updates: Partial<VocabularyEntry>) => {
    setVocabulary(
      vocabulary.map(v => (v.id === id ? { ...v, ...updates } : v))
    );
  };

  const clearAll = () => {
    if (!window.confirm('Cancellare dialogo e vocaboli salvati in questo browser?')) return;
    setEntries([]);
    setVocabulary([]);
    setTopic('');
    setQuizFeedback(null);
    setQuizAnswer('');
    setQuizScore(0);
  };

  const speak = (text: string) => {
    if (!text.trim() || !window.speechSynthesis) return;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = LANGUAGES.find(l => l.value === language)?.code || 'en';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  };

  const startQuiz = () => {
    if (quizEntries.length === 0) {
      setNotice('Per il quiz servono righe con testo originale e traduzione.');
      return;
    }
    setQuizIndex(Math.floor(Math.random() * quizEntries.length));
    setQuizFeedback(null);
    setQuizAnswer('');
    setMode('quiz');
  };

  const checkAnswer = () => {
    const current = quizEntries[quizIndex];
    if (!current || !quizAnswer.trim() || quizFeedback) return;
    if (normalizeAnswer(quizAnswer) === normalizeAnswer(current.text)) {
      setQuizFeedback('correct');
      setQuizScore(s => s + 1);
    } else {
      setQuizFeedback('wrong');
    }
  };

  const exportToHtml = () => {
    const langCode = LANGUAGES.find(l => l.value === language)?.code || 'en';
    const cleanEntries = entries.filter(e => e.text.trim() || e.translation.trim());
    const cleanVocabulary = vocabulary.filter(v => v.word.trim() || v.translation.trim());
    const htmlContent = `<!DOCTYPE html>
<html lang="${langCode}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(topic || 'Polyglot Dialogue')}</title>
<style>
body{font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#e5ddd5;margin:0;padding:20px;min-height:100vh}
.container{max-width:500px;margin:0 auto;display:flex;flex-direction:column;gap:8px}
.bubble{max-width:85%;padding:8px 12px;border-radius:8px;font-size:15px;line-height:1.4;box-shadow:0 1px .5px rgba(0,0,0,.13)}
.left{align-self:flex-start;background:#fff;border-top-left-radius:0}
.right{align-self:flex-end;background:#dcf8c6;border-top-right-radius:0}
.speaker{font-size:11px;font-weight:700;margin-bottom:2px;color:#075e54}
.pron{font-size:11px;color:#555;font-style:italic;margin-top:2px}
.trans{font-size:12px;color:#666;border-top:1px solid rgba(0,0,0,.05);margin-top:4px;padding-top:4px}
.header{background:#075e54;color:white;padding:10px 16px;border-radius:8px 8px 0 0;display:flex;align-items:center;gap:12px}
.tabs{background:#075e54;display:flex;padding:0 16px 8px;border-radius:0 0 8px 8px;margin-bottom:12px;gap:10px}
.tab{font-size:12px;font-weight:700;text-transform:uppercase;color:rgba(255,255,255,.65);padding:4px 8px;cursor:pointer;border-bottom:2px solid transparent;background:none;border-top:0;border-left:0;border-right:0}
.tab.active{color:white;border-bottom-color:white}
.vocab,.quiz{background:white;margin-top:24px;padding:20px;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.1)}
.audio{cursor:pointer;background:none;border:none;color:#2563eb;font-size:16px}
.hidden{display:none}
.quiz{text-align:center}
.quiz input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px}
.quiz button{margin-top:12px;background:#2563eb;color:white;padding:10px 24px;border-radius:24px;font-weight:bold;border:none;cursor:pointer}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{padding:8px;text-align:left;border-bottom:1px solid #e5e7eb}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div style="width:36px;height:36px;border-radius:50%;background:#128c7e;display:flex;align-items:center;justify-content:center;font-weight:bold">P</div>
    <div><div style="font-weight:700;font-size:16px">${escapeHtml(topic || `Polyglot: ${language}`)}</div>
    <div style="font-size:11px;opacity:.8">Dialogo manuale</div></div>
  </div>
  <div class="tabs">
    <button id="tab-chat" class="tab active" onclick="setMode('chat')">Chat</button>
    <button id="tab-quiz" class="tab" onclick="setMode('quiz')">Quiz</button>
  </div>
  <div id="chat-view">
    ${cleanEntries.map(e => `
    <div class="bubble ${e.side === 'left' ? 'left' : 'right'}">
      <div class="speaker">${escapeHtml(e.speaker)}</div>
      <div><strong>${escapeHtml(e.text)}</strong>
      <button class="audio" onclick="speakById('${e.id}')" aria-label="Ascolta">🔊</button></div>
      ${e.pronunciation ? `<div class="pron">${escapeHtml(e.pronunciation)}</div>` : ''}
      <div class="trans">${escapeHtml(e.translation)}</div>
    </div>`).join('')}
    ${cleanVocabulary.length ? `
    <div class="vocab"><h2 style="color:#075e54">Vocaboli</h2>
      <table><thead><tr><th>${escapeHtml(language)}</th><th>Pronuncia</th><th>Italiano</th></tr></thead>
      <tbody>${cleanVocabulary.map(v => `<tr><td><strong>${escapeHtml(v.word)}</strong></td><td>${escapeHtml(v.pronunciation || '-')}</td><td>${escapeHtml(v.translation)}</td></tr>`).join('')}</tbody></table>
    </div>` : ''}
  </div>
  <div id="quiz-view" class="hidden">
    <div class="quiz">
      <p style="font-size:11px;font-weight:bold;color:#666;text-transform:uppercase">Traduci questa frase</p>
      <h3 id="quiz-question">-</h3>
      <input id="quiz-answer" placeholder="Scrivi la risposta..." autocomplete="off">
      <br><button id="quiz-check" onclick="checkAnswer()">Controlla</button>
      <p id="quiz-feedback"></p>
      <button id="quiz-next" class="hidden" onclick="nextQuestion()">Prossimo</button>
      <p id="quiz-score"></p>
    </div>
  </div>
</div>
<script>
const entries = ${JSON.stringify(cleanEntries).replace(/</g, '\\u003c')};
let currentIndex = 0;
let score = 0;
let checked = false;
function speak(text){if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang=${JSON.stringify(langCode)};window.speechSynthesis.cancel();window.speechSynthesis.speak(u)}
function speakById(id){const e=entries.find(x=>x.id===id);if(e)speak(e.text)}
function setMode(mode){
  document.getElementById('chat-view').classList.toggle('hidden',mode!=='chat');
  document.getElementById('quiz-view').classList.toggle('hidden',mode!=='quiz');
  document.getElementById('tab-chat').classList.toggle('active',mode==='chat');
  document.getElementById('tab-quiz').classList.toggle('active',mode==='quiz');
  if(mode==='quiz')startQuiz();
}
function normalize(v){return v.trim().toLowerCase().replace(/[，。！？、,.!?;；:："'“”‘’()（）[\\]]/g,'').replace(/\\s+/g,' ')}
function startQuiz(){currentIndex=0;score=0;showQuestion()}
function showQuestion(){
  const valid=entries.filter(e=>e.text.trim()&&e.translation.trim());
  const q=valid[currentIndex%valid.length];
  checked=false;
  document.getElementById('quiz-question').innerText=q?'"'+q.translation+'"':'Servono testo e traduzione.';
  document.getElementById('quiz-answer').value='';
  document.getElementById('quiz-feedback').innerText='';
  document.getElementById('quiz-next').classList.add('hidden');
  document.getElementById('quiz-check').classList.remove('hidden');
  document.getElementById('quiz-score').innerText='Punteggio: '+score;
}
function checkAnswer(){
  if(checked)return;
  const valid=entries.filter(e=>e.text.trim()&&e.translation.trim());
  const q=valid[currentIndex%valid.length];
  if(!q)return;
  const answer=document.getElementById('quiz-answer').value;
  if(!answer.trim())return;
  checked=true;
  const ok=normalize(answer)===normalize(q.text);
  if(ok)score++;
  document.getElementById('quiz-feedback').innerHTML=ok?'✅ <strong>Corretto!</strong>':'❌ La risposta era: <strong></strong>';
  if(!ok)document.querySelector('#quiz-feedback strong').innerText=q.text;
  document.getElementById('quiz-score').innerText='Punteggio: '+score;
  document.getElementById('quiz-check').classList.add('hidden');
  document.getElementById('quiz-next').classList.remove('hidden');
}
function nextQuestion(){currentIndex++;showQuestion()}
document.getElementById('quiz-answer').addEventListener('keydown',e=>{if(e.key==='Enter')checkAnswer()});
</script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dialogue_${language.toLowerCase()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-bg text-slate-50 font-sans flex flex-col">
      <header className="h-14 bg-surface border-b border-border flex items-center justify-between px-4 sm:px-6 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white shadow-lg shadow-blue-900/20">
            P
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <h1 className="font-bold text-base tracking-tight">PolyScribe</h1>
            <span className="text-[10px] font-bold text-text-dim/70 uppercase tracking-widest hidden sm:inline">
              Manuale
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-900/50 rounded-md border border-border/50 text-[10px] font-medium text-text-dim">
            <Layers size={12} />
            <span>Progetti / {topic || 'Nuovo_Dialogo'}</span>
          </div>
          <button
            onClick={exportToHtml}
            disabled={entries.length === 0}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 disabled:bg-slate-700 text-white px-4 py-1.5 rounded-md text-xs font-bold transition-all shadow-sm"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Esporta HTML</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-[220px] bg-surface border-r border-border p-4 flex-shrink-0 hidden lg:flex flex-col gap-6 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-[0.1em] text-text-dim">
                Lingue Attive
              </label>
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            </div>
            <div className="space-y-1.5">
              {LANGUAGES.map(l => (
                <button
                  key={l.value}
                  onClick={() => setLanguage(l.value)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left',
                    language === l.value
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                      : 'text-slate-400 hover:bg-slate-800/50'
                  )}
                >
                  <span className="text-base grayscale-[0.5]" aria-hidden="true">
                    {l.value === 'Chinese'
                      ? '🇨🇳'
                      : l.value === 'Korean'
                        ? '🇰🇷'
                        : l.value === 'Japanese'
                          ? '🇯🇵'
                          : l.value === 'Russian'
                            ? '🇷🇺'
                            : '🇹🇷'}
                  </span>
                  {l.value}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 mt-auto">
            <div className="p-4 border border-dashed border-slate-700 rounded-xl bg-slate-900/30 text-center">
              <p className="text-[10px] font-medium text-text-dim leading-relaxed">
                Editor manuale senza AI. Il lavoro si salva automaticamente in
                questo browser.
              </p>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-bg">
          <section className="flex-1 flex flex-col border-r border-border min-h-0">
            <div className="min-h-12 border-b border-border bg-slate-900/30 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-2">
                <MessageSquare size={14} className="text-blue-500" />
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-text-dim">
                  Editor Manuale
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowImport(!showImport)}
                  className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 text-[11px] font-bold"
                >
                  <Upload size={14} />
                  Importa
                </button>
                <button
                  onClick={addEntry}
                  className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 text-[11px] font-bold"
                >
                  <Plus size={14} />
                  Nuova Riga
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-3 bg-surface/30 p-4 rounded-xl border border-border/50">
                <input
                  type="text"
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  placeholder="Titolo dialogo (es. In hotel, Shopping...)"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-sm font-medium focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value as Language)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2.5 text-sm font-medium outline-none lg:hidden"
                  aria-label="Lingua"
                >
                  {LANGUAGES.map(l => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <p className="sm:col-span-2 text-[11px] text-text-dim">
                  Salvataggio automatico in questo browser. Nessuna AI, nessuna chiave.
                </p>
              </div>

              {notice && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-200 text-xs">
                  <span>{notice}</span>
                  <button onClick={() => setNotice(null)} aria-label="Chiudi avviso">
                    <X size={14} />
                  </button>
                </div>
              )}

              {showImport && (
                <div className="bg-surface/50 p-4 rounded-xl border border-emerald-500/30 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Importa incollando testo
                    </h3>
                    <p className="text-[11px] text-text-dim mt-1 leading-relaxed">
                      Una battuta per riga. Formato completo:
                      personaggio;testo originale;traduzione;pronuncia.
                      Vanno bene anche tab o | come separatori, oppure solo
                      testo originale;traduzione;pronuncia.
                    </p>
                  </div>
                  <textarea
                    value={importText}
                    onChange={e => setImportText(e.target.value)}
                    rows={7}
                    placeholder={
                      'Mei;你好！;Ciao!;Nǐ hǎo!\nLuca;你好，你怎么样？;Ciao, come stai?;Nǐ hǎo, nǐ zěnmeyàng?'
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-emerald-500 resize-y"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => importEntries(false)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 rounded-lg text-xs font-bold text-white"
                    >
                      Aggiungi righe
                    </button>
                    <button
                      onClick={() => importEntries(true)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-xs font-bold text-white"
                    >
                      Sostituisci dialogo
                    </button>
                  </div>
                </div>
              )}

              {entries.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-56 text-slate-500 gap-4 opacity-70 text-center">
                  <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center">
                    <Plus size={24} />
                  </div>
                  <p className="text-xs font-medium uppercase tracking-widest">
                    Nessuna riga: aggiungi o importa un dialogo
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {entries.map((entry, index) => (
                    <div
                      key={entry.id}
                      className={cn(
                        'group relative flex flex-col gap-2 p-4 rounded-xl border transition-all',
                        entry.side === 'left'
                          ? 'bg-slate-800/50 border-slate-700/50 mr-3 sm:mr-8'
                          : 'bg-blue-900/10 border-blue-900/30 ml-3 sm:ml-8'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            value={entry.speaker}
                            onChange={e =>
                              updateEntry(entry.id, { speaker: e.target.value })
                            }
                            className="bg-transparent border-none text-[10px] font-black uppercase text-blue-400 p-0 focus:ring-0 w-24"
                            aria-label="Personaggio"
                          />
                          <button
                            onClick={() =>
                              updateEntry(entry.id, {
                                side: entry.side === 'left' ? 'right' : 'left'
                              })
                            }
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-tighter',
                              entry.side === 'left'
                                ? 'bg-slate-700 text-slate-300'
                                : 'bg-blue-600 text-white'
                            )}
                            title="Cambia lato"
                          >
                            {entry.side === 'left' ? 'Sx' : 'Dx'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => speak(entry.text)} className="text-blue-400 hover:text-white" title="Ascolta">
                            <Volume2 size={14} />
                          </button>
                          <button onClick={() => moveEntry(index, -1)} disabled={index === 0} className="text-text-dim hover:text-white disabled:opacity-25" title="Sposta su">
                            <ArrowUp size={14} />
                          </button>
                          <button onClick={() => moveEntry(index, 1)} disabled={index === entries.length - 1} className="text-text-dim hover:text-white disabled:opacity-25" title="Sposta giù">
                            <ArrowDown size={14} />
                          </button>
                          <button onClick={() => duplicateEntry(index)} className="text-text-dim hover:text-white" title="Duplica riga">
                            <Copy size={14} />
                          </button>
                          <button onClick={() => updateEntry(entry.id, { side: entry.side === 'left' ? 'right' : 'left' })} className="text-text-dim hover:text-white" title="Cambia lato">
                            <RefreshCw size={14} />
                          </button>
                          <button onClick={() => removeEntry(entry.id)} className="text-text-dim hover:text-red-400" title="Elimina riga">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <textarea
                          value={entry.text}
                          onChange={e => updateEntry(entry.id, { text: e.target.value })}
                          rows={2}
                          className="bg-transparent border-none p-0 text-base font-bold placeholder:text-slate-600 focus:ring-0 resize-y"
                          placeholder="Testo originale..."
                        />
                        <textarea
                          value={entry.translation}
                          onChange={e =>
                            updateEntry(entry.id, { translation: e.target.value })
                          }
                          rows={2}
                          className="bg-transparent border-none p-0 text-sm font-medium text-text-dim placeholder:text-slate-600 focus:ring-0 resize-y"
                          placeholder="Traduzione..."
                        />
                      </div>
                      <input
                        value={entry.pronunciation ?? ''}
                        onChange={e =>
                          updateEntry(entry.id, { pronunciation: e.target.value })
                        }
                        className="bg-transparent border-none p-0 text-[11px] font-mono text-blue-400 italic focus:ring-0"
                        placeholder="Pronuncia fonetica..."
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-surface/30 p-4 rounded-xl border border-border/50 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Vocaboli manuali
                  </h3>
                  <button
                    onClick={addVocabulary}
                    className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 text-[11px] font-bold"
                  >
                    <Plus size={14} />
                    Vocabolo
                  </button>
                </div>
                {vocabulary.length === 0 ? (
                  <p className="text-[11px] text-text-dim">
                    Aggiungi parole chiave: compariranno in anteprima vocaboli,
                    tabella sotto ed export.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {vocabulary.map(v => (
                      <div key={v.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center">
                        <input
                          value={v.word}
                          onChange={e => updateVocabulary(v.id, { word: e.target.value })}
                          placeholder="Parola"
                          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none"
                        />
                        <input
                          value={v.pronunciation ?? ''}
                          onChange={e =>
                            updateVocabulary(v.id, { pronunciation: e.target.value })
                          }
                          placeholder="Pronuncia"
                          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none"
                        />
                        <input
                          value={v.translation}
                          onChange={e =>
                            updateVocabulary(v.id, { translation: e.target.value })
                          }
                          placeholder="Traduzione"
                          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none"
                        />
                        <button
                          onClick={() =>
                            setVocabulary(vocabulary.filter(item => item.id !== v.id))
                          }
                          className="text-text-dim hover:text-red-400 justify-self-end"
                          title="Elimina vocabolo"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {(entries.length > 0 || vocabulary.length > 0) && (
                  <button
                    onClick={clearAll}
                    className="text-[11px] font-bold text-rose-300 hover:text-rose-200"
                  >
                    Cancella tutto il salvato
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="w-full md:w-[320px] lg:w-[380px] bg-slate-900/20 flex flex-col min-h-[320px] md:min-h-0">
            <div className="h-12 border-b border-border bg-slate-900/30 px-4 sm:px-6 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <Smile size={14} className="text-blue-500" />
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-text-dim">
                  Preview
                </h2>
              </div>
              <div className="flex bg-slate-900/50 rounded-md p-0.5 border border-border/50">
                <button onClick={() => setMode('chat')} title="Chat" className={cn('p-1.5 rounded transition-all', mode === 'chat' ? 'bg-slate-700 text-white' : 'text-text-dim')}>
                  <MessageSquare size={13} />
                </button>
                <button onClick={() => setMode('comic')} title="Scheda" className={cn('p-1.5 rounded transition-all', mode === 'comic' ? 'bg-slate-700 text-white' : 'text-text-dim')}>
                  <Smile size={13} />
                </button>
                <button onClick={() => setMode('vocab')} title="Vocaboli" className={cn('p-1.5 rounded transition-all', mode === 'vocab' ? 'bg-slate-700 text-white' : 'text-text-dim')}>
                  <BookOpen size={13} />
                </button>
                <button onClick={startQuiz} title="Quiz" className={cn('p-1.5 rounded transition-all', mode === 'quiz' ? 'bg-slate-700 text-white' : 'text-text-dim')}>
                  <HelpCircle size={13} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {mode === 'chat' && (
                <div className="space-y-4">
                  {entries.map(entry => (
                    <div key={entry.id} className={cn('flex flex-col gap-1', entry.side === 'left' ? 'items-start' : 'items-end')}>
                      <div className={cn('max-w-[90%] p-3 rounded-xl shadow-sm text-xs relative group/item', entry.side === 'left' ? 'bg-slate-800 border border-border text-slate-100' : 'bg-blue-600 text-white')}>
                        <button
                          onClick={() => speak(entry.text)}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center shadow-lg"
                          title="Ascolta"
                        >
                          <Play size={10} />
                        </button>
                        <p className="text-[9px] font-black uppercase opacity-70 mb-1">{entry.speaker}</p>
                        <p className="font-bold mb-1">{entry.text}</p>
                        {entry.pronunciation && (
                          <p className={cn('opacity-80 italic text-[10px] mb-1.5', entry.side === 'left' ? 'text-blue-400' : 'text-blue-100')}>
                            {entry.pronunciation}
                          </p>
                        )}
                        <div className="h-[1px] w-full mb-1.5 bg-white opacity-20" />
                        <p className="leading-tight opacity-90">{entry.translation}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {mode === 'comic' && (
                <div className="space-y-6 pt-2">
                  {entries.map(entry => (
                    <div key={entry.id} className="relative bg-white text-slate-900 p-4 border-2 border-slate-900 shadow-[4px_4px_0px_rgba(0,0,0,0.5)]">
                      <div className="absolute top-0 left-4 -translate-y-1/2 bg-slate-900 text-white px-2 py-0.5 text-[8px] font-black uppercase tracking-tighter">
                        {entry.speaker}
                      </div>
                      <p className="text-sm font-black mb-1">{entry.text}</p>
                      <p className="text-[9px] font-bold text-blue-600 mb-2">{entry.pronunciation}</p>
                      <p className="text-[10px] font-medium italic border-t border-slate-100 pt-1.5 opacity-70">
                        {entry.translation}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {mode === 'vocab' && (
                <div className="bg-surface/50 border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-800 text-text-dim border-b border-border">
                      <tr>
                        <th className="p-2 font-bold uppercase">Vocab</th>
                        <th className="p-2 font-bold uppercase">Pron</th>
                        <th className="p-2 font-bold uppercase">Trad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {vocabulary.map(v => (
                        <tr key={v.id}>
                          <td className="p-2 font-bold text-blue-400">{v.word}</td>
                          <td className="p-2 text-slate-400 italic">{v.pronunciation}</td>
                          <td className="p-2 text-slate-300">{v.translation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {vocabulary.length === 0 && (
                    <p className="p-4 text-xs text-text-dim">
                      Nessun vocabolo manuale ancora.
                    </p>
                  )}
                </div>
              )}

              {mode === 'quiz' && quizEntries.length > 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center p-4">
                  {!quizFeedback ? (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 w-full max-w-xs">
                      <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center mx-auto">
                        <HelpCircle size={32} className="text-blue-500" />
                      </div>
                      <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">
                        Traduci questa frase
                      </h3>
                      <p className="text-xl font-bold text-white leading-tight italic">
                        “{quizEntries[quizIndex]?.translation}”
                      </p>
                      {quizEntries[quizIndex]?.pronunciation && (
                        <p className="text-xs text-blue-300 italic">
                          Pronuncia: {quizEntries[quizIndex].pronunciation}
                        </p>
                      )}
                      <input
                        value={quizAnswer}
                        onChange={e => setQuizAnswer(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') checkAnswer();
                        }}
                        placeholder="Scrivi la risposta..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-base text-white outline-none focus:ring-1 focus:ring-blue-500"
                        autoComplete="off"
                      />
                      <button
                        onClick={checkAnswer}
                        disabled={!quizAnswer.trim()}
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-xl text-sm font-bold text-white"
                      >
                        Controlla
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="space-y-5 flex flex-col items-center">
                      {quizFeedback === 'correct' ? (
                        <>
                          <CheckCircle2 size={64} className="text-emerald-500" />
                          <h3 className="text-2xl font-black text-emerald-400">ECCELLENTE!</h3>
                        </>
                      ) : (
                        <>
                          <XCircle size={64} className="text-rose-500" />
                          <h3 className="text-2xl font-black text-rose-400">QUASI...</h3>
                          <p className="text-sm text-text-dim">
                            La risposta era:{' '}
                            <span className="text-white font-bold">
                              {quizEntries[quizIndex]?.text}
                            </span>
                          </p>
                        </>
                      )}
                      <p className="text-[10px] font-bold text-text-dim uppercase tracking-widest">
                        Punteggio: {quizScore}
                      </p>
                      <button
                        onClick={startQuiz}
                        className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-full font-bold text-sm shadow-lg shadow-blue-900/40"
                      >
                        <RotateCcw size={16} />
                        Prossimo
                      </button>
                    </motion.div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <footer className="h-40 bg-surface border-t border-border px-6 py-4 flex-shrink-0 hidden md:flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BookOpen size={14} className="text-emerald-500" />
            <h3 className="text-[11px] font-bold uppercase tracking-widest">
              Database Vocaboli
            </h3>
          </div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded-full font-bold border border-emerald-500/20">
            {vocabulary.length} termini chiave
          </span>
        </div>
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-surface text-text-dim">
              <tr>
                <th className="pb-2 font-bold uppercase tracking-tight">Termine</th>
                <th className="pb-2 font-bold uppercase tracking-tight">Pronuncia</th>
                <th className="pb-2 font-bold uppercase tracking-tight">Traduzione</th>
                <th className="pb-2 font-bold uppercase tracking-tight text-right">Lingua</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {vocabulary.map(v => (
                <tr key={v.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-2.5 font-bold text-slate-100">{v.word}</td>
                  <td className="py-2.5 font-mono text-blue-400/80 italic">
                    {v.pronunciation || '-'}
                  </td>
                  <td className="py-2.5 text-text-dim">{v.translation}</td>
                  <td className="py-2.5 text-right font-mono text-[9px] text-blue-500/50">
                    {language.substring(0, 2).toUpperCase()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </footer>
    </div>
  );
}
