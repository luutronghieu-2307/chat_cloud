'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  deleteDriveFile,
  DriveHttpError,
  revokeCachedMediaUrl,
} from '@/features/drive-storage';
import {
  deleteMessageRecord,
  fetchMessages,
  insertMessage,
  subscribeToMessages,
} from './chat.api';
import { CHAT_ERRORS } from './chat.config';
import type {
  ChatMessage,
  UseChatMessagesParams,
  UseChatMessagesResult,
} from './chat.model';
import { useChatUploadQueue } from './chat.upload.hook';

/**
 * Coordinates realtime chat messages, parallel Google Drive file uploads,
 * and synchronized Drive + Supabase message deletion.
 */
export function useChatMessages({
  user,
  getValidGoogleToken,
  driveFolderId,
  remainingQuotaBytes,
  onFolderResolved,
  onStorageChanged,
  searchKeyword,
}: UseChatMessagesParams): UseChatMessagesResult {
  const userId = user?.id ?? null;
  const queryKey = userId ? `${userId}:${searchKeyword}` : null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);

  useEffect(() => {
    if (!userId || !queryKey) {
      return;
    }

    let active = true;
    const load = async () => {
      try {
        const rows = await fetchMessages(searchKeyword);
        if (active) {
          setMessages(rows);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : CHAT_ERRORS.loadMessages);
        }
      } finally {
        if (active) {
          setLoadedKey(queryKey);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [queryKey, searchKeyword, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    return subscribeToMessages({
      onInsert: (incoming) => {
        setMessages((prev) =>
          prev.some((item) => item.id === incoming.id) ? prev : [...prev, incoming]
        );
      },
      onUpdate: (updated) => {
        setMessages((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      },
      onDelete: (deletedId) => {
        setMessages((prev) => prev.filter((item) => item.id !== deletedId));
      },
      onStatusChange: setRealtimeConnected,
    });
  }, [userId]);

  const appendSavedMessage = useCallback((saved: ChatMessage) => {
    setMessages((prev) =>
      prev.some((item) => item.id === saved.id) ? prev : [...prev, saved]
    );
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const { uploads, sendFiles, cancelUpload } = useChatUploadQueue({
    userId,
    getValidGoogleToken,
    driveFolderId,
    remainingQuotaBytes,
    onFolderResolved,
    onMessageSaved: appendSavedMessage,
    onUploadComplete: onStorageChanged,
    onError: setError,
    onClearError: clearError,
  });

  const sendTextMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!userId || !trimmed) {
        return;
      }
      setError(null);
      try {
        const created = await insertMessage({
          user_id: userId,
          content: trimmed,
          message_type: 'text',
        });
        appendSavedMessage(created);
      } catch (err) {
        setError(err instanceof Error ? err.message : CHAT_ERRORS.sendMessage);
      }
    },
    [appendSavedMessage, userId]
  );

  const deleteMessage = useCallback(
    async (message: ChatMessage) => {
      setError(null);
      try {
        if (message.drive_file_id) {
          const token = await getValidGoogleToken(false);
          try {
            await deleteDriveFile(message.drive_file_id, token);
          } catch (err) {
            if (err instanceof DriveHttpError && err.status === 401) {
              const refreshedToken = await getValidGoogleToken(true);
              await deleteDriveFile(message.drive_file_id, refreshedToken);
            } else {
              throw err;
            }
          }
          revokeCachedMediaUrl(message.drive_file_id);
        }
        await deleteMessageRecord(message.id);
        setMessages((prev) => prev.filter((item) => item.id !== message.id));
        if (message.drive_file_id) {
          onStorageChanged?.();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : CHAT_ERRORS.deleteMessage);
      }
    },
    [getValidGoogleToken, onStorageChanged]
  );

  return {
    messages: userId ? messages : [],
    loading: Boolean(queryKey && loadedKey !== queryKey),
    error,
    realtimeConnected: userId ? realtimeConnected : false,
    uploads,
    sendTextMessage,
    sendFiles,
    cancelUpload,
    deleteMessage,
    clearError,
  };
}
