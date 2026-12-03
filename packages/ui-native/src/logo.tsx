import { duration, palette, springs } from '@pickuply/design-tokens';
import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const P_PATH = 'M40 102V52a24 24 0 1 1 24 24H40';
/** Approximate length of the P stroke (stem 50 + 270° arc of r=24 + bar 24). */
const P_LENGTH = 50 + 1.5 * Math.PI * 24 + 24;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function LogoMark({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 128 128" accessibilityLabel="PICKUPLY">
      <Rect width={128} height={128} rx={36} fill={palette.ember[500]} />
      <Path
        d={P_PATH}
        fill="none"
        stroke={palette.midnight[900]}
        strokeWidth={18}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={64} cy={52} r={7} fill={palette.mint[200]} />
    </Svg>
  );
}

/**
 * Brand intro: the tile settles (gentle spring), the P draws itself, the mint "pickup point"
 * pops (bouncy). With reduced motion the mark simply appears.
 */
export function AnimatedLogo({ size = 112, onDone }: { size?: number; onDone?: () => void }) {
  const reduced = useReducedMotion();
  const tile = useSharedValue(reduced ? 1 : 0.8);
  const draw = useSharedValue(reduced ? 1 : 0);
  const dot = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      const t = setTimeout(() => onDone?.(), 200);
      return () => {
        clearTimeout(t);
      };
    }
    tile.value = withSpring(1, springs.gentle);
    draw.value = withDelay(
      120,
      withTiming(1, { duration: duration.deliberate, easing: Easing.bezier(0.2, 0, 0, 1) }),
    );
    dot.value = withDelay(120 + duration.deliberate, withSpring(1, springs.bouncy));
    const t = setTimeout(() => onDone?.(), 120 + duration.deliberate + 350);
    return () => {
      clearTimeout(t);
    };
  }, [reduced, tile, draw, dot, onDone]);

  const tileStyle = useAnimatedStyle(() => ({ transform: [{ scale: tile.value }] }));
  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: P_LENGTH * (1 - draw.value) }));
  const dotProps = useAnimatedProps(() => ({ r: 7 * dot.value }));

  return (
    <Animated.View style={tileStyle} accessibilityLabel="PICKUPLY" accessible>
      <Svg width={size} height={size} viewBox="0 0 128 128">
        <Rect width={128} height={128} rx={36} fill={palette.ember[500]} />
        <AnimatedPath
          d={P_PATH}
          fill="none"
          stroke={palette.midnight[900]}
          strokeWidth={18}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[P_LENGTH, P_LENGTH]}
          animatedProps={pathProps}
        />
        <AnimatedCircle cx={64} cy={52} fill={palette.mint[200]} animatedProps={dotProps} />
      </Svg>
    </Animated.View>
  );
}
