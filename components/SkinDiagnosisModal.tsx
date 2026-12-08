import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Image,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../hooks";
import { X, Upload, AlertCircle, CheckCircle, TrendingUp } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { useAIAssistant } from "../hooks/useAIAssistant";

interface SkinDiagnosisModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function SkinDiagnosisModal({ visible, onClose }: SkinDiagnosisModalProps) {
  const { colors } = useTheme();
  const { diagnoseSkinImage, loading, error } = useAIAssistant();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<any | null>(null);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        performDiagnosis(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert("Erreur", "Impossible de sélectionner l'image");
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission refusée", "Nous avons besoin de l'accès à la caméra");
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        performDiagnosis(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert("Erreur", "Impossible de prendre la photo");
    }
  };

  const performDiagnosis = async (imageUri: string) => {
    const result = await diagnoseSkinImage(imageUri);
    if (result) {
      setDiagnosis(result);
    }
  };

  const resetDiagnosis = () => {
    setSelectedImage(null);
    setDiagnosis(null);
  };

  const getDiseaseColor = (disease: string) => {
    const colors_map: { [key: string]: string } = {
      "Dermatitis": colors.red,
      "Fungal_infections": colors.yellow,
      "Healthy": colors.green,
      "Hypersensitivity": colors.primary,
      "demodicosis": colors.red,
      "ringworm": colors.yellow,
    };
    return colors_map[disease] || colors.textSecondary;
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>
            Diagnostic Peau 🔍
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: colors.surface,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <X size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          {!selectedImage ? (
            // Image Selection Screen
            <View style={{ padding: 16, gap: 12 }}>
              {/* Instructions */}
              <View
                style={{
                  backgroundColor: colors.primary + "10",
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 16,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  📸 Comment ça marche ?
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
                  Prenez une photo claire de la zone cutanée affectée. Notre IA analysera l'image et vous fournira un diagnostic préliminaire.
                </Text>
              </View>

              {/* Upload Buttons */}
              <TouchableOpacity
                onPress={pickImage}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  padding: 20,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  elevation: 1,
                }}
              >
                <Upload size={24} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                    Sélectionner une image
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                    De votre galerie
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={takePhoto}
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 12,
                  padding: 20,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <Upload size={24} color="#FFFFFF" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                    Prendre une photo
                  </Text>
                  <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>
                    Avec votre caméra
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Information */}
              <View style={{ marginTop: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 12 }}>
                  ℹ️ Maladies détectables
                </Text>
                <View style={{ gap: 8 }}>
                  {["Dermatitis", "Fungal Infections", "Ringworm", "Demodicosis", "Hypersensitivity", "Healthy"].map(
                    (disease) => (
                      <View
                        key={disease}
                        style={{
                          backgroundColor: colors.surface,
                          borderRadius: 10,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <View
                          style={{
                            width: 3,
                            height: 3,
                            borderRadius: 1.5,
                            backgroundColor: getDiseaseColor(disease),
                          }}
                        />
                        <Text style={{ fontSize: 12, color: colors.text }}>{disease}</Text>
                      </View>
                    )
                  )}
                </View>
              </View>
            </View>
          ) : loading ? (
            // Loading Screen
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
                padding: 16,
              }}
            >
              <ActivityIndicator size="large" color={colors.primary} style={{ marginBottom: 16 }} />
              <Text style={{ fontSize: 14, color: colors.textSecondary, fontWeight: "500" }}>
                Analyse en cours...
              </Text>
            </View>
          ) : diagnosis ? (
            // Diagnosis Results Screen
            <View style={{ padding: 16, gap: 16 }}>
              {/* Selected Image */}
              <Image
                source={{ uri: selectedImage }}
                style={{
                  width: "100%",
                  height: 250,
                  borderRadius: 12,
                  backgroundColor: colors.surface,
                }}
              />

              {/* Primary Diagnosis */}
              <View
                style={{
                  backgroundColor: getDiseaseColor(diagnosis.primary_diagnosis.disease) + "15",
                  borderRadius: 12,
                  borderLeftWidth: 4,
                  borderLeftColor: getDiseaseColor(diagnosis.primary_diagnosis.disease),
                  padding: 16,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <CheckCircle size={20} color={getDiseaseColor(diagnosis.primary_diagnosis.disease)} />
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                    Diagnostic Principal
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: getDiseaseColor(diagnosis.primary_diagnosis.disease),
                    marginBottom: 8,
                  }}
                >
                  {diagnosis.primary_diagnosis.disease}
                </Text>

                <View
                  style={{
                    backgroundColor: "rgba(0,0,0,0.1)",
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text, marginBottom: 4 }}>
                    Confiance
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View
                      style={{
                        flex: 1,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: "rgba(0,0,0,0.1)",
                        overflow: "hidden",
                      }}
                    >
                      <View
                        style={{
                          width: `${diagnosis.primary_diagnosis.confidence * 100}%`,
                          height: "100%",
                          backgroundColor: getDiseaseColor(diagnosis.primary_diagnosis.disease),
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text, minWidth: 45 }}>
                      {(diagnosis.primary_diagnosis.confidence * 100).toFixed(1)}%
                    </Text>
                  </View>
                </View>

                <Text
                  style={{
                    fontSize: 12,
                    color: colors.textSecondary,
                    lineHeight: 18,
                    marginBottom: 12,
                  }}
                >
                  {diagnosis.primary_diagnosis.description}
                </Text>

                {/* Recommendations */}
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text, marginBottom: 8 }}>
                  💡 Recommandations
                </Text>
                <View style={{ gap: 6 }}>
                  {diagnosis.primary_diagnosis.recommendations.map((rec: string, idx: number) => (
                    <View key={idx} style={{ flexDirection: "row", gap: 8 }}>
                      <Text style={{ color: colors.textSecondary }}>•</Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, flex: 1 }}>{rec}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* All Predictions */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 10 }}>
                  📊 Tous les résultats
                </Text>
                <View style={{ gap: 8 }}>
                  {Object.entries(diagnosis.all_predictions)
                    .sort(([, a]: any, [, b]: any) => b - a)
                    .map(([disease, confidence]: any) => (
                      <View
                        key={disease}
                        style={{
                          backgroundColor: colors.surface,
                          borderRadius: 10,
                          padding: 12,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 6,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
                            {disease}
                          </Text>
                          <Text style={{ fontSize: 11, fontWeight: "700", color: getDiseaseColor(disease) }}>
                            {(confidence * 100).toFixed(1)}%
                          </Text>
                        </View>
                        <View
                          style={{
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: "rgba(0,0,0,0.05)",
                            overflow: "hidden",
                          }}
                        >
                          <View
                            style={{
                              width: `${confidence * 100}%`,
                              height: "100%",
                              backgroundColor: getDiseaseColor(disease),
                            }}
                          />
                        </View>
                      </View>
                    ))}
                </View>
              </View>

              {/* Action Buttons */}
              <View style={{ gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={resetDiagnosis}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
                    Analyser une autre image
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onClose}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
                    Fermer
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* Error Message */}
          {error && (
            <View
              style={{
                backgroundColor: colors.red + "20",
                borderRadius: 12,
                padding: 12,
                margin: 16,
                flexDirection: "row",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <AlertCircle size={18} color={colors.red} style={{ marginTop: 2 }} />
              <Text style={{ fontSize: 12, color: colors.red, flex: 1, lineHeight: 18 }}>
                {error}
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
