import { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler } from 'react-native';
import { useAppLifecycle } from './hooks/useAppLifecycle';
import { usePeerCallEvents } from './hooks/usePeerCallEvents';
import { usePermissions } from './hooks/usePermissions';
import { PeerCallBridge } from './native/PeerCallBridge';
import type {
  AppMode,
  CallStatus,
  ConnectionStatus,
  DiscoveredPeer,
  IncomingCallInfo,
  NetworkSnapshot,
  RemoteMediaState,
  ScreenRoute,
  ServerStatus,
} from './types/p2p.types';

export const globalNativeService = {
  getLocalIpAddress: (): Promise<string> => PeerCallBridge.getLocalIpAddress(),

  endCall: (): Promise<void> => PeerCallBridge.endCall(),

  rejectCall: (reason: string): Promise<void> =>
    PeerCallBridge.rejectCall(reason),

  cleanupAllResources: (): Promise<void> =>
    PeerCallBridge.cleanupAllResources(),
};

export function useGlobalService() {
  const { permissions, refreshPermissions, requestPermissions, openSettings } =
    usePermissions();

  const [route, setRoute] = useState<ScreenRoute>('ModeSelection');
  const [mode, setMode] = useState<AppMode>('idle');
  const [deviceName, setDeviceName] = useState('');

  const [serverStatus, setServerStatus] = useState<ServerStatus>('idle');
  const [nsdRegistered, setNsdRegistered] = useState(false);
  const [serverMessage, setServerMessage] = useState('');

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('idle');
  const [connectionReason, setConnectionReason] = useState('');
  const [peerName, setPeerName] = useState('');
  const [peerIp, setPeerIp] = useState('');
  const [roomId, setRoomId] = useState('');

  const [discoveredPeers, setDiscoveredPeers] = useState<DiscoveredPeer[]>([]);

  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [callReason, setCallReason] = useState('');
  const [iceState, setIceState] = useState('NEW');
  const [incomingCall, setIncomingCall] = useState<IncomingCallInfo | null>(
    null,
  );
  const [remoteMedia, setRemoteMedia] = useState<RemoteMediaState>({
    isMuted: false,
    isCameraEnabled: true,
  });

  const [network, setNetwork] = useState<NetworkSnapshot>({
    isConnected: true,
    localIp: '',
    reason: '',
  });

  const handleAppForeground = useCallback(() => {
    refreshPermissions();
    globalNativeService
      .getLocalIpAddress()
      .then(ip => {
        setNetwork(prev => ({
          ...prev,
          localIp: ip,
          isConnected: ip !== '0.0.0.0',
        }));
      })
      .catch(() => {});
  }, [refreshPermissions]);

  useAppLifecycle(handleAppForeground);

  const returnToLobby = useCallback(() => {
    setRemoteMedia({ isMuted: false, isCameraEnabled: true });
    setIncomingCall(null);
    setIceState('NEW');
    setRoute(prevRoute => {
      if (prevRoute === 'ModeSelection') {
        return 'ModeSelection';
      }
      return mode === 'host' ? 'HostLobby' : 'ClientDiscovery';
    });
  }, [mode]);

  usePeerCallEvents({
    onServerStateChanged: event => {
      setServerStatus(event.status as ServerStatus);
      setNsdRegistered(event.nsdRegistered);
      setServerMessage(event.message);
      setRoomId(event.roomId);
      setNetwork(prev => ({
        ...prev,
        localIp: event.ip || prev.localIp,
      }));
    },

    onPeerDiscovered: event => {
      setDiscoveredPeers(prev => {
        const filtered = prev.filter(
          item => item.serviceName !== event.serviceName,
        );
        return [...filtered, event];
      });
    },

    onPeerLost: event => {
      setDiscoveredPeers(prev =>
        prev.filter(item => item.serviceName !== event.serviceName),
      );
    },

    onConnectionStateChanged: event => {
      setConnectionStatus(event.state as ConnectionStatus);
      setConnectionReason(event.reason);
      setPeerName(event.peerName);
      setPeerIp(event.peerIp);
      if (event.roomId) {
        setRoomId(event.roomId);
      }
    },

    onIncomingCall: event => {
      setIncomingCall({
        callerName: event.callerName,
        callerIp: event.callerIp,
        roomId: event.roomId,
      });
      setPeerName(event.callerName);
      setCallStatus('incoming');
      setRoute('IncomingCall');
    },

    onCallStateChanged: event => {
      const nextState = event.state as CallStatus;
      setCallStatus(nextState);
      setCallReason(event.reason);
      setIceState(event.iceState || 'NEW');
      if (event.peerName) {
        setPeerName(event.peerName);
      }

      if (nextState === 'connecting' || nextState === 'active') {
        setRoute('VideoCall');
      } else if (nextState === 'ended' || nextState === 'rejected') {
        returnToLobby();
        if (event.reason) {
          Alert.alert(
            nextState === 'rejected' ? 'Call Declined' : 'Call Ended',
            event.reason,
          );
        }
        setCallStatus('idle');
      } else if (nextState === 'idle') {
        returnToLobby();
      }
    },

    onRemoteMediaStateChanged: event => {
      setRemoteMedia({
        isMuted: event.isMuted,
        isCameraEnabled: event.isCameraEnabled,
      });
    },

    onNetworkStatusChanged: event => {
      setNetwork({
        isConnected: event.isConnected,
        localIp: event.localIp,
        reason: event.reason,
      });
    },

    onError: event => {
      if (event.code === 'AUDIO_INTERRUPTED') {
        Alert.alert('Audio Interruption', event.message);
      }
    },
  });

  const handleExitToModeSelection = useCallback(async () => {
    await globalNativeService.cleanupAllResources().catch(() => {});
    setMode('idle');
    setServerStatus('idle');
    setNsdRegistered(false);
    setConnectionStatus('idle');
    setConnectionReason('');
    setPeerName('');
    setPeerIp('');
    setRoomId('');
    setDiscoveredPeers([]);
    setCallStatus('idle');
    setIncomingCall(null);
    setRemoteMedia({ isMuted: false, isCameraEnabled: true });
    setRoute('ModeSelection');
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route === 'ModeSelection') {
        return false;
      }
      if (route === 'VideoCall') {
        globalNativeService.endCall().catch(() => {});
        returnToLobby();
        return true;
      }
      if (route === 'IncomingCall') {
        globalNativeService.rejectCall('Call declined by host').catch(() => {});
        returnToLobby();
        return true;
      }
      handleExitToModeSelection();
      return true;
    });
    return () => sub.remove();
  }, [handleExitToModeSelection, returnToLobby, route]);

  useEffect(() => {
    return () => {
      globalNativeService.cleanupAllResources().catch(() => {});
    };
  }, []);

  const selectHostMode = useCallback(() => {
    setMode('host');
    setRoute('HostLobby');
  }, []);

  const selectClientMode = useCallback(() => {
    setMode('client');
    setRoute('ClientDiscovery');
  }, []);

  const handleServerStarted = useCallback(
    (ip: string, _port: number, activeRoomId: string) => {
      setServerStatus('running');
      setRoomId(activeRoomId);
      setNetwork(prev => ({ ...prev, localIp: ip, isConnected: true }));
    },
    [],
  );

  const handleServerStopped = useCallback(() => {
    setServerStatus('stopped');
    setNsdRegistered(false);
    setConnectionStatus('idle');
    setPeerName('');
    setPeerIp('');
  }, []);

  const clearDiscoveredPeers = useCallback(() => {
    setDiscoveredPeers([]);
  }, []);

  const handleCallAccepted = useCallback(() => {
    setRoute('VideoCall');
  }, []);

  const handleCallRejected = useCallback(() => {
    setCallStatus('idle');
    setRoute('HostLobby');
  }, []);

  const handleCallEndedLocally = useCallback(() => {
    setCallStatus('idle');
    returnToLobby();
  }, [returnToLobby]);

  return {
    route,
    deviceName,
    setDeviceName,
    serverStatus,
    nsdRegistered,
    serverMessage,
    connectionStatus,
    connectionReason,
    peerName,
    peerIp,
    roomId,
    discoveredPeers,
    callStatus,
    callReason,
    iceState,
    incomingCall,
    remoteMedia,
    network,
    permissions,
    requestPermissions,
    openSettings,
    selectHostMode,
    selectClientMode,
    handleServerStarted,
    handleServerStopped,
    clearDiscoveredPeers,
    handleCallAccepted,
    handleCallRejected,
    handleCallEndedLocally,
    handleExitToModeSelection,
  };
}
