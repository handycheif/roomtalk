import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { api } from '../api.js';
import { Avatar, RoleBadge } from './RoleBadge.jsx';

export default function PmDrawer({ socket, user, peer, onSelectPeer, onClose }) {
  const [threads, setThreads] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    api('/api/pm')
      .then((d) => setThreads(d.threads || []))
      .catch(() => {});
  }, [peer?.id]);

  useEffect(() => {
    if (!peer) return;
    api(`/api/pm/${peer.id}`)
      .then((d) => setMessages(d.messages || []))
      .catch(() => {});
  }, [peer?.id]);

  useEffect(() => {
    if (!socket) return;
    const onPm = (msg) => {
      if (
        peer &&
        ((msg.fromId === peer.id && msg.toId === user.id) ||
          (msg.fromId === user.id && msg.toId === peer.id))
      ) {
        setMessages((prev) => [...prev, msg]);
      }
      api('/api/pm')
        .then((d) => setThreads(d.threads || []))
        .catch(() => {});
    };
    socket.on('pm:message', onPm);
    return () => socket.off('pm:message', onPm);
  }, [socket, peer, user.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function send(e) {
    e.preventDefault();
    if (!peer || !text.trim()) return;
    socket.emit('pm:send', { toUserId: peer.id, text });
    setText('');
  }

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-brand-600" />
          <h3 className="text-sm font-extrabold">
            {peer ? `Whisper: ${peer.displayName}` : 'Private Whispers'}
          </h3>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
          <X className="w-4 h-4" />
        </button>
      </div>

      {!peer ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {threads.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">
              Click any user in a room and press <strong>Whisper</strong> to start a private chat!
            </p>
          ) : (
            threads.map((t) => (
              <button
                key={t.peer.id}
                onClick={() => onSelectPeer(t.peer)}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Avatar name={t.peer.displayName} color={t.peer.avatarColor} size="sm" online={t.peer.online} role={t.peer.role} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold truncate">{t.peer.displayName}</span>
                    <RoleBadge role={t.peer.role} size="xs" />
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{t.lastMessage.text}</p>
                </div>
              </button>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
            <button onClick={() => onSelectPeer(null)} className="text-[11px] font-bold text-brand-600">
              ← Back to conversations
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {messages.map((m) => {
              const mine = m.fromId === user.id;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] px-3 py-2 rounded-2xl text-xs ${
                      mine
                        ? 'bg-brand-600 text-white rounded-br-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <p>{m.text}</p>
                    <p className={`text-[9px] mt-0.5 ${mine ? 'text-blue-200' : 'text-slate-400'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Whisper to ${peer.displayName}...`}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button type="submit" className="px-3 py-2 rounded-xl bg-brand-600 text-white">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
