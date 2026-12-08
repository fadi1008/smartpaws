import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { Image as ImageIcon, X, Plus } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import { useTheme } from "../hooks";

interface ImageUploadSectionProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  isUploading?: boolean;
  error?: string;
}

export default function ImageUploadSection({
  images,
  onImagesChange,
  maxImages = 5,
  isUploading = false,
  error,
}: ImageUploadSectionProps) {
  const { colors } = useTheme();
  const [isLoadingImage, setIsLoadingImage] = useState(false);

  const pickImage = async () => {
    try {
      if (images.length >= maxImages) {
        Alert.alert(
          "Limite atteinte",
          `Vous pouvez ajouter jusqu'à ${maxImages} images`
        );
        return;
      }

      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission refusée",
          "Nous avons besoin de l'accès à votre galerie"
        );
        return;
      }

      setIsLoadingImage(true);

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,  // ✅ Skip crop/edit page, select directly
        quality: 0.7, // Reduced from 0.8 to minimize base64 size
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];

        // Convert to base64 - platform-specific handling
        try {
          let base64: string;
          console.log(`Converting image to base64 (platform: ${Platform.OS})`);

          if (Platform.OS === "web") {
            // Web: Use fetch + FileReader API
            const response = await fetch(asset.uri);
            const blob = await response.blob();
            const sizeInMB = (blob.size / (1024 * 1024)).toFixed(2);
            console.log(`Image size: ${sizeInMB} MB`);
            
            base64 = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const result = reader.result as string;
                // Extract base64 part after the comma
                const base64Part = result.split(",")[1];
                const base64SizeInMB = (base64Part.length / (1024 * 1024)).toFixed(2);
                console.log(`Base64 size: ${base64SizeInMB} MB`);
                resolve(base64Part);
              };
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          } else {
            // Native: Use expo-file-system
            base64 = await FileSystem.readAsStringAsync(asset.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const base64SizeInMB = (base64.length / (1024 * 1024)).toFixed(2);
            console.log(`Base64 size: ${base64SizeInMB} MB`);
          }

          const imageString = `data:image/jpeg;base64,${base64}`;
          onImagesChange([...images, imageString]);
          console.log(`Image ${images.length + 1} added successfully`);
        } catch (err) {
          console.error("Erreur conversion base64:", err);
          Alert.alert("Erreur", "Impossible de traiter l'image");
        }
      }
    } catch (err) {
      console.error("Erreur lors de la sélection d'image:", err);
      Alert.alert("Erreur", "Impossible de sélectionner l'image");
    } finally {
      setIsLoadingImage(false);
    }
  };

  const removeImage = (index: number) => {
    onImagesChange(images.filter((_, i) => i !== index));
  };

  return (
    <View style={{ marginBottom: 20 }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <View>
          <Text
            style={{
              fontSize: 13,
              fontWeight: "700",
              color: colors.text,
              marginBottom: 2,
            }}
          >
            Photos de l'animal
          </Text>
          <Text
            style={{
              fontSize: 11,
              color: colors.textSecondary,
              fontWeight: "500",
            }}
          >
            {images.length}/{maxImages} images
          </Text>
        </View>
        {images.length < maxImages && (
          <TouchableOpacity
            onPress={pickImage}
            disabled={isUploading || isLoadingImage}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: colors.primary + "20",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 8,
              opacity: isUploading || isLoadingImage ? 0.6 : 1,
            }}
          >
            {isLoadingImage ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Plus size={16} color={colors.primary} />
            )}
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: colors.primary,
              }}
            >
              Ajouter
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Error Message */}
      {error && (
        <View
          style={{
            backgroundColor: colors.red + "15",
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 12,
            borderLeftWidth: 3,
            borderLeftColor: colors.red,
          }}
        >
          <Text style={{ fontSize: 12, color: colors.red, fontWeight: "500" }}>
            {error}
          </Text>
        </View>
      )}

      {/* Images Grid */}
      {images.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 0 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 8 }}
        >
          {images.map((image, index) => (
            <View
              key={`${index}-${image.substring(0, 20)}`}
              style={{
                position: "relative",
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Image
                source={{ uri: image }}
                style={{
                  width: 100,
                  height: 100,
                  backgroundColor: colors.background,
                }}
              />

              {/* Delete Button */}
              <TouchableOpacity
                onPress={() => removeImage(index)}
                disabled={isUploading}
                style={{
                  position: "absolute",
                  top: 4,
                  right: 4,
                  backgroundColor: "#dc2626" + "cc",
                  borderRadius: 16,
                  padding: 4,
                  elevation: 2,
                  opacity: isUploading ? 0.5 : 1,
                }}
              >
                <X size={14} color="white" strokeWidth={3} />
              </TouchableOpacity>

              {/* Index Badge */}
              <View
                style={{
                  position: "absolute",
                  bottom: 4,
                  left: 4,
                  backgroundColor: "#00000080",
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "700",
                    color: "white",
                  }}
                >
                  {index + 1}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <TouchableOpacity
          onPress={pickImage}
          disabled={isUploading || isLoadingImage}
          style={{
            borderWidth: 2,
            borderColor: colors.border,
            borderStyle: "dashed",
            borderRadius: 12,
            paddingVertical: 32,
            paddingHorizontal: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.surface + "40",
            opacity: isUploading || isLoadingImage ? 0.6 : 1,
          }}
        >
          {isLoadingImage ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <>
              <ImageIcon size={32} color={colors.textSecondary} />
              <Text
                style={{
                  marginTop: 12,
                  fontSize: 14,
                  fontWeight: "600",
                  color: colors.text,
                  textAlign: "center",
                }}
              >
                Appuyez pour ajouter des photos
              </Text>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 11,
                  color: colors.textSecondary,
                  textAlign: "center",
                }}
              >
                Jusqu'à {maxImages} images · JPG, PNG
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}
