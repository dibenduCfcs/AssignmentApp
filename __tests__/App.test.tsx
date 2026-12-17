/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('../src/specs/NativeLocalPeerCall', () => {
  const noopSub = () => ({ remove: jest.fn() });
  return {
    __esModule: true,
    default: {
      getLocalIpAddress: jest.fn().mockResolvedValue('192.168.1.50'),
      getDeviceName: jest.fn().mockResolvedValue('Test Android'),
      startLocalServer: jest.fn(),
      stopLocalServer: jest.fn().mockResolvedValue(undefined),
      startDiscovery: jest.fn().mockResolvedValue(undefined),
      stopDiscovery: jest.fn().mockResolvedValue(undefined),
      connectToHost: jest.fn().mockResolvedValue(undefined),
      disconnectFromHost: jest.fn().mockResolvedValue(undefined),
      reconnectToHost: jest.fn().mockResolvedValue(undefined),
      startVideoCall: jest.fn().mockResolvedValue(undefined),
      acceptCall: jest.fn().mockResolvedValue(undefined),
      rejectCall: jest.fn().mockResolvedValue(undefined),
      switchCamera: jest.fn().mockResolvedValue(false),
      toggleMicrophone: jest.fn().mockResolvedValue(true),
      toggleCamera: jest.fn().mockResolvedValue(false),
      toggleSpeakerphone: jest.fn().mockResolvedValue(true),
      endCall: jest.fn().mockResolvedValue(undefined),
      handleAppStateChange: jest.fn().mockResolvedValue(undefined),
      cleanupAllResources: jest.fn().mockResolvedValue(undefined),
      getDiagnostics: jest.fn().mockResolvedValue({}),
      onServerStateChanged: jest.fn(noopSub),
      onPeerDiscovered: jest.fn(noopSub),
      onPeerLost: jest.fn(noopSub),
      onConnectionStateChanged: jest.fn(noopSub),
      onCallStateChanged: jest.fn(noopSub),
      onIncomingCall: jest.fn(noopSub),
      onRemoteMediaStateChanged: jest.fn(noopSub),
      onNetworkStatusChanged: jest.fn(noopSub),
      onError: jest.fn(noopSub),
    },
  };
});

import App from '../App';

test('renders ModeSelectionScreen cleanly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree!.toJSON()).toBeTruthy();
});
