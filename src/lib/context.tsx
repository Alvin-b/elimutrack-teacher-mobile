import { createContext, useContext } from 'react';
import type { Learner, Session } from './types';

export type ToastTone = 'ok' | 'err';

export interface AppCtx {
  session: Session;
  learners: Learner[];
  visibleLearners: Learner[];
  streams: string[];
  classFilter: string;
  setClassFilter: (stream: string) => void;
  query: string;
  setQuery: (value: string) => void;
  refreshLearners: () => Promise<void>;
  refreshSession: () => Promise<void>;
  navigate: (route: string) => void;
  back: () => void;
  toast: (message: string, tone?: ToastTone) => void;
  logout: () => Promise<void>;
  has: (service: string) => boolean;
}

export const AppContext = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppContext');
  return ctx;
}
