declare module "@react-native-async-storage/async-storage" {
  type AsyncStorageValue = string | null;

  interface AsyncStorageStatic {
    getItem(key: string): Promise<AsyncStorageValue>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
    clear(): Promise<void>;
  }

  const AsyncStorage: AsyncStorageStatic;
  export default AsyncStorage;
}
