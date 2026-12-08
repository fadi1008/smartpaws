import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Heart } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../hooks";
import ScreenHeader from "../components/ScreenHeader";

export default function FavorisScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadFavorites();
  }, []);

  const loadFavorites = async () => {
    try {
      setIsLoading(true);
      const stored = await AsyncStorage.getItem("favorites");
      if (stored) {
        setFavorites(JSON.parse(stored));
      }
    } catch (error) {
      console.error("Erreur lors du chargement des favoris:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const removeFavorite = async (id: string) => {
    const updated = favorites.filter((f) => f !== id);
    setFavorites(updated);
    await AsyncStorage.setItem("favorites", JSON.stringify(updated));
  };

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: colors.background }} 
      contentContainerStyle={{ paddingBottom: insets.bottom }}
    >
      {/* Header */}
      <ScreenHeader
        title="Mes favoris"
        colors={colors}
      />

      {/* Content */}
      {isLoading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 64 }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : favorites.length > 0 ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 32, gap: 12 }}>
          {favorites.map((id) => (
            <View
              key={id}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 12,
                padding: 16,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                elevation: 1,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>Animal #{id}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                  Ajouté à vos favoris
                </Text>
              </View>
              <TouchableOpacity onPress={() => removeFavorite(id)}>
                <Heart size={20} color={colors.red} fill={colors.red} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16, paddingVertical: 64, alignItems: "center" }}>
          <Heart size={48} color={colors.textSecondary} style={{ marginBottom: 16, opacity: 0.5 }} />
          <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
            Aucun favori
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
            Ajoutez des animaux à vos favoris pour les retrouver facilement ici
          </Text>
        </View>
      )}
    </ScrollView>
  );
}
