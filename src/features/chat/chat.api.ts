import { supabase } from '@/config/supabase.config';
import { sanitizeSearchKeyword } from '@/utils/ut_file';
import {
  CHAT_CHANNEL_NAME,
  CHAT_ERRORS,
  MESSAGES_PAGE_LIMIT,
  MESSAGES_TABLE,
  SEARCH_RESULTS_LIMIT,
} from './chat.config';
import type {
  ChatMessage,
  NewMessagePayload,
  RealtimeHandlers,
} from './chat.model';

/**
 * Fetches messages ordered chronologically (oldest -> newest) with optional keyword search.
 */
export async function fetchMessages(keyword = ''): Promise<ChatMessage[]> {
  const cleanKeyword = sanitizeSearchKeyword(keyword);
  let query = supabase
    .from(MESSAGES_TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (cleanKeyword) {
    query = query
      .or(`content.ilike.%${cleanKeyword}%,file_name.ilike.%${cleanKeyword}%`)
      .limit(SEARCH_RESULTS_LIMIT);
  } else {
    query = query.limit(MESSAGES_PAGE_LIMIT);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || CHAT_ERRORS.loadMessages);
  }

  const rows = (data ?? []) as ChatMessage[];
  return rows.reverse();
}

/**
 * Inserts a new message row into public.messages and returns the saved record.
 */
export async function insertMessage(
  payload: NewMessagePayload
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from(MESSAGES_TABLE)
    .insert(payload)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || CHAT_ERRORS.sendMessage);
  }

  return data as ChatMessage;
}

/**
 * Deletes a message record from public.messages by ID.
 */
export async function deleteMessageRecord(messageId: string): Promise<void> {
  const { error } = await supabase
    .from(MESSAGES_TABLE)
    .delete()
    .eq('id', messageId);

  if (error) {
    throw new Error(error.message || CHAT_ERRORS.deleteMessage);
  }
}

/**
 * Subscribes to Supabase Realtime postgres_changes events on public.messages.
 */
export function subscribeToMessages(handlers: RealtimeHandlers): () => void {
  const channel = supabase
    .channel(CHAT_CHANNEL_NAME)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: MESSAGES_TABLE },
      (payload) => {
        if (payload.eventType === 'INSERT' && payload.new) {
          handlers.onInsert(payload.new as ChatMessage);
        } else if (payload.eventType === 'UPDATE' && payload.new) {
          handlers.onUpdate(payload.new as ChatMessage);
        } else if (payload.eventType === 'DELETE' && payload.old) {
          const oldRow = payload.old as { id?: string };
          if (oldRow.id) {
            handlers.onDelete(oldRow.id);
          }
        }
      }
    )
    .subscribe((status) => {
      handlers.onStatusChange?.(status === 'SUBSCRIBED');
    });

  return () => {
    void channel.unsubscribe();
    void supabase.removeChannel(channel);
  };
}

