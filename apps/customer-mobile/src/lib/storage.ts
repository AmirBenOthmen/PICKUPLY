import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** Non-sensitive persisted state (cart, preferences). Tokens use SecureStore instead. */
export const persistStorage = createJSONStorage(() => AsyncStorage);
