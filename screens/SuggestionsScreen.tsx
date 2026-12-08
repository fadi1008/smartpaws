import React from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Sparkles, Heart } from "lucide-react-native";
import CardAnimal from "../components/CardAnimal";
import ScreenHeader from "../components/ScreenHeader";
import { mockSuggestions } from "../services/mockData";
import { useTheme } from "../hooks";

export default function SuggestionsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <ScreenHeader
        title="Suggestions"
        subtitle="Animaux recommandés pour vous"
        colors={colors}
      />

      {/* Info */}
      <View style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 16, backgroundColor: colors.purple + "15", borderRadius: 12, padding: 12, borderLeftWidth: 4, borderLeftColor: colors.purple }}>
        <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
          Basé sur votre activité et vos préférences, nous vous recommandons ces animaux adoptables.
        </Text>
      </View>

      {/* Grid */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={{ gap: 12 }}>
          {mockSuggestions.map((animal) => (
            <View key={animal.id} style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 2 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text }}>{animal.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    {animal.species} · {animal.age}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.purple + "15", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                  <Sparkles size={14} color={colors.purple} />
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.purple }}>{animal.score}%</Text>
                </View>
              </View>
              <View style={{ backgroundColor: colors.border, borderRadius: 8, height: 4, marginBottom: 8, overflow: "hidden" }}>
                <View
                  style={{
                    backgroundColor: colors.purple,
                    height: "100%",
                    width: `${animal.score}%`,
                  }}
                />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>📍 {animal.location}</Text>
                <TouchableOpacity style={{ backgroundColor: colors.red + "15", borderRadius: 8, padding: 6 }}>
                  <Heart size={16} color={colors.red} />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
