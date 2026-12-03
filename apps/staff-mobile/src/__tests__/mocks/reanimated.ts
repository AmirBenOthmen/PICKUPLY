/**
 * Minimal Reanimated stand-in for component tests (see decision D-029): animations are not under
 * test here, only labels, states and handlers. Values resolve immediately.
 */
import { ScrollView, Text, View } from 'react-native';

const identity = <T>(v: T) => v;
const passthrough = () => ({});
const entering = {
  delay: () => entering,
  duration: () => entering,
  springify: () => entering,
  damping: () => entering,
};

export default {
  View,
  Text,
  ScrollView,
  createAnimatedComponent: identity,
};
export const useSharedValue = <T>(value: T) => ({ value });
export const useAnimatedStyle = passthrough;
export const useAnimatedProps = passthrough;
export const useAnimatedScrollHandler = () => undefined;
export const useAnimatedRef = () => ({ current: null });
export const useReducedMotion = () => true;
export const withSpring = identity;
export const withTiming = identity;
export const withSequence = (...v: unknown[]) => v.at(-1);
export const withRepeat = identity;
export const withDelay = (_d: number, v: unknown) => v;
export const interpolate = () => 0;
export const Easing = { bezier: () => identity };
export const FadeIn = entering;
export const FadeInDown = entering;
export const FadeInRight = entering;
export const FadeOut = entering;
export const FadeOutDown = entering;
export const ZoomIn = entering;
export const LinearTransition = entering;
