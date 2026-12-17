import { codegenNativeComponent, type CodegenTypes } from 'react-native';
import type { HostComponent, ViewProps } from 'react-native';

export interface NativeProps extends ViewProps {
  streamType?: CodegenTypes.WithDefault<'local' | 'remote', 'remote'>;
  mirror?: boolean;
  scalingType?: CodegenTypes.WithDefault<'fill' | 'fit', 'fill'>;
  zOrderMediaOverlay?: boolean;
}

export default codegenNativeComponent<NativeProps>(
  'LocalPeerVideoView',
) as HostComponent<NativeProps>;
