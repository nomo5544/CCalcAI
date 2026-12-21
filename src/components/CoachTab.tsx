import React, { useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { ChatMessage, UserProfile } from '../types';
import { AiUnavailableBanner } from './AiUnavailableBanner';

interface CoachTabProps {
  darkMode: boolean;
  profile: UserProfile;
  todayCalories: number;
  staticAiUnavailable: boolean;
  chatMessages: ChatMessage[];
  onSetChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onPostAi: <T>(endpoint: string, payload: unknown) => Promise<T>;
  onShowToast: (msg: string) => void;
}

const CoachTab: React.FC<CoachTabProps> = ({
  darkMode,
  profile,
  todayCalories,
  staticAiUnavailable,
  chatMessages,
  onSetChatMessages,
  onPostAi,
  onShowToast,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || isChatting) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    const newMsgs: ChatMessage[] = [...chatMessages, { role: 'user', content: userMsg }];
    onSetChatMessages(newMsgs);
    setIsChatting(true);

    try {
      const data = await onPostAi<{ reply: string }>('/api/coach-chat', {
        messages: newMsgs,
        userContext: { profile, todayCalories, weight: profile.weight },
      });
      onSetChatMessages([...newMsgs, { role: 'model', content: data.reply }]);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : 'Помилка запиту до ШІ';
      const message =
        raw === 'AI_UNAVAILABLE'
          ? 'Чат із ШІ зараз недоступний — скористайтесь базовими інструментами щоденника та планом раціону.'
          : raw;
      onSetChatMessages(chatMessages);
      setChatInput(userMsg);
      onShowToast('❌ ' + message);
    } finally {
      setIsChatting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto h-[75vh] flex flex-col animate-fadeIn">
      <div className="text-center space-y-1">
        <h2 className="text-3xl font-extrabold tracking-tight">ШІ Дієтолог та Тренер</h2>
        <p className="text-slate-400 text-sm">Персоналізовані поради щодо харчування, БЖВ та схуднення.</p>
      </div>

      <div
        className={`flex-1 rounded-3xl border shadow-xl flex flex-col overflow-hidden ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div
          className={`p-4 border-b flex items-center gap-3 ${
            darkMode ? 'border-slate-800 bg-slate-800/30' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white font-bold">
            🤖
          </div>
          <div>
            <h3 className="font-bold text-sm">NutriAI Coach</h3>
            <p className="text-xs text-emerald-400">Готовий допомогти</p>
          </div>
        </div>

        {staticAiUnavailable && (
          <div className="p-4 pb-0">
            <AiUnavailableBanner darkMode={darkMode} mode="coach" />
          </div>
        )}

        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {chatMessages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white rounded-br-none shadow-lg'
                    : darkMode
                      ? 'bg-slate-800 text-slate-100 rounded-bl-none border border-slate-700'
                      : 'bg-slate-100 text-slate-800 rounded-bl-none'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isChatting && (
            <div className="flex justify-start">
              <div
                className={`p-4 rounded-2xl text-sm flex items-center gap-2 ${
                  darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-500" />
                <span>Дієтолог друкує відповідь...</span>
              </div>
            </div>
          )}
        </div>

        <div
          className={`p-4 border-t flex gap-3 ${
            darkMode ? 'border-slate-800 bg-slate-800/20' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <input
            type="text"
            placeholder="Запитайте про калорії, вечерю чи тренування..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendChatMessage()}
            className={`flex-1 px-4 py-3 rounded-2xl border text-sm ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          />
          <button
            onClick={sendChatMessage}
            disabled={isChatting || !chatInput.trim()}
            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CoachTab;
