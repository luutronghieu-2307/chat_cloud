import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useActiveUploadGuards } from '@/features/chat/chat.guards.hook';

describe('useActiveUploadGuards (beforeunload + Screen Wake Lock)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prompts beforeunload only while uploads are active and cleans up listener', () => {
    const { rerender, unmount } = renderHook(
      ({ active }) => useActiveUploadGuards(active),
      { initialProps: { active: false } }
    );

    const idleEvent = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    window.dispatchEvent(idleEvent);
    expect(idleEvent.defaultPrevented).toBe(false);

    rerender({ active: true });
    const activeEvent = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    window.dispatchEvent(activeEvent);
    expect(activeEvent.defaultPrevented).toBe(true);

    rerender({ active: false });
    const afterDoneEvent = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    window.dispatchEvent(afterDoneEvent);
    expect(afterDoneEvent.defaultPrevented).toBe(false);

    rerender({ active: true });
    unmount();
    const afterUnmountEvent = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    window.dispatchEvent(afterUnmountEvent);
    expect(afterUnmountEvent.defaultPrevented).toBe(false);
  });

  it('acquires Screen Wake Lock, re-acquires on visibilitychange, and releases on idle/unmount', async () => {
    const firstSentinel = {
      released: false,
      release: vi.fn(async () => {
        firstSentinel.released = true;
      }),
    };
    const secondSentinel = {
      released: false,
      release: vi.fn(async () => {
        secondSentinel.released = true;
      }),
    };
    const requestMock = vi
      .fn()
      .mockResolvedValueOnce(firstSentinel)
      .mockResolvedValueOnce(secondSentinel);

    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: requestMock },
    });

    const { rerender, unmount } = renderHook(
      ({ active }) => useActiveUploadGuards(active),
      { initialProps: { active: true } }
    );

    await vi.waitFor(() => expect(requestMock).toHaveBeenCalledWith('screen'));
    expect(firstSentinel.release).not.toHaveBeenCalled();

    // Simulate OS releasing wake lock when backgrounded, then tab returning visible
    firstSentinel.released = true;
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));

    await vi.waitFor(() => expect(requestMock).toHaveBeenCalledTimes(2));

    rerender({ active: false });
    await vi.waitFor(() => expect(secondSentinel.release).toHaveBeenCalledTimes(1));

    // Covers unmount release when wakeLock promise resolves after unmount
    let resolveLate!: (sentinel: { released: boolean; release: () => Promise<void> }) => void;
    const lateSentinel = { released: false, release: vi.fn().mockResolvedValue(undefined) };
    requestMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLate = resolve;
        })
    );

    const lateHook = renderHook(() => useActiveUploadGuards(true));
    lateHook.unmount();
    resolveLate(lateSentinel);
    await vi.waitFor(() => expect(lateSentinel.release).toHaveBeenCalledTimes(1));
    unmount();
  });

  it('gracefully degrades when Screen Wake Lock API is missing or rejects', async () => {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: undefined,
    });

    const { rerender } = renderHook(
      ({ active }) => useActiveUploadGuards(active),
      { initialProps: { active: true } }
    );

    const rejectingRequest = vi.fn().mockRejectedValue(new Error('Low battery'));
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: rejectingRequest },
    });

    rerender({ active: false });
    rerender({ active: true });
    await vi.waitFor(() => expect(rejectingRequest).toHaveBeenCalledTimes(1));
  });
});

