import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/config/supabase.config';
import {
  deleteMessageRecord,
  fetchMessages,
  insertMessage,
  subscribeToMessages,
} from '@/features/chat/chat.api';
import type { ChatMessage } from '@/features/chat/chat.model';

const MSG_1: ChatMessage = {
  id: 'm1',
  user_id: 'u1',
  content: 'First',
  message_type: 'text',
  drive_file_id: null,
  file_name: null,
  file_mime_type: null,
  file_size: null,
  created_at: '2026-12-04T08:00:00Z',
};

const MSG_2: ChatMessage = {
  ...MSG_1,
  id: 'm2',
  content: 'Second',
  created_at: '2026-12-04T09:00:00Z',
};

describe('chat.api', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches messages chronologically and applies sanitized keyword filter', async () => {
    const limitMock = vi.fn().mockResolvedValue({ data: [MSG_2, MSG_1], error: null });
    const orMock = vi.fn().mockReturnValue({ limit: limitMock });
    const orderMock = vi.fn().mockReturnValue({ limit: limitMock, or: orMock });

    vi.spyOn(supabase, 'from').mockReturnValue({
      select: vi.fn().mockReturnValue({ order: orderMock }),
    } as never);

    const all = await fetchMessages();
    expect(all.map((m) => m.id)).toEqual(['m1', 'm2']);

    await fetchMessages('  zip, (test)  ');
    expect(orMock).toHaveBeenCalledWith(
      'content.ilike.%zip test%,file_name.ilike.%zip test%'
    );

    limitMock.mockResolvedValueOnce({ data: null, error: { message: 'DB fail' } });
    await expect(fetchMessages()).rejects.toThrow('DB fail');
  });

  it('inserts and deletes message records cleanly', async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: MSG_1, error: null });
    const eqMock = vi.fn().mockResolvedValue({ error: null });

    vi.spyOn(supabase, 'from').mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ single: singleMock }),
      }),
      delete: vi.fn().mockReturnValue({ eq: eqMock }),
    } as never);

    await expect(
      insertMessage({ user_id: 'u1', content: 'First', message_type: 'text' })
    ).resolves.toEqual(MSG_1);

    await expect(deleteMessageRecord('m1')).resolves.toBeUndefined();
    expect(eqMock).toHaveBeenCalledWith('id', 'm1');

    singleMock.mockResolvedValueOnce({ data: null, error: { message: 'Insert err' } });
    await expect(
      insertMessage({ user_id: 'u1', content: 'x', message_type: 'text' })
    ).rejects.toThrow('Insert err');

    eqMock.mockResolvedValueOnce({ error: { message: 'Delete err' } });
    await expect(deleteMessageRecord('m1')).rejects.toThrow('Delete err');
  });

  it('subscribes to postgres_changes, dispatches events, and cleans up channel', () => {
    let changeCb: ((payload: Record<string, unknown>) => void) | undefined;
    let statusCb: ((status: string) => void) | undefined;

    const unsubscribeMock = vi.fn().mockResolvedValue('ok');
    const channelObj = {
      on: vi.fn((_type, _filter, cb) => {
        changeCb = cb;
        return channelObj;
      }),
      subscribe: vi.fn((cb) => {
        statusCb = cb;
        return channelObj;
      }),
      unsubscribe: unsubscribeMock,
    };

    vi.spyOn(supabase, 'channel').mockReturnValue(channelObj as never);
    const removeSpy = vi.spyOn(supabase, 'removeChannel').mockResolvedValue('ok' as never);

    const onInsert = vi.fn();
    const onUpdate = vi.fn();
    const onDelete = vi.fn();
    const onStatusChange = vi.fn();

    const cleanup = subscribeToMessages({
      onInsert,
      onUpdate,
      onDelete,
      onStatusChange,
    });

    statusCb?.('SUBSCRIBED');
    expect(onStatusChange).toHaveBeenCalledWith(true);

    changeCb?.({ eventType: 'INSERT', new: MSG_1 });
    changeCb?.({ eventType: 'UPDATE', new: MSG_2 });
    changeCb?.({ eventType: 'DELETE', old: { id: 'm1' } });

    expect(onInsert).toHaveBeenCalledWith(MSG_1);
    expect(onUpdate).toHaveBeenCalledWith(MSG_2);
    expect(onDelete).toHaveBeenCalledWith('m1');

    cleanup();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });
});

