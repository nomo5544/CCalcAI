import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SupportTicket } from '../types';

interface SupportTabProps {
  darkMode: boolean;
  supportTickets: SupportTicket[];
  onAddTicket: (subject: string, message: string) => void;
}

const FAQ_ITEMS = [
  {
    q: 'Як встановити додаток на телефон (PWA)?',
    a: "Натисніть кнопку 'Встановити' або 'Додаток (PWA)' у верхній панелі. На Android Chrome оберіть 'Встановити додаток', а на iPhone Safari — 'Поділитися' → 'На початковий екран'.",
  },
  {
    q: 'Як працює сканер штрих-кодів без інтернету?',
    a: 'Базові продукти та готові страви знаходяться в офлайн-базі миттєво, а за наявності інтернету додатково підтягуються дані з міжнародної бази OpenFoodFacts. Вагу порції можна змінити перед додаванням.',
  },
  {
    q: 'Як розраховується норма калорій і БЖВ?',
    a: 'Використовується наукова формула Міффліна–Сан-Жеора з урахуванням статі, віку, зросту, поточної ваги, рівня активності та вашої мети.',
  },
];

const SupportTab: React.FC<SupportTabProps> = ({ darkMode, supportTickets, onAddTicket }) => {
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl mx-auto">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-extrabold tracking-tight">Підтримка користувачів</h2>
        <p className="text-slate-400 text-sm">Відповіді на часті питання та звернення до служби підтримки.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div
          className={`p-6 rounded-3xl border shadow-xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <h3 className="font-bold text-lg">Часті запитання (FAQ)</h3>
          {FAQ_ITEMS.map((faq, i) => (
            <div
              key={i}
              className={`p-4 rounded-2xl border ${
                darkMode ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <h4 className="font-bold text-sm mb-1">{faq.q}</h4>
              <p className="text-xs text-slate-400 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>

        <div
          className={`p-6 rounded-3xl border shadow-xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <h3 className="font-bold text-lg">Написати в підтримку</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSubject.trim() || !newMessage.trim()) return;
              onAddTicket(newSubject.trim(), newMessage.trim());
              setNewSubject('');
              setNewMessage('');
            }}
            className="space-y-3"
          >
            <input
              type="text"
              placeholder="Тема запиту"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            <textarea
              rows={3}
              placeholder="Опишіть ваше питання..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl border text-sm ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
            >
              Надіслати звернення
            </button>
          </form>

          <div className="pt-2 space-y-2">
            <span className="text-xs font-semibold text-slate-400">Ваші звернення:</span>
            {supportTickets.map((t) => (
              <div
                key={t.id}
                className={`p-3 rounded-xl border text-xs flex justify-between items-center ${
                  darkMode ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <p className="font-bold">{t.subject}</p>
                  <p className="text-slate-400">{t.date}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {t.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SupportTab;
