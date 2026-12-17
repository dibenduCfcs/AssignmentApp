import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useGlobalService } from './global.service';
import { ClientDiscoveryScreen } from './screens/ClientDiscoveryScreen';
import { HostLobbyScreen } from './screens/HostLobbyScreen';
import { IncomingCallScreen } from './screens/IncomingCallScreen';
import { ModeSelectionScreen } from './screens/ModeSelectionScreen';
import { VideoCallScreen } from './screens/VideoCallScreen';

export const AppRoot: React.FC = () => {
  const {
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
  } = useGlobalService();

  const renderScreen = () => {
    switch (route) {
      case 'HostLobby':
        return (
          <HostLobbyScreen
            deviceName={deviceName || 'Host Device'}
            serverStatus={serverStatus}
            nsdRegistered={nsdRegistered}
            serverMessage={serverMessage}
            connectionStatus={connectionStatus}
            peerName={peerName}
            peerIp={peerIp}
            network={network}
            permissions={permissions}
            onRequestPermissions={requestPermissions}
            onOpenSettings={openSettings}
            onServerStarted={handleServerStarted}
            onServerStopped={handleServerStopped}
            onBack={handleExitToModeSelection}
          />
        );

      case 'ClientDiscovery':
        return (
          <ClientDiscoveryScreen
            deviceName={deviceName || 'Client Device'}
            discoveredPeers={discoveredPeers}
            connectionStatus={connectionStatus}
            connectionReason={connectionReason}
            callStatus={callStatus}
            callReason={callReason}
            connectedPeerName={peerName}
            connectedPeerIp={peerIp}
            connectedRoomId={roomId}
            network={network}
            permissions={permissions}
            onRequestPermissions={requestPermissions}
            onOpenSettings={openSettings}
            onClearDiscoveredPeers={clearDiscoveredPeers}
            onBack={handleExitToModeSelection}
          />
        );

      case 'IncomingCall':
        return (
          <IncomingCallScreen
            incomingCall={
              incomingCall ?? {
                callerName: peerName || 'Client',
                callerIp: peerIp,
                roomId,
              }
            }
            permissions={permissions}
            onRequestPermissions={requestPermissions}
            onAccepted={handleCallAccepted}
            onRejected={handleCallRejected}
          />
        );

      case 'VideoCall':
        return (
          <VideoCallScreen
            peerName={peerName}
            callStatus={callStatus}
            iceState={iceState}
            remoteMedia={remoteMedia}
            onCallEndedLocally={handleCallEndedLocally}
          />
        );

      case 'ModeSelection':
      default:
        return (
          <ModeSelectionScreen
            deviceName={deviceName}
            onChangeDeviceName={setDeviceName}
            network={network}
            permissions={permissions}
            onRequestPermissions={requestPermissions}
            onOpenSettings={openSettings}
            onSelectHost={selectHostMode}
            onSelectClient={selectClientMode}
          />
        );
    }
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      {renderScreen()}
    </SafeAreaProvider>
  );
};
