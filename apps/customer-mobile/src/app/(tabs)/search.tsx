import { stagger } from '@pickuply/design-tokens';
import { Chip, EmptyState, Skeleton, Text, useTheme } from '@pickuply/ui-native';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { LocateFixed, Search as SearchIcon, SearchX, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { cuisineIcon } from '../../components/image';
import { RestaurantCard } from '../../components/restaurant-card';
import { ErrorState, Screen } from '../../components/screen';
import { type SearchParams, useHome, useSearch } from '../../lib/queries';

const SORTS = ['recommended', 'distance', 'rating', 'prepTime'] as const;

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => {
      setV(value);
    }, ms);
    return () => {
      clearTimeout(id);
    };
  }, [value, ms]);
  return v;
}

export default function SearchScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ cuisine?: string }>();
  const [text, setText] = useState('');
  const [cuisine, setCuisine] = useState<string | undefined>(params.cuisine);
  const [openNow, setOpenNow] = useState(false);
  const [sort, setSort] = useState<SearchParams['sort']>('recommended');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const q = useDebounced(text.trim());
  const cuisines = useHome().data?.cuisines ?? [];

  useEffect(() => {
    setCuisine(params.cuisine);
  }, [params.cuisine]);

  const search = useSearch({ q: q || undefined, cuisine, openNow, sort, ...(coords ?? {}) });

  const locate = async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    setSort('distance');
  };

  return (
    <Screen>
      <View className="px-5 pt-4">
        <Text variant="h1">{t('search.title')}</Text>
        <View className="mt-4 h-14 flex-row items-center gap-3 rounded-md border border-border bg-surface px-4">
          <SearchIcon size={20} color={colors.textMuted} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            accessibilityLabel={t('search.placeholder')}
            className="h-full flex-1 text-text"
            style={{ fontFamily: 'PlusJakartaSans_500Medium', fontSize: 16 }}
          />
          {text ? (
            <Pressable
              onPress={() => {
                setText('');
              }}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={10}
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 px-5 py-4"
        className="max-h-[72px] grow-0"
      >
        <Chip
          label={t('search.useLocation')}
          icon={LocateFixed}
          selected={coords !== null}
          onPress={() => {
            if (coords) {
              setCoords(null);
              setSort('recommended');
            } else void locate();
          }}
        />
        <Chip
          label={t('search.openNow')}
          selected={openNow}
          onPress={() => {
            setOpenNow(!openNow);
          }}
        />
        {SORTS.filter((s) => s !== 'distance' || coords).map((s) => (
          <Chip
            key={s}
            label={t(`search.sort.${s}`)}
            selected={sort === s}
            onPress={() => {
              setSort(s);
            }}
          />
        ))}
        {cuisines.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            icon={cuisineIcon(c.icon)}
            selected={cuisine === c.slug}
            onPress={() => {
              setCuisine(cuisine === c.slug ? undefined : c.slug);
            }}
          />
        ))}
      </ScrollView>
      {search.isPending ? (
        <View className="gap-4 px-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 w-full rounded-lg" />
          ))}
        </View>
      ) : search.isError ? (
        <ErrorState
          onRetry={() => {
            void search.refetch();
          }}
        />
      ) : (
        <FlatList
          data={search.data.items}
          keyExtractor={(r) => r.id}
          contentContainerClassName="gap-4 px-5 pb-40"
          ListHeaderComponent={
            <Text variant="caption" tone="secondary">
              {t('search.results', { count: search.data.total })}
            </Text>
          }
          ListEmptyComponent={
            <EmptyState
              icon={SearchX}
              title={t('search.emptyTitle')}
              message={t('search.emptyBody')}
            />
          }
          renderItem={({ item, index }) => (
            <Animated.View
              entering={FadeInDown.delay(Math.min(index, stagger.maxItems) * stagger.delay)}
            >
              <RestaurantCard restaurant={item} />
            </Animated.View>
          )}
        />
      )}
    </Screen>
  );
}
