'use client';

import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

/**
 * Reusable accessible loading spinner indicator.
 */
export function LoadingSpinner({ label, size = 'md' }: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center justify-center gap-2 text-slate-600 dark:text-slate-300"
    >
      <Loader2 className={`${SIZE_CLASSES[size]} animate-spin text-blue-600`} />
      {label ? <span className="text-sm font-medium">{label}</span> : null}
    </div>
  );
}

