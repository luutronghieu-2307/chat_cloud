'use client';

import { Paperclip, Send, X } from 'lucide-react';
import {
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { formatFileSize } from '@/utils/ut_file';
import { CHAT_LABELS } from './chat.config';
import type { ChatInputProps } from './chat.model';

/**
 * Sticky composer bar supporting text input, file picker, and clipboard image paste (Ctrl+V).
 */
export function ChatInput({
  disabled,
  onSendText,
  onSendFiles,
}: ChatInputProps) {
  const [text, setText] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [sendingText, setSendingText] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 0) {
      setQueuedFiles((prev) => [...prev, ...selected]);
    }
    event.target.value = '';
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(event.clipboardData?.items ?? []);
    const pastedFiles = items
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);

    if (pastedFiles.length > 0) {
      event.preventDefault();
      setQueuedFiles((prev) => [...prev, ...pastedFiles]);
    }
  };

  const removeQueuedFile = (indexToRemove: number) => {
    setQueuedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async () => {
    if (disabled) {
      return;
    }
    const trimmed = text.trim();
    if (!trimmed && queuedFiles.length === 0) {
      return;
    }

    if (queuedFiles.length > 0) {
      const filesToSend = [...queuedFiles];
      setQueuedFiles([]);
      setText('');
      void onSendFiles(filesToSend, trimmed || undefined);
      return;
    }

    if (sendingText) {
      return;
    }

    setSendingText(true);
    setText('');
    try {
      await onSendText(trimmed);
    } finally {
      setSendingText(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const canSend =
    !disabled && (queuedFiles.length > 0 || (!sendingText && text.trim().length > 0));

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-900">
      {queuedFiles.length > 0 ? (
        <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-1.5">
          {queuedFiles.map((file, idx) => (
            <span
              key={`${file.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200"
            >
              <span className="max-w-44 truncate font-medium">{file.name}</span>
              <span className="text-[10px] opacity-75">({formatFileSize(file.size)})</span>
              <button
                type="button"
                onClick={() => removeQueuedFile(idx)}
                aria-label={`Bỏ file ${file.name}`}
                className="rounded-full p-0.5 hover:bg-blue-200/70 dark:hover:bg-blue-800"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="mx-auto flex max-w-3xl items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileChange}
          className="hidden"
          aria-label="Chọn file đính kèm"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          aria-label="Đính kèm ảnh, video hoặc file"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-blue-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <Paperclip className="h-5 w-5" />
        </button>

        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={CHAT_LABELS.inputPlaceholder}
          aria-label="Ô nhập tin nhắn"
          className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
        />

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={!canSend}
          aria-label="Gửi tin nhắn"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

