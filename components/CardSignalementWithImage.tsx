import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ImageProps,
} from "react-native";
import { MapPin, Calendar } from "lucide-react-native";
import { useTheme } from "../hooks";

interface CardSignalementWithImageProps {
  species: string;
  description: string;
  location: string;
  date: string;
  status: string;
  priority: string;
  image?: string;
  imageCount?: number;
  onPress?: () => void;
  onImagePress?: () => void;
  isMyReport?: boolean;
}

export default function CardSignalementWithImage({
  species,
  description,
  location,
  date,
  status,
  priority,
  image,
  imageCount = 0,
  onPress,
  onImagePress,
  isMyReport = false,
}: CardSignalementWithImageProps) {
  const { colors } = useTheme();

  const priorityColors: Record<
    string,
    { bg: string; text: string; emoji: string }
  > = {
    Basse: { bg: "#2563eb15", text: "#2563eb", emoji: "📍" },
    Normale: { bg: "#16a34a15", text: "#16a34a", emoji: "⚡" },
    Haute: { bg: "#f59e0b15", text: "#f59e0b", emoji: "🔥" },
    Critique: { bg: "#dc262615", text: "#dc2626", emoji: "🚨" },
  };

  const priorityColor = priorityColors[priority] || priorityColors["Normale"];

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        backgroundColor: colors.surface,
        borderRadius: 12,
        marginBottom: 12,
        overflow: "hidden",
        borderWidth: isMyReport ? 2 : 1,
        borderColor: isMyReport ? colors.primary : colors.border,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
      }}
    >
      {/* Image Container */}
      {image && (
        <TouchableOpacity
          onPress={onImagePress}
          activeOpacity={0.8}
          style={{
            position: "relative",
            backgroundColor: colors.background,
            height: 140,
            overflow: "hidden",
          }}
        >
          <Image
            source={{ uri: image }}
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: colors.background,
            }}
            resizeMode="cover"
          />
          {imageCount > 1 && (
            <View
              style={{
                position: "absolute",
                bottom: 8,
                right: 8,
                backgroundColor: "#00000080",
                borderRadius: 6,
                paddingHorizontal: 8,
                paddingVertical: 4,
              }}
            >
              <Text
                style={{
                  color: "white",
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                +{imageCount - 1}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* Content */}
      <View style={{ padding: 12 }}>
        {/* Header: Description + Status */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 8,
            gap: 8,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: colors.text,
              }}
              numberOfLines={2}
            >
              {description}
            </Text>
            {isMyReport && (
              <View
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 3,
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                  alignSelf: "flex-start",
                  marginTop: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 8,
                    fontWeight: "700",
                    color: "white",
                  }}
                >
                  👤 VOS DONNÉES
                </Text>
              </View>
            )}
          </View>

          {/* Status Badge */}
          <View
            style={{
              backgroundColor: "#ca8a0415",
              borderRadius: 5,
              paddingHorizontal: 6,
              paddingVertical: 2,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontSize: 9,
                fontWeight: "700",
                color: "#ca8a04",
              }}
              numberOfLines={1}
            >
              ⏳ {status}
            </Text>
          </View>
        </View>

        {/* Species & Location */}
        <View style={{ marginBottom: 8 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              color: colors.textSecondary,
              marginBottom: 2,
            }}
          >
            {species}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <MapPin size={10} color={colors.primary} />
            <Text
              style={{
                fontSize: 10,
                color: colors.textSecondary,
                fontWeight: "500",
              }}
              numberOfLines={1}
            >
              {location}
            </Text>
          </View>
        </View>

        {/* Footer: Priority & Date */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: priorityColor.bg,
              borderRadius: 4,
              paddingHorizontal: 6,
              paddingVertical: 2,
            }}
          >
            <Text
              style={{
                fontSize: 9,
                fontWeight: "700",
                color: priorityColor.text,
              }}
            >
              {priorityColor.emoji} {priority}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 2,
            }}
          >
            <Calendar size={10} color={colors.textSecondary} />
            <Text
              style={{
                fontSize: 9,
                color: colors.textSecondary,
                fontWeight: "500",
              }}
            >
              {date}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
