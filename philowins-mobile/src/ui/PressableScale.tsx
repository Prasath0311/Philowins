import React, { useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { MOTION, useReducedMotion } from './motion';
import { haptics } from './haptics';

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  scaleTo?: number;
  haptic?: boolean | 'light' | 'medium' | 'selection';
  style?: StyleProp<ViewStyle>;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  scaleTo = 0.97,
  haptic = false,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  style,
  ...rest
}) => {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (value: number) => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: value,
      friction: MOTION.spring.friction,
      tension: MOTION.spring.tension,
      useNativeDriver: true,
    }).start();
  };

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) animateTo(scaleTo);
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    animateTo(1);
    onPressOut?.(e);
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (disabled) return;
    if (haptic === 'medium') haptics.medium();
    else if (haptic === 'selection') haptics.selection();
    else if (haptic) haptics.light();
    onPress?.(e);
  };

  return (
    <Pressable
      disabled={disabled}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
};

export default PressableScale;
