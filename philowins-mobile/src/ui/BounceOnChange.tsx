import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { useReducedMotion } from './motion';

export interface BounceOnChangeProps {
  triggerKey: string | number;
  children: React.ReactNode;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
}

export const BounceOnChange: React.FC<BounceOnChangeProps> = ({
  triggerKey,
  children,
  scaleTo = 1.24,
  style,
}) => {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (reduced) return;

    const seq = Animated.sequence([
      Animated.timing(scale, {
        toValue: scaleTo,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 160,
        useNativeDriver: true,
      }),
    ]);

    seq.start();
    return () => seq.stop();
  }, [reduced, scale, scaleTo, triggerKey]);

  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
};

export default BounceOnChange;
