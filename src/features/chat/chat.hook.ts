'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  deleteDriveFile,
  DriveHttpError,
  findOrCreateAppFolder,
  uploadFileToDrive,
} from '@/features/drive-storage';
import { classifyMessageType } from '@/utils/ut_file';
import {
  deleteMessageRecord,
  fetchMessages,
  insertMessage,
  subscribeToMessages,
} from './chat.api';
import { CHAT_ERRORS } from './chat.config';
import type {
  ChatMessage,
  UploadProgressItem,
  UseChatMessagesParams,
  UseChatMessagesResult,
} from './chat.model';

/**
 * Coordinates realtime chat messages, Resumable Google Drive file uploads,
 * and synchronized Drive + Supabase message deletion.
 */
export function useChatMessages({
  user,
  getValidGoogleToken,
  driveFolderId,
  onFolderResolved,
  searchKeyword,
}: UseChatMessagesParams): UseChatMessagesResult {
  const userId = user?.id ?? null;
  const queryKey = userId ? `${userId}:${searchKeyword}` : null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);
  const [uploads, setUploads] = useState<UploadProgressItem[]>([]);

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
        setMessages((prev) =>
          prev.some((item) => item.id === created.id) ? prev : [...prev, created]
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : CHAT_ERRORS.sendMessage);
      }
    },
    [userId]
  );

  const sendFiles = useCallback(
    async (files: File[], caption?: string) => {
      if (!userId || files.length === 0) {
        return;
      }
      setError(null);

      const uploadSingleFile = async (file: File, index: number) => {
        const tempId = `${Date.now()}-${index}-${file.name}`;
        setUploads((prev) => [
          ...prev,
          { tempId, fileName: file.name, fileSize: file.size, percent: 0, status: 'uploading' },
        ]);

        const updateUpload = (patch: Partial<UploadProgressItem>) => {
          setUploads((prev) =>
            prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
          );
        };

        const runUploadWithToken = async (forceRefresh: boolean) => {
          const token = await getValidGoogleToken(forceRefresh);
          const resolvedFolderId = await findOrCreateAppFolder(token, driveFolderId);
          if (resolvedFolderId !== driveFolderId) {
            await onFolderResolved(resolvedFolderId);
          }
          return uploadFileToDrive(file, token, resolvedFolderId, (percent) => {
            updateUpload({ percent });
          });
        };

        try {
          let uploaded;
          try {
            uploaded = await runUploadWithToken(false);
          } catch (err) {
            if (err instanceof DriveHttpError && err.status === 401) {
              uploaded = await runUploadWithToken(true);
            } else {
              throw err;
            }
          }

          const note = index === 0 && caption?.trim() ? caption.trim() : null;
          const saved = await insertMessage({
            user_id: userId,
            content: note,
            message_type: classifyMessageType(uploaded.mimeType, uploaded.name),
            drive_file_id: uploaded.id,
            file_name: uploaded.name,
            file_mime_type: uploaded.mimeType,
            file_size: uploaded.size,
          });

          setMessages((prev) =>
            prev.some((item) => item.id === saved.id) ? prev : [...prev, saved]
          );
          updateUpload({ percent: 100, status: 'done' });
          setUploads((prev) => prev.filter((item) => item.tempId !== tempId));
        } catch (err) {
          const message = err instanceof Error ? err.message : CHAT_ERRORS.uploadFile;
          updateUpload({ status: 'error', error: message });
          setError(message);
        }
      };

      for (let i = 0; i < files.length; i += 1) {
        await uploadSingleFile(files[i], i);
      }
    },
    [driveFolderId, getValidGoogleToken, onFolderResolved, userId]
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
        }
        await deleteMessageRecord(message.id);
        setMessages((prev) => prev.filter((item) => item.id !== message.id));
      } catch (err) {
        setError(err instanceof Error ? err.message : CHAT_ERRORS.deleteMessage);
      }
    },
    [getValidGoogleToken]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    messages: userId ? messages : [],
    loading: Boolean(queryKey && loadedKey !== queryKey),
    error,
    realtimeConnected: userId ? realtimeConnected : false,
    uploads,
    sendTextMessage,
    sendFiles,
    deleteMessage,
    clearError,
  };
}
