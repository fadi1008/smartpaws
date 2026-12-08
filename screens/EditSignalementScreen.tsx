import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Image,
  SafeAreaView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/core";
import { X } from "lucide-react-native";
import ScreenHeader from "../components/ScreenHeader";
import ImageUploadSection from "../components/ImageUploadSection";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { signalementService, getBackendUrl } from "../services/api";
import { Signalement } from "../types";
import { formatDate } from "../utils/formatters";
import { TUNISIAN_REGIONS } from "../utils/constants";

const priorityColorsMap: Record<string, { bg: string; text: string; emoji: string }> = {
  "Basse": { bg: "#2563eb15", text: "#2563eb", emoji: "📍" },
  "Normale": { bg: "#16a34a15", text: "#16a34a", emoji: "⚡" },
  "Haute": { bg: "#f59e0b15", text: "#f59e0b", emoji: "🔥" },
  "Critique": { bg: "#dc262615", text: "#dc2626", emoji: "🚨" },
};

export default function EditSignalementScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // ✅ Récupérer l'ID du signalement depuis les params
  const signalementId = route?.params?.id;
  const signalementData: Signalement | null = route?.params?.signalement || null;

  const [formData, setFormData] = useState({
    description: "",
    species: "Chat" as "Chat" | "Chien",
    priority: "Normale" as "Basse" | "Normale" | "Haute" | "Critique",
    region: "",
    location_details: "",
    images_urls: [] as string[], // Image URLs or base64
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (signalementId) {
      // ✅ Toujours charger depuis l'API pour avoir les images_urls complètes
      // (La liste ne retourne que images_count, pas images_urls)
      loadSignalement();
    } else {
      console.error("❌ ID de signalement manquant");
      setIsLoading(false);
    }
  }, [signalementId]);

  const loadSignalement = async () => {
    try {
      setIsLoading(true);
      console.log("📥 Chargement du signalement ID:", signalementId);
      const signalement: any = await signalementService.getById(signalementId);
      
      // ✅ Vérifier que l'utilisateur est le créateur
      if (signalement.reporter_id !== user?.id) {
        console.error("❌ Non autorisé à modifier ce signalement");
        setErrorMessage("Vous ne pouvez modifier que vos propres signalements");
        setTimeout(() => {
          setErrorMessage("");
          navigation.goBack();
        }, 2000);
        return;
      }

      setFormData({
        description: signalement.description || "",
        species: signalement.species || "Chat",
        priority: signalement.priority || "Normale",
        region: signalement.region || "",
        location_details: signalement.location_details || "",
        images_urls: signalement.images_urls || [],
      });
    } catch (err: any) {
      console.error("❌ Erreur chargement:", err);
      setErrorMessage("Impossible de charger le signalement");
      setTimeout(() => {
        setErrorMessage("");
        navigation.goBack();
      }, 2000);
    } finally {
      setIsLoading(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.description.trim()) {
      newErrors.description = "La description est obligatoire";
    } else if (formData.description.length < 10) {
      newErrors.description = "La description doit contenir au moins 10 caractères";
    }

    if (!formData.region.trim()) {
      newErrors.region = "La région est obligatoire";
    }

    if (!formData.location_details.trim()) {
      newErrors.location_details = "Les détails de localisation sont obligatoires";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const removeImage = (indexToRemove: number) => {
    setFormData({
      ...formData,
      images_urls: formData.images_urls.filter((_, idx) => idx !== indexToRemove),
    });
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    if (!signalementId) {
      console.error("❌ ID de signalement manquant");
      setErrorMessage("Erreur : ID signalement invalide");
      setTimeout(() => setErrorMessage(""), 3000);
      return;
    }

    try {
      setIsSaving(true);
      console.log("💾 Sauvegarde du signalement ID:", signalementId);
      
      // Separate new images (base64) from existing URLs
      const newImages = formData.images_urls.filter(img => img.startsWith('data:'));
      const existingUrls = formData.images_urls.filter(img => !img.startsWith('data:'));
      
      console.log(`📸 ${newImages.length} new images, ${existingUrls.length} existing URLs`);
      
      // Step 1: Update signalement with text fields and image URLs
      const updatePayload: any = {
        description: formData.description.trim(),
        species: formData.species,
        priority: formData.priority,
        region: formData.region.trim(),
        location_details: formData.location_details.trim(),
        images_urls: existingUrls, // ✅ ALWAYS send images_urls, even if empty array
      };
      
      await signalementService.update(signalementId, updatePayload);
      
      console.log("✅ Signalement mis à jour avec succès");
      
      // Step 2: Upload new images if there are any
      if (newImages.length > 0) {
        console.log("⬆️  Uploading images...");
        setSuccessMessage("📤 Uploading images...");
        
        try {
          const uploadedUrls = await signalementService.uploadImages(signalementId, newImages);
          console.log(`✅ Uploaded ${uploadedUrls.length} images`);
          
          // Step 3: Update signalement with all image URLs (existing + newly uploaded)
          const finalUrls = [...existingUrls, ...uploadedUrls];
          if (finalUrls.length > 0) {
            console.log("💾 Adding image URLs to signalement...");
            await signalementService.update(signalementId, {
              images_urls: finalUrls,
            });
          }
        } catch (uploadErr: any) {
          console.error("❌ Image upload failed:", uploadErr);
          // Signalement was updated, but images failed - still a partial success
          setSuccessMessage("⚠️  Signalement updated but image upload failed. Try uploading images later.");
        }
      } else {
        setSuccessMessage("✅ Modifications enregistrées!");
      }
      
      setTimeout(() => {
        setIsSaving(false);
        navigation.goBack();
      }, 2000);
    } catch (err: any) {
      console.error("❌ Erreur mise à jour:", err.response?.status, err.message);
      let errorMsg = "Impossible de mettre à jour le signalement";
      
      if (err.response?.status === 403) {
        errorMsg = "Vous n'êtes pas autorisé à modifier ce signalement";
      } else if (err.response?.status === 404) {
        errorMsg = "Le signalement n'a pas été trouvé";
      }
      
      setErrorMessage(errorMsg);
      setTimeout(() => setErrorMessage(""), 3000);
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        scrollEventThrottle={16}
      >
        {/* 🎨 Header moderne */}
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 16,
            paddingTop: 12,
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{
                flexDirection: "row",
                alignItems: "center",
                padding: 8,
                marginLeft: -8,
              }}
            >
              <Text style={{ fontSize: 18, marginRight: 6 }}>←</Text>
              <Text style={{ fontSize: 15, color: colors.primary, fontWeight: "700" }}>Retour</Text>
            </TouchableOpacity>
            <View style={{ width: 36 }} />
          </View>

          <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text, marginBottom: 4 }}>
            ✏️ Modifier
          </Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, fontWeight: "500" }}>
            Mettez à jour les informations du signalement
          </Text>
        </View>

        {/* 📝 Form Sections */}
        <View style={{ paddingHorizontal: 16, gap: 20 }}>
          {/* Description Section */}
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Description *</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "600" }}>
                {formData.description.length}/500
              </Text>
            </View>
            <View
              style={{
                borderWidth: errors.description ? 2 : 1,
                borderColor: errors.description ? colors.red : colors.border,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                backgroundColor: colors.surface,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              <TextInput
                placeholder="Décrivez le signalement en détail..."
                placeholderTextColor={colors.textSecondary}
                value={formData.description}
                onChangeText={(text) => {
                  if (text.length <= 500) {
                    setFormData({ ...formData, description: text });
                    if (errors.description) setErrors({ ...errors, description: "" });
                  }
                }}
                multiline
                numberOfLines={5}
                style={{
                  fontSize: 14,
                  color: colors.text,
                  minHeight: 120,
                  textAlignVertical: "top",
                  fontWeight: "500",
                }}
              />
            </View>
            {errors.description && (
              <Text style={{ fontSize: 11, color: colors.red, marginTop: 8, fontWeight: "600" }}>
                ❌ {errors.description}
              </Text>
            )}
          </View>

          {/* Species Section */}
          <View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>Espèce d'animal *</Text>
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              {["Chat", "Chien"].map((species) => {
                const isSelected = formData.species === species;
                return (
                  <TouchableOpacity
                    key={species}
                    onPress={() => setFormData({ ...formData, species: species as any })}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: isSelected ? colors.primary : colors.border,
                      backgroundColor: isSelected ? colors.primary + "15" : "transparent",
                      shadowColor: isSelected ? colors.primary : "transparent",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isSelected ? 0.1 : 0,
                      shadowRadius: 4,
                      elevation: isSelected ? 2 : 0,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: isSelected ? colors.primary : colors.text,
                      }}
                    >
                      {species === "Chat" ? "🐱 Chat" : "🐕 Chien"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Region Section */}
          <View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>Région *</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{
                borderWidth: errors.region ? 2 : 1,
                borderColor: errors.region ? colors.red : colors.border,
                borderRadius: 14,
                backgroundColor: colors.surface,
                paddingVertical: 8,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              {TUNISIAN_REGIONS.map((region) => {
                const isSelected = formData.region === region;
                return (
                  <TouchableOpacity
                    key={region}
                    onPress={() => {
                      setFormData({ ...formData, region });
                      if (errors.region) setErrors({ ...errors, region: "" });
                    }}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      marginHorizontal: 4,
                      borderRadius: 20,
                      borderWidth: 1.5,
                      borderColor: isSelected ? colors.primary : colors.border,
                      backgroundColor: isSelected ? colors.primary + "15" : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? "700" : "500",
                        color: isSelected ? colors.primary : colors.text,
                      }}
                    >
                      {region}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {errors.region && (
              <Text style={{ fontSize: 11, color: colors.red, marginTop: 8, fontWeight: "600" }}>
                ❌ {errors.region}
              </Text>
            )}
          </View>

          {/* Location Details Section */}
          <View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>Détails / Ville / Quartier / Lien Map *</Text>
            <View
              style={{
                borderWidth: errors.location_details ? 2 : 1,
                borderColor: errors.location_details ? colors.red : colors.border,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                backgroundColor: colors.surface,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              <TextInput
                placeholder="Ex: Rue Mohamed Ali, Dar Chaabane, près du marché ou lien Google Maps..."
                placeholderTextColor={colors.textSecondary}
                value={formData.location_details}
                onChangeText={(text) => {
                  setFormData({ ...formData, location_details: text });
                  if (errors.location_details) setErrors({ ...errors, location_details: "" });
                }}
                style={{
                  fontSize: 14,
                  color: colors.text,
                  fontWeight: "500",
                }}
              />
            </View>
            {errors.location_details && (
              <Text style={{ fontSize: 11, color: colors.red, marginTop: 8, fontWeight: "600" }}>
                ❌ {errors.location_details}
              </Text>
            )}
          </View>

          {/* Existing Images Section */}
          {formData.images_urls.length > 0 && (
            <View>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>
                Photos actuelles ({formData.images_urls.length})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ gap: 10, marginHorizontal: -16, paddingHorizontal: 16 }}
                contentContainerStyle={{ gap: 10 }}
              >
                {formData.images_urls.map((image, idx) => (
                  <View key={idx} style={{ position: "relative" }}>
                    <Image
                      source={{
                        uri: image.startsWith('data:') ? image : getBackendUrl(image),
                      }}
                      style={{
                        width: 100,
                        height: 100,
                        borderRadius: 12,
                        backgroundColor: colors.surface,
                      }}
                    />
                    <TouchableOpacity
                      onPress={() => removeImage(idx)}
                      style={{
                        position: "absolute",
                        top: -8,
                        right: -8,
                        backgroundColor: colors.red,
                        borderRadius: 20,
                        width: 28,
                        height: 28,
                        justifyContent: "center",
                        alignItems: "center",
                        shadowColor: "#000",
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.2,
                        shadowRadius: 3,
                        elevation: 3,
                      }}
                    >
                      <X size={16} color="white" strokeWidth={3} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Image Upload Section */}
          <ImageUploadSection
            images={formData.images_urls}
            onImagesChange={(images) =>
              setFormData({ ...formData, images_urls: images })
            }
            maxImages={5}
            isUploading={isSaving}
          />

          {/* Priority Section */}
          <View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>Priorité</Text>
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              {["Basse", "Normale", "Haute", "Critique"].map((priority) => {
                const isSelected = formData.priority === priority;
                const priorColor = priorityColorsMap[priority];
                return (
                  <TouchableOpacity
                    key={priority}
                    onPress={() => setFormData({ ...formData, priority: priority as any })}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: isSelected ? priorColor.text : colors.border,
                      backgroundColor: isSelected ? priorColor.bg : "transparent",
                      shadowColor: isSelected ? priorColor.text : "transparent",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isSelected ? 0.1 : 0,
                      shadowRadius: 4,
                      elevation: isSelected ? 2 : 0,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: isSelected ? priorColor.text : colors.text,
                      }}
                    >
                      {priorColor.emoji} {priority}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Action Buttons */}
          <View style={{ gap: 12, marginTop: 8 }}>
            {/* Save Button */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={isSaving}
              style={{
                backgroundColor: colors.primary,
                borderRadius: 14,
                paddingVertical: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: isSaving ? 0.7 : 1,
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 6,
                elevation: 3,
              }}
            >
              {isSaving ? (
                <>
                  <ActivityIndicator color="white" size="small" />
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Enregistrement...</Text>
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 16 }}>💾</Text>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Enregistrer les modifications</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Cancel Button */}
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              disabled={isSaving}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 14,
                paddingVertical: 14,
                alignItems: "center",
                borderWidth: 1,
                borderColor: colors.border,
                opacity: isSaving ? 0.6 : 1,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.05,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Success Toast */}
      {successMessage && (
        <View
          style={{
            position: "absolute",
            bottom: 20,
            left: 20,
            right: 20,
            backgroundColor: "#16a34a",
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 5,
          }}
        >
          <Text style={{ fontSize: 18 }}>✅</Text>
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: "white",
              flex: 1,
            }}
          >
            {successMessage}
          </Text>
        </View>
      )}

      {/* Error Toast */}
      {errorMessage && (
        <View
          style={{
            position: "absolute",
            bottom: 20,
            left: 20,
            right: 20,
            backgroundColor: colors.red,
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 5,
          }}
        >
          <Text style={{ fontSize: 18 }}>❌</Text>
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: "white",
              flex: 1,
            }}
          >
            {errorMessage}
          </Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
