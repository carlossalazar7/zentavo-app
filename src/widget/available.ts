import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * El widget es código nativo de Android. No existe en iOS ni dentro de Expo Go, así que
 * su librería solo se carga (con require) cuando esto es verdadero.
 */
export const widgetsAvailable =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
