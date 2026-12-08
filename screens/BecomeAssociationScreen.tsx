import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/core";
import { SafeAreaView } from "react-native-safe-area-context";
import { Building2, Save } from "lucide-react-native";
import ScreenHeader from "../components/ScreenHeader";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { userService } from "../services/api";
import { TUNISIAN_REGIONS } from "../utils/constants";

export default function BecomeAssociationScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useAuth();
  const { colors } = useTheme();

  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    address: user?.location || "",
    region: user?.region || "",
    website: "",
    description: "",
  });

  const validateForm = () => {
    if (!formData.name.trim()) return "Le nom est obligatoire";
    if (!formData.email.trim()) return "L'email est obligatoire";
    if (!formData.phone.trim()) return "Le téléphone est obligatoire";
    if (!formData.address.trim()) return "L'adresse est obligatoire";
    if (!formData.region.trim()) return "La région est obligatoire";
    if (!formData.description.trim()) return "La description est obligatoire";
    if (formData.description.trim().length < 10) {
      return "La description doit contenir au moins 10 caractères";
    }
    return "";
  };

  const handleSubmit = async () => {
    if (!user) return;

    const error = validateForm();
    if (error) {
      Alert.alert("Validation", error);
      return;
    }

    try {
      setIsLoading(true);

      const updatedUser = await userService.becomeAssociation({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        region: formData.region.trim(),
        website: formData.website.trim() || undefined,
        description: formData.description.trim(),
      });

      setUser(updatedUser);
      await AsyncStorage.setItem("user", JSON.stringify(updatedUser));

      Alert.alert(
        "Succès",
        "Votre compte est maintenant une association.",
        [{ text: "OK", onPress: () => navigation.goBack() }]
      );
    } catch (err: any) {
      const message = err?.response?.data?.detail || "Erreur lors de la conversion du compte";
      Alert.alert("Erreur", message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: 8,
          paddingBottom: 24,
          paddingHorizontal: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Devenir une association" subtitle="Validation du compte" colors={colors} />

        <View>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 16,
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            marginBottom: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
            <Building2 size={18} color={colors.primary} />
            <Text style={{ marginLeft: 8, color: colors.text, fontWeight: "700", fontSize: 14 }}>
              Informations de l'association
            </Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Tous les champs marqués * sont obligatoires.
          </Text>
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Nom *
          </Text>
          <TextInput
            value={formData.name}
            onChangeText={(name) => setFormData({ ...formData, name })}
            placeholder="Nom de l'association"
            placeholderTextColor={colors.textSecondary}
            editable={!isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
            }}
          />
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Email *
          </Text>
          <TextInput
            value={formData.email}
            onChangeText={(email) => setFormData({ ...formData, email })}
            placeholder="email@association.tn"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
            }}
          />
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Téléphone *
          </Text>
          <TextInput
            value={formData.phone}
            onChangeText={(phone) => setFormData({ ...formData, phone })}
            placeholder="+216 xx xxx xxx"
            placeholderTextColor={colors.textSecondary}
            keyboardType="phone-pad"
            editable={!isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
            }}
          />
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Adresse *
          </Text>
          <TextInput
            value={formData.address}
            onChangeText={(address) => setFormData({ ...formData, address })}
            placeholder="Adresse complète"
            placeholderTextColor={colors.textSecondary}
            editable={!isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
            }}
          />
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Région *
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{
              borderRadius: 10,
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
                  backgroundColor: formData.region === region ? `${colors.primary}15` : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: formData.region === region ? "700" : "500",
                    color: formData.region === region ? colors.primary : colors.text,
                  }}
                >
                  {region}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Site web
          </Text>
          <TextInput
            value={formData.website}
            onChangeText={(website) => setFormData({ ...formData, website })}
            placeholder="https://..."
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            editable={!isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
            }}
          />
        </View>

        <View style={{ marginBottom: 18 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 }}>
            Description *
          </Text>
          <TextInput
            value={formData.description}
            onChangeText={(description) => setFormData({ ...formData, description })}
            placeholder="Décrivez votre association"
            placeholderTextColor={colors.textSecondary}
            editable={!isLoading}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{
              backgroundColor: colors.surface,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: colors.border,
              color: colors.text,
              minHeight: 90,
            }}
          />
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isLoading}
          style={{
            backgroundColor: colors.primary,
            borderRadius: 10,
            paddingVertical: 12,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            opacity: isLoading ? 0.5 : 1,
            gap: 8,
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Save size={18} color="white" />
          )}
          <Text style={{ color: "white", fontSize: 14, fontWeight: "700" }}>
            {isLoading ? "Validation..." : "Valider et devenir association"}
          </Text>
        </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
