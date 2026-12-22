import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text } from 'react-native';
import { MOTION, useReducedMotion } from './motion';

/** Branded launch animation. Stays at least `minMs`, then fades out once `ready` is true. */
export const SplashOverlay: React.FC<{
  ready: boolean;
  subtitle?: string;
  minMs?: number;
}> = ({ ready, subtitle, minMs = 900 }) => {
  const reduced = useReducedMotion();
  const logo = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [minDone, setMinDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!reduced) {
      Animated.spring(logo, {
        toValue: 1,
        useNativeDriver: true,
        friction: 6,
        tension: 80,
      }).start();
    }
    const t = setTimeout(() => setMinDone(true), minMs);
    return () => clearTimeout(t);
  }, [logo, minMs, reduced]);

  useEffect(() => {
    if (ready && minDone) {
      Animated.timing(fade, {
        toValue: 0,
        duration: MOTION.slow,
        useNativeDriver: true,
      }).start(() => setGone(true));
    }
  }, [ready, minDone, fade]);

  if (gone) return null;

  return (
    <Animated.View
      pointerEvents={ready && minDone ? 'none' : 'auto'}
      style={[styles.root, { opacity: fade }]}
      accessibilityLabel="Philowins is loading"
    >
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: logo,
          transform: [
            {
              scale: logo.interpolate({
                inputRange: [0, 1],
                outputRange: [0.7, 1],
              }),
            },
          ],
        }}
      >
        <Image
          source={require('../../assets/philowins-bag-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.brand}>Philowins</Text>
        {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#333333',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
  },
  logo: { width: 84, height: 84 },
  brand: {
    marginTop: 12,
    color: '#FCEE09',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sub: { marginTop: 4, color: '#FFFFFF', fontSize: 14, opacity: 0.85 },
});
