import { useCallback, useEffect, useState } from 'react';
import { useAppState } from 'react-native';
import type { PermissionSnapshot } from '../types/p2p.types';
import {
  checkMediaPermissions,
  openAppSettings,
  requestMediaPermissions,
} from '../utils/permissions';

export function usePermissions() {
  const appState = useAppState();
  const [permissions, setPermissions] = useState<PermissionSnapshot>({
    cameraGranted: false,
    microphoneGranted: false,
    allGranted: false,
    blockedPermanently: false,
  });
  const [checking, setChecking] = useState(true);

  const refresh = useCallback(async () => {
    const status = await checkMediaPermissions();
    setPermissions(prev => ({
      ...status,
      blockedPermanently: status.allGranted ? false : prev.blockedPermanently,
    }));
    setChecking(false);
    return status;
  }, []);

  const request = useCallback(async () => {
    const status = await requestMediaPermissions();
    setPermissions(status);
    return status;
  }, []);

  useEffect(() => {
    if (appState === 'active' || appState === 'unknown') {
      refresh();
    }
  }, [appState, refresh]);

  return {
    permissions,
    checking,
    refreshPermissions: refresh,
    requestPermissions: request,
    openSettings: openAppSettings,
  };
}
