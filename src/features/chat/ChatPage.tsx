'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ErrorBanner } from '@/components/ErrorBanner';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { useAuth } from '@/features/auth';
import {
  clearLocalMediaCache,
  clearResumableSessions,
  removeResumableSession,
  useDriveQuota,
  useResumableSessions,
} from '@/features/drive-storage';
import {
  FilterTabs,
  filterMessages,
  SearchBar,
  useSearchFilter,
} from '@/features/search-filter';
import { ChatHeader } from './ChatHeader';
import { ChatInput } from './ChatInput';
import { ChatWindow } from './ChatWindow';
import { MediaLightbox } from './MediaLightbox';
import { ResumableBanner } from './ResumableBanner';
import { useActiveUploadGuards } from './chat.guards.hook';
import { useChatMessages } from './chat.hook';

/**
 * Main Personal Cloud Chat workspace orchestrating auth, search/filter, and realtime Drive chat.
 */
export function ChatPage() {
  const router = useRouter();
  const {
    user,
    loading: authLoading,
    error: authError,
    isConfigured,
    driveFolderId,
    logout,
    getValidGoogleToken,
    setDriveFolderId,
    clearError: clearAuthError,
  } = useAuth();

  const {
    keyword,
    debouncedKeyword,
    activeTab,
    isSearchOpen,
    setKeyword,
    setActiveTab,
    toggleSearch,
    clearSearch,
  } = useSearchFilter();

  const {
    quota: driveQuota,
    loading: quotaLoading,
    refreshQuota,
  } = useDriveQuota(user?.id ?? null, getValidGoogleToken);

  const {
    messages,
    loading: chatLoading,
    error: chatError,
    realtimeConnected,
    uploads,
    sendTextMessage,
    sendFiles,
    cancelUpload,
    deleteMessage,
    clearError: clearChatError,
  } = useChatMessages({
    user,
    getValidGoogleToken,
    driveFolderId,
    remainingQuotaBytes: driveQuota?.remaining ?? null,
    onFolderResolved: setDriveFolderId,
    onStorageChanged: () => {
      void refreshQuota();
    },
    searchKeyword: debouncedKeyword,
  });

  const [previewMedia, setPreviewMedia] = useState<{
    fileId: string;
    fileName: string;
  } | null>(null);

  const hasActiveUploads = uploads.some((item) => item.status === 'uploading');
  useActiveUploadGuards(hasActiveUploads);

  const savedSessions = useResumableSessions();
  const pendingResumableSessions = useMemo(() => {
    const activeFingerprints = new Set(
      uploads.filter((item) => item.status === 'uploading').map((item) => item.fingerprint)
    );
    return savedSessions.filter(
      (session) => session.uploadedBytes > 0 && !activeFingerprints.has(session.fingerprint)
    );
  }, [savedSessions, uploads]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, router, user]);

  const visibleMessages = useMemo(
    () => filterMessages(messages, keyword, activeTab),
    [activeTab, keyword, messages]
  );

  if (authLoading || !user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingSpinner
          label={
            isConfigured
              ? 'Đang tải không gian Cloud của tôi...'
              : 'Đang chuyển tới màn hình đăng nhập...'
          }
        />
      </main>
    );
  }

  const activeError = chatError || authError;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      <ChatHeader
        userEmail={user.email}
        realtimeConnected={realtimeConnected}
        isSearchOpen={isSearchOpen}
        driveQuota={driveQuota}
        quotaLoading={quotaLoading}
        onToggleSearch={toggleSearch}
        onLogout={() => {
          clearLocalMediaCache();
          clearResumableSessions();
          void logout();
        }}
      />

      {isSearchOpen ? (
        <SearchBar
          keyword={keyword}
          onChange={setKeyword}
          onClear={clearSearch}
          matchCount={visibleMessages.length}
        />
      ) : null}

      <FilterTabs activeTab={activeTab} onChange={setActiveTab} />

      {activeError ? (
        <div className="mx-auto w-full max-w-3xl px-3 pt-2">
          <ErrorBanner
            message={activeError}
            onDismiss={() => {
              clearChatError();
              clearAuthError();
            }}
          />
        </div>
      ) : null}

      <ResumableBanner
        sessions={pendingResumableSessions}
        onResumeFiles={(files) => void sendFiles(files)}
        onDismissSession={removeResumableSession}
      />

      <ChatWindow
        messages={visibleMessages}
        uploads={uploads}
        loading={chatLoading}
        hasActiveFilter={Boolean(keyword.trim()) || activeTab !== 'all'}
        activeTab={activeTab}
        getValidGoogleToken={getValidGoogleToken}
        onPreviewImage={(fileId, fileName) => setPreviewMedia({ fileId, fileName })}
        onDeleteMessage={deleteMessage}
        onCancelUpload={cancelUpload}
        onDropFiles={(files) => void sendFiles(files)}
      />

      <ChatInput
        disabled={!user}
        onSendText={sendTextMessage}
        onSendFiles={sendFiles}
      />

      <MediaLightbox
        fileId={previewMedia?.fileId ?? null}
        fileName={previewMedia?.fileName ?? ''}
        getValidGoogleToken={getValidGoogleToken}
        onClose={() => setPreviewMedia(null)}
      />
    </div>
  );
}

