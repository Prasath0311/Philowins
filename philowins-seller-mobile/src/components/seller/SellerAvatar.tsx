import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '../../api/client';
import { COLORS } from '../../theme/tokens';

interface SellerAvatarProps {
  uri?: string | null;
  name?: string | null;
  size: number;
  fontSize?: number;
  borderColor?: string;
  borderWidth?: number;
  backgroundColor?: string;
  textColor?: string;
}

export const SellerAvatar: React.FC<SellerAvatarProps> = ({
  uri,
  name,
  size,
  fontSize,
  borderColor,
  borderWidth = 0,
  backgroundColor = '#0F172A',
  textColor = COLORS.brandYellow,
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(uri);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const compactName = String(name || '').replace(/\s+/g, '');
  const alphaNumName = compactName.replace(/[^a-zA-Z0-9]/g, '');
  const initials = (alphaNumName || compactName || 'SE').slice(0, 2).toUpperCase();
  const radius = size / 2;
  const computedFontSize = fontSize ?? Math.max(11, Math.round(size * 0.34));

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor,
          borderWidth,
          borderColor: borderColor || 'transparent',
        },
      ]}
    >
      {resolved && !failed ? (
        <Image
          source={{ uri: resolved }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: computedFontSize, color: textColor }]}>
          {initials}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: '900',
  },
});
