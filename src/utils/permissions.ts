import { Linking, PermissionsAndroid, Platform } from 'react-native';
import type { PermissionSnapshot } from '../types/p2p.types';

export async function checkMediaPermissions(): Promise<PermissionSnapshot> {
  if (Platform.OS !== 'android') {
    return {
      cameraGranted: true,
      microphoneGranted: true,
      allGranted: true,
      blockedPermanently: false,
    };
  }

  const [cam, mic] = await Promise.all([
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA),
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO),
  ]);

  return {
    cameraGranted: cam,
    microphoneGranted: mic,
    allGranted: cam && mic,
    blockedPermanently: false,
  };
}

export async function requestMediaPermissions(): Promise<PermissionSnapshot> {
  if (Platform.OS !== 'android') {
    return {
      cameraGranted: true,
      microphoneGranted: true,
      allGranted: true,
      blockedPermanently: false,
    };
  }

  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.CAMERA,
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  ]);

  const camStatus = result[PermissionsAndroid.PERMISSIONS.CAMERA];
  const micStatus = result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

  const cameraGranted = camStatus === PermissionsAndroid.RESULTS.GRANTED;
  const microphoneGranted = micStatus === PermissionsAndroid.RESULTS.GRANTED;
  const blockedPermanently =
    camStatus === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
    micStatus === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

  return {
    cameraGranted,
    microphoneGranted,
    allGranted: cameraGranted && microphoneGranted,
    blockedPermanently,
  };
}

export async function openAppSettings(): Promise<void> {
  await Linking.openSettings();
}
