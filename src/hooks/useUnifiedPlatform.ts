import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_UNIFIED_PLATFORM_STATE,
  loadUnifiedPlatformState,
  resetUnifiedPlatformState,
  saveUnifiedPlatformState,
  UNIFIED_SYNC_EVENT,
  UnifiedPlatformState,
} from '../config/unifiedPlatformData';

/**
 * Shared reactive local-state hook synchronizing the unified EllohiwmCorporation
 * admin modules across tabs/views without requiring external billing calls.
 */
export function useUnifiedPlatform() {
  const [state, setState] = useState<UnifiedPlatformState>(() => loadUnifiedPlatformState());

  useEffect(() => {
    const sync = () => setState(loadUnifiedPlatformState());
    window.addEventListener(UNIFIED_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(UNIFIED_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updateState = useCallback(
    (updater: (prev: UnifiedPlatformState) => UnifiedPlatformState) => {
      setState((prev) => {
        const next = updater(prev);
        saveUnifiedPlatformState(next);
        return next;
      });
    },
    []
  );

  const resetAll = useCallback(() => {
    const fresh = resetUnifiedPlatformState();
    setState(fresh || DEFAULT_UNIFIED_PLATFORM_STATE);
  }, []);

  return { state, updateState, resetAll };
}
