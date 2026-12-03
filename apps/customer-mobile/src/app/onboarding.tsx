import { duration } from '@pickuply/design-tokens';
import { AnimatedLogo, Button, PressableScale, Text, useTheme } from '@pickuply/ui-native';
import { router } from 'expo-router';
import { ChefHat, QrCode, Store, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { Screen } from '../components/screen';
import { usePreferences } from '../lib/preferences';

const ICONS: LucideIcon[] = [Store, ChefHat, QrCode];

function Illustration({
  index,
  scrollX,
  width,
}: {
  index: number;
  scrollX: SharedValue<number>;
  width: number;
}) {
  const { colors } = useTheme();
  const Icon = ICONS[index] ?? Store;
  // Parallax: the illustration moves at 0.3× the swipe speed and scales in.
  const style = useAnimatedStyle(() => {
    const p = (scrollX.value - index * width) / width;
    return {
      transform: [
        { translateX: p * width * 0.3 },
        { scale: interpolate(Math.abs(p), [0, 1], [1, 0.85]) },
      ],
      opacity: interpolate(Math.abs(p), [0, 1], [1, 0]),
    };
  });
  return (
    <Animated.View style={style} className="h-64 w-64 items-center justify-center">
      <View className="absolute h-64 w-64 rounded-pill bg-primary-soft" />
      <View className="absolute -right-2 top-6 h-16 w-16 rounded-pill bg-accent" />
      <View className="absolute bottom-4 left-2 h-10 w-10 rounded-pill bg-primary" />
      <View
        className="h-32 w-32 items-center justify-center rounded-xl bg-surface"
        style={{ boxShadow: '0 12px 32px rgba(17, 24, 39, 0.12)' }}
      >
        <Icon size={64} color={colors.primaryText} strokeWidth={1.5} />
      </View>
    </Animated.View>
  );
}

export default function Onboarding() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const slides = t('onboarding.slides', { returnObjects: true });
  const [intro, setIntro] = useState(true);
  const [page, setPage] = useState(0);
  const scrollX = useSharedValue(0);
  const pager = useAnimatedRef<Animated.ScrollView>();
  const finish = usePreferences((s) => s.setOnboarded);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  const done = () => {
    finish();
    router.replace('/(tabs)');
  };

  if (intro) {
    return (
      <Screen edges={['top', 'bottom']}>
        <View className="flex-1 items-center justify-center">
          <AnimatedLogo
            size={120}
            onDone={() => {
              setTimeout(() => {
                setIntro(false);
              }, 250);
            }}
          />
          <Animated.View entering={FadeIn.delay(duration.deliberate).duration(duration.slow)}>
            <Text variant="display" className="mt-6">
              pickuply
            </Text>
          </Animated.View>
        </View>
      </Screen>
    );
  }

  const last = page === slides.length - 1;
  return (
    <Screen edges={['top', 'bottom']}>
      <View className="h-14 flex-row items-center justify-end px-5">
        <PressableScale
          onPress={done}
          accessibilityLabel={t('onboarding.skip')}
          className="px-3 py-2"
        >
          <Text variant="label" tone="secondary">
            {t('onboarding.skip')}
          </Text>
        </PressableScale>
      </View>
      <Animated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => {
          setPage(Math.round(e.nativeEvent.contentOffset.x / width));
        }}
      >
        {slides.map((s, i) => (
          <View key={s.title} style={{ width }} className="flex-1 items-center justify-center px-8">
            <Illustration index={i} scrollX={scrollX} width={width} />
            <Animated.View entering={FadeInDown.delay(120)} className="mt-12 items-center">
              <Text variant="displayXl" className="text-center">
                {s.title}
              </Text>
              <Text variant="bodyLg" tone="secondary" className="mt-4 text-center">
                {s.body}
              </Text>
            </Animated.View>
          </View>
        ))}
      </Animated.ScrollView>
      <View className="gap-6 px-6 pb-6">
        <View
          className="flex-row justify-center gap-2"
          accessibilityRole="adjustable"
          accessibilityValue={{ min: 1, max: slides.length, now: page + 1 }}
        >
          {slides.map((s, i) => (
            <View
              key={s.title}
              className={`h-2 rounded-pill ${i === page ? 'w-6 bg-primary' : 'w-2 bg-border-strong'}`}
            />
          ))}
        </View>
        <Button
          label={last ? t('onboarding.start') : t('common.continue')}
          size="xl"
          onPress={
            last
              ? done
              : () => {
                  pager.current?.scrollTo({ x: (page + 1) * width, animated: true });
                  setPage(page + 1);
                }
          }
        />
      </View>
    </Screen>
  );
}
