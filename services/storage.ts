import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEYS = {
  USER: "smartpaws_user",
  TOKEN: "smartpaws_token",
  PREFERENCES: "smartpaws_preferences",
  NOTIFICATIONS: "smartpaws_notifications",
};

export const StorageService = {
  // Utilisateur
  async saveUser(user: any) {
    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  },

  async getUser() {
    const user = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    return user ? JSON.parse(user) : null;
  },

  async removeUser() {
    await AsyncStorage.removeItem(STORAGE_KEYS.USER);
  },

  // Token d'authentification
  async saveToken(token: string) {
    await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, token);
  },

  async getToken() {
    return await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
  },

  async removeToken() {
    await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
  },

  // Préférences utilisateur
  async savePreferences(preferences: any) {
    await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(preferences));
  },

  async getPreferences() {
    const prefs = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
    return prefs ? JSON.parse(prefs) : null;
  },

  // Notifications (cache local)
  async saveNotifications(notifications: any[]) {
    await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
  },

  async getNotifications() {
    const notifs = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    return notifs ? JSON.parse(notifs) : [];
  },

  // Fonction générale pour nettoyer le stockage
  async clearAll() {
    await AsyncStorage.clear();
  },
};
