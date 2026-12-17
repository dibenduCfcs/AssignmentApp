import { useEffect, useRef } from 'react';
import { type AppStateStatus, useAppState } from 'react-native';
import { PeerCallBridge } from '../native/PeerCallBridge';

export function useAppLifecycle(onForeground?: () => void): AppStateStatus {
  const appState = useAppState();
  const previousStateRef = useRef<AppStateStatus>(appState);

  useEffect(() => {
    const previous = previousStateRef.current;
    if (previous === appState) {
      return;
    }
    previousStateRef.current = appState;

    PeerCallBridge.handleAppStateChange(appState).catch(() => {});

    if (
      (previous === 'background' || previous === 'inactive') &&
      appState === 'active'
    ) {
      onForeground?.();
    }
  }, [appState, onForeground]);

  return appState;
}
