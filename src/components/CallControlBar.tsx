import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { MediaControlState } from '../types/p2p.types';
import { Colors, FontSizes, Radii, Spacing } from '../theme';

interface CallControlBarProps {
  media: MediaControlState;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onToggleSpeaker: () => void;
  onEndCall: () => void;
}

interface ControlButtonProps {
  label: string;
  shortTag: string;
  active?: boolean;
  danger?: boolean;
  onPress: () => void;
}

const ControlButton: React.FC<ControlButtonProps> = ({
  label,
  shortTag,
  active = false,
  danger = false,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={styles.buttonWrapper}
      onPress={onPress}
      activeOpacity={0.78}
    >
      <View
        style={[
          styles.circle,
          active && styles.circleActive,
          danger && styles.circleDanger,
        ]}
      >
        <Text style={styles.shortTag}>{shortTag}</Text>
      </View>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export const CallControlBar: React.FC<CallControlBarProps> = ({
  media,
  onToggleMute,
  onToggleCamera,
  onSwitchCamera,
  onToggleSpeaker,
  onEndCall,
}) => {
  return (
    <View style={styles.container}>
      <ControlButton
        label={media.isMuted ? 'Unmute' : 'Mute'}
        shortTag={media.isMuted ? 'OFF' : 'MIC'}
        active={media.isMuted}
        onPress={onToggleMute}
      />
      <ControlButton
        label={media.isCameraEnabled ? 'Cam Off' : 'Cam On'}
        shortTag={media.isCameraEnabled ? 'CAM' : 'NO'}
        active={!media.isCameraEnabled}
        onPress={onToggleCamera}
      />
      <ControlButton
        label="Flip"
        shortTag={media.isFrontCamera ? 'FRT' : 'BCK'}
        onPress={onSwitchCamera}
      />
      <ControlButton
        label={media.isSpeakerOn ? 'Speaker' : 'Earpiece'}
        shortTag={media.isSpeakerOn ? 'SPK' : 'EAR'}
        active={!media.isSpeakerOn}
        onPress={onToggleSpeaker}
      />
      <ControlButton
        label="End"
        shortTag="END"
        danger
        onPress={onEndCall}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.overlayDark,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
  },
  buttonWrapper: {
    alignItems: 'center',
    minWidth: 56,
  },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: 4,
  },
  circleActive: {
    backgroundColor: Colors.warning,
    borderColor: Colors.warning,
  },
  circleDanger: {
    backgroundColor: Colors.danger,
    borderColor: Colors.danger,
  },
  shortTag: {
    color: Colors.white,
    fontSize: FontSizes.xs,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: FontSizes.xs,
    fontWeight: '600',
  },
});
