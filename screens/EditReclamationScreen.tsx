import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/core";
import { Reclamation } from "../types";
import { reclamationService } from "../services/api";
import { useTheme } from "../hooks";

export default function EditReclamationScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { reclamation }: { reclamation: Reclamation } = route.params;
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    subject: reclamation.subject,
    description: reclamation.description,
    category: reclamation.category as "Service" | "Animal" | "Facture" | "Autre",
    priority: reclamation.priority as "Basse" | "Normale" | "Haute",
    status: reclamation.status as "En attente" | "En cours" | "Résolue" | "Fermée",
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const categories = ["Service", "Animal", "Facture", "Autre"];
  const priorities = ["Basse", "Normale", "Haute"];
  const statuses = ["En attente", "En cours", "Résolue", "Fermée"];

  const submitUpdate = async () => {
    const newErrors: Record<string, string> = {};

    // Validate subject
    if (!formData.subject.trim()) {
      newErrors.subject = "Le sujet est obligatoire";
    } else if (formData.subject.trim().length < 3) {
      newErrors.subject = "Le sujet doit contenir au moins 3 caractères";
    }

    // Validate description
    if (!formData.description.trim()) {
      newErrors.description = "La description est obligatoire";
    } else if (formData.description.trim().length < 10) {
      newErrors.description = "La description doit contenir au moins 10 caractères";
    }

    // Validate category
    if (!formData.category) {
      newErrors.category = "La catégorie est obligatoire";
    } else if (!categories.includes(formData.category)) {
      newErrors.category = "Catégorie invalide";
    }

    setFormErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      setIsLoading(true);
      console.log("📤 Mise à jour de la réclamation:", formData);

      await reclamationService.update(reclamation.id, {
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        category: formData.category,
        priority: formData.priority,
        status: formData.status,
      });

      console.log("✅ Réclamation mise à jour avec succès");
      Alert.alert("Succès", "Réclamation mise à jour!");
      navigation.goBack();
    } catch (err: any) {
      console.error("❌ Erreur mise à jour:", err.response?.status, err.response?.data);

      if (err.response?.status === 422) {
        const errors = err.response?.data?.detail;
        if (Array.isArray(errors)) {
          const errorMsg = errors.map((e: any) => e.msg || e.message).join("\n");
          Alert.alert("Erreur de validation", errorMsg);
        } else {
          Alert.alert("Erreur", "Les données saisies ne sont pas valides");
        }
      } else if (err.response?.status === 403) {
        Alert.alert("Accès refusé", "Vous ne pouvez pas modifier cette réclamation");
      } else {
        Alert.alert("Erreur", "Erreur lors de la mise à jour de la réclamation");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
          {/* Subject */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
              Sujet * {formErrors.subject && <Text style={{ color: colors.red }}>({formErrors.subject})</Text>}
            </Text>
            <View
              style={{
                borderWidth: formErrors.subject ? 2 : 1,
                borderColor: formErrors.subject ? colors.red : colors.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 10,
                backgroundColor: colors.surface,
              }}
            >
              <TextInput
                placeholder="Sujet de la réclamation..."
                value={formData.subject}
                onChangeText={(text) => {
                  setFormData({ ...formData, subject: text });
                  if (formErrors.subject) {
                    setFormErrors({ ...formErrors, subject: "" });
                  }
                }}
                style={{ fontSize: 13, color: colors.text }}
                placeholderTextColor={colors.textSecondary}
              />
            </View>
          </View>

          {/* Description */}
          <View style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
                Description *
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {formData.description.length}/10
              </Text>
            </View>
            <View
              style={{
                borderWidth: formErrors.description ? 2 : 1,
                borderColor: formErrors.description ? colors.red : colors.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 10,
                backgroundColor: colors.surface,
              }}
            >
              <TextInput
                placeholder="Description détaillée (minimum 10 caractères)..."
                value={formData.description}
                onChangeText={(text) => {
                  setFormData({ ...formData, description: text });
                  if (formErrors.description) {
                    setFormErrors({ ...formErrors, description: "" });
                  }
                }}
                multiline
                numberOfLines={4}
                style={{ fontSize: 13, color: colors.text, minHeight: 80 }}
                placeholderTextColor={colors.textSecondary}
              />
            </View>
            {formErrors.description && (
              <Text style={{ fontSize: 11, color: colors.red, marginTop: 6 }}>
                ❌ {formErrors.description}
              </Text>
            )}
          </View>

          {/* Category */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
              Catégorie * {formErrors.category && <Text style={{ color: colors.red }}>({formErrors.category})</Text>}
            </Text>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => {
                    setFormData({ ...formData, category: cat as any });
                    setFormErrors({ ...formErrors, category: "" });
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: formErrors.category && formData.category !== cat ? 2 : 1.5,
                    borderColor: formErrors.category && formData.category !== cat ? colors.red : (formData.category === cat ? colors.primary : colors.border),
                    backgroundColor: formData.category === cat ? colors.primary + "15" : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "500",
                      color: formData.category === cat ? colors.primary : colors.text,
                    }}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Priority */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
              Priorité
            </Text>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              {priorities.map((prio) => (
                <TouchableOpacity
                  key={prio}
                  onPress={() => setFormData({ ...formData, priority: prio as any })}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: 1.5,
                    borderColor: formData.priority === prio ? colors.primary : colors.border,
                    backgroundColor: formData.priority === prio ? colors.primary + "15" : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "500",
                      color: formData.priority === prio ? colors.primary : colors.text,
                    }}
                  >
                    {prio}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Status */}
          <View style={{ marginBottom: 24 }}>
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
              Statut
            </Text>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              {statuses.map((stat) => (
                <TouchableOpacity
                  key={stat}
                  onPress={() => setFormData({ ...formData, status: stat as any })}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: 1.5,
                    borderColor: formData.status === stat ? colors.primary : colors.border,
                    backgroundColor: formData.status === stat ? colors.primary + "15" : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "500",
                      color: formData.status === stat ? colors.primary : colors.text,
                    }}
                  >
                    {stat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            onPress={submitUpdate}
            disabled={isLoading}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 12,
              paddingVertical: 14,
              alignItems: "center",
              marginBottom: 12,
              opacity: isLoading ? 0.6 : 1,
            }}
          >
            <Text style={{ color: "white", fontSize: 14, fontWeight: "600" }}>
              {isLoading ? "Mise à jour..." : "Mettre à jour"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.goBack()}
            disabled={isLoading}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 12,
              paddingVertical: 14,
              alignItems: "center",
              borderWidth: 1,
              borderColor: colors.border,
              opacity: isLoading ? 0.6 : 1,
            }}
          >
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
              Annuler
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
