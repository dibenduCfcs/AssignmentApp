import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import LocalPeerVideoViewNativeComponent from '../specs/LocalPeerVideoViewNativeComponent';

export interface PeerVideoViewProps {
  streamType: 'local' | 'remote';
  mirror?: boolean;
  scalingType?: 'fill' | 'fit';
  zOrderMediaOverlay?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const PeerVideoView: React.FC<PeerVideoViewProps> = ({
  streamType,
  mirror = false,
  scalingType = 'fill',
  zOrderMediaOverlay = false,
  style,
}) => {
  return (
    <LocalPeerVideoViewNativeComponent
      streamType={streamType}
      mirror={mirror}
      scalingType={scalingType}
      zOrderMediaOverlay={zOrderMediaOverlay}
      style={style}
    />
  );
};
