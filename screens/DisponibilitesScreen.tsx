import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Switch, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/core";
import { Save, Clock } from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import ScreenHeader from "../components/ScreenHeader";

const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export default function DisponibilitesScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(false);

  const [availability, setAvailability] = useState({
    Lundi: { available: true, startTime: "09:00", endTime: "17:00" },
    Mardi: { available: true, startTime: "09:00", endTime: "17:00" },
    Mercredi: { available: true, startTime: "09:00", endTime: "17:00" },
    Jeudi: { available: true, startTime: "09:00", endTime: "17:00" },
    Vendredi: { available: true, startTime: "09:00", endTime: "17:00" },
    Samedi: { available: false, startTime: "10:00", endTime: "16:00" },
    Dimanche: { available: false, startTime: "10:00", endTime: "16:00" },
  });

  const toggleDay = (day: string) => {
    setAvailability({
      ...availability,
      [day]: {
        ...availability[day as keyof typeof availability],
        available: !availability[day as keyof typeof availability].available,
      },
    });
  };

  const handleSave = async () => {
    try {
      setIsLoading(true);
      // TODO: Implémenter l'appel API pour sauvegarder les disponibilités
      alert("Disponibilités mises à jour avec succès!");
      navigation.goBack();
    } catch (error) {
      alert("Erreur lors de la mise à jour des disponibilités");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: colors.background }} 
      contentContainerStyle={{ paddingBottom: insets.bottom }}
    >
      {/* Header */}
      <ScreenHeader
        title="Mes disponibilités"
        colors={colors}
      />

      {/* Info Card */}
      <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
        <View style={{ backgroundColor: colors.primary + "15", borderRadius: 12, padding: 16, flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
          <Clock size={20} color={colors.primary} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 4 }}>
              Indiquez votre disponibilité
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Ces informations sont utilisées pour les interventions sur le terrain
            </Text>
          </View>
        </View>
      </View>

      {/* Days Schedule */}
      <View style={{ paddingHorizontal: 16, gap: 12, marginBottom: 32 }}>
        {days.map((day) => (
          <View
            key={day}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 12,
              padding: 12,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              elevation: 1,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 4 }}>
                {day}
              </Text>
              {availability[day as keyof typeof availability].available && (
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                  {availability[day as keyof typeof availability].startTime} - {availability[day as keyof typeof availability].endTime}
                </Text>
              )}
            </View>
            <Switch
              value={availability[day as keyof typeof availability].available}
              onValueChange={() => toggleDay(day)}
              trackColor={{ false: colors.border, true: colors.primary + "60" }}
              thumbColor={availability[day as keyof typeof availability].available ? colors.primary : colors.textSecondary}
            />
          </View>
        ))}
      </View>

      {/* Action Buttons */}
      <View style={{ paddingHorizontal: 16, gap: 8, marginBottom: 32 }}>
        <TouchableOpacity
          onPress={handleSave}
          disabled={isLoading}
          style={{
            backgroundColor: colors.primary,
            borderRadius: 8,
            paddingVertical: 12,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
            opacity: isLoading ? 0.5 : 1,
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Save size={18} color="white" />
          )}
          <Text style={{ fontSize: 14, fontWeight: "600", color: "white" }}>
            {isLoading ? "Enregistrement..." : "Enregistrer"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{
            backgroundColor: colors.surface,
            borderRadius: 8,
            paddingVertical: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>Annuler</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
