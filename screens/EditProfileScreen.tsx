import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/core";
import { Save } from "lucide-react-native";
import ScreenHeader from "../components/ScreenHeader";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { userService } from "../services/api";import { TUNISIAN_REGIONS } from "../utils/constants";
export default function EditProfileScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    location: user?.location || "",
    region: user?.region || "",
  });

  const handleSave = async () => {
    try {
      setIsLoading(true);

      // Appel API pour mettre à jour le profil
      const response = await userService.updateProfile({
        name: formData.name,
        phone: formData.phone,
        location: formData.location,
        region: formData.region,
      });

      if (response) {
        // L'API retourne directement l'utilisateur mis à jour
        const updatedData = response as any;
        const updatedUser = {
          ...user!,
          name: updatedData.name || updatedData.data?.name || formData.name,
          phone: updatedData.phone || updatedData.data?.phone || formData.phone,
          location: updatedData.location || updatedData.data?.location || formData.location,
          region: updatedData.region || updatedData.data?.region || formData.region,
          updated_at: updatedData.updated_at || updatedData.data?.updated_at || new Date().toISOString(),
        };
        setUser(updatedUser);

        // Sauvegarder dans AsyncStorage
        const AsyncStorage = require("@react-native-async-storage/async-storage").default;
        await AsyncStorage.setItem("user", JSON.stringify(updatedUser));

        Alert.alert("Succès", "Profil mis à jour avec succès!");
        navigation.goBack();
      }
    } catch (error: any) {
      console.error("Update profile error:", error);
      Alert.alert(
        "Erreur",
        error?.response?.data?.detail || "Erreur lors de la mise à jour du profil"
      );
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
        title="Modifier le profil"
        colors={colors}
      />

      {/* Form */}
      <View style={{ paddingHorizontal: 16, gap: 16, marginBottom: 32 }}>
        {/* Name */}
        <View>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>Nom</Text>
          <TextInput
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
            placeholder="Votre nom"
            style={{
              backgroundColor: colors.surface,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 13,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
            }}
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Email */}
        <View>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>Email</Text>
          <TextInput
            value={formData.email}
            editable={false}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 13,
              color: colors.textSecondary,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>L'email ne peut pas être modifié</Text>
        </View>

        {/* Phone */}
        <View>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>Téléphone</Text>
          <TextInput
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            placeholder="Votre téléphone"
            style={{
              backgroundColor: colors.surface,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 13,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
            }}
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Location */}
        <View>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>Localisation</Text>
          <TextInput
            value={formData.location}
            onChangeText={(text) => setFormData({ ...formData, location: text })}
            placeholder="Votre localisation"
            style={{
              backgroundColor: colors.surface,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 13,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
            }}
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Region */}
        {['benevole', 'association'].includes(user?.role || '') && (
          <View>
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>Région *</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{
                borderRadius: 8,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 4,
                paddingVertical: 8,
              }}
            >
              {TUNISIAN_REGIONS.map((region) => (
                <TouchableOpacity
                  key={region}
                  onPress={() => setFormData({ ...formData, region })}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    marginHorizontal: 4,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderColor: formData.region === region ? colors.primary : colors.border,
                    backgroundColor: formData.region === region ? colors.primary + '15' : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: formData.region === region ? '700' : '500',
                      color: formData.region === region ? colors.primary : colors.text,
                    }}
                  >
                    {region}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Save Button */}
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

        {/* Cancel Button */}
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
