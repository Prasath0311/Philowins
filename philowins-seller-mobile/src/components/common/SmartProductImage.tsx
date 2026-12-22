import React, { useEffect, useState } from 'react';
import { Image, ImageResizeMode, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveMediaUrl } from '../../api/client';

interface SmartProductImageProps {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  fallbackIconSize?: number;
}

export const SmartProductImage: React.FC<SmartProductImageProps> = React.memo(({
  uri,
  style,
  resizeMode = 'contain',
  fallbackIconSize = 28,
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(uri);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (!resolved || failed) {
    return (
      <View style={[styles.fallback, style]}>
        <Ionicons name="image-outline" size={fallbackIconSize} color="#9CA3AF" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: resolved }}
      style={[styles.imageBase, style]}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
    />
  );
});

const styles = StyleSheet.create({
  imageBase: {
    backgroundColor: '#F9FAFB',
  },
  fallback: {
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
});
