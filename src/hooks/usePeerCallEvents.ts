import { useEffect, useRef } from 'react';
import {
  PeerCallBridge,
  type CallStateEvent,
  type ConnectionStateEvent,
  type DiscoveredPeerEvent,
  type IncomingCallEvent,
  type MediaStateEvent,
  type NetworkStatusEvent,
  type PeerErrorEvent,
  type PeerLostEvent,
  type ServerStateEvent,
} from '../native/PeerCallBridge';

export interface PeerCallEventHandlers {
  onServerStateChanged?: (event: ServerStateEvent) => void;
  onPeerDiscovered?: (event: DiscoveredPeerEvent) => void;
  onPeerLost?: (event: PeerLostEvent) => void;
  onConnectionStateChanged?: (event: ConnectionStateEvent) => void;
  onCallStateChanged?: (event: CallStateEvent) => void;
  onIncomingCall?: (event: IncomingCallEvent) => void;
  onRemoteMediaStateChanged?: (event: MediaStateEvent) => void;
  onNetworkStatusChanged?: (event: NetworkStatusEvent) => void;
  onError?: (event: PeerErrorEvent) => void;
}

/**
 * Registers all native TurboModule event subscriptions once and cleans them up
 * deterministically on unmount to prevent duplicate listeners or leaks.
 */
export function usePeerCallEvents(handlers: PeerCallEventHandlers): void {
  const handlersRef = useRef<PeerCallEventHandlers>(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const subscriptions = [
      PeerCallBridge.events.onServerStateChanged(event =>
        handlersRef.current.onServerStateChanged?.(event),
      ),
      PeerCallBridge.events.onPeerDiscovered(event =>
        handlersRef.current.onPeerDiscovered?.(event),
      ),
      PeerCallBridge.events.onPeerLost(event =>
        handlersRef.current.onPeerLost?.(event),
      ),
      PeerCallBridge.events.onConnectionStateChanged(event =>
        handlersRef.current.onConnectionStateChanged?.(event),
      ),
      PeerCallBridge.events.onCallStateChanged(event =>
        handlersRef.current.onCallStateChanged?.(event),
      ),
      PeerCallBridge.events.onIncomingCall(event =>
        handlersRef.current.onIncomingCall?.(event),
      ),
      PeerCallBridge.events.onRemoteMediaStateChanged(event =>
        handlersRef.current.onRemoteMediaStateChanged?.(event),
      ),
      PeerCallBridge.events.onNetworkStatusChanged(event =>
        handlersRef.current.onNetworkStatusChanged?.(event),
      ),
      PeerCallBridge.events.onError(event =>
        handlersRef.current.onError?.(event),
      ),
    ];

    return () => {
      subscriptions.forEach(sub => sub.remove());
    };
  }, []);
}
