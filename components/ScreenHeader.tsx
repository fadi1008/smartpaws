import React from "react";
import { View, TouchableOpacity, Text } from "react-native";
import { useNavigation } from "@react-navigation/core";
import { ArrowLeft } from "lucide-react-native";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  colors: any;
}

export default function ScreenHeader({
  title,
  subtitle,
  showBackButton = true,
  colors,
}: ScreenHeaderProps) {
  const navigation = useNavigation();

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <View
      style={{
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 12,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      {/* Left: Back Button Space */}
      <View style={{ flex: 1 }}>
        {showBackButton && (
          <TouchableOpacity
            onPress={handleGoBack}
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              backgroundColor: colors.surface,
              justifyContent: "center",
              alignItems: "center",
              elevation: 1,
            }}
          >
            <ArrowLeft size={20} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      {/* Center: Title and Subtitle */}
      <View style={{ flex: 2, alignItems: "center" }}>
        <Text style={{ fontSize: 18, fontWeight: "bold", color: colors.text }}>
          {title}
        </Text>
        {subtitle && (
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>
            {subtitle}
          </Text>
        )}
      </View>

      {/* Right: Empty space for alignment */}
      <View style={{ flex: 1 }} />
    </View>
  );
}
