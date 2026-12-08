import React from "react";
import { Modal, View, Text, TouchableOpacity, Animated, Dimensions } from "react-native";
import { AlertTriangle, X } from "lucide-react-native";

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  colors?: any;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmText = "Confirmer",
  cancelText = "Annuler",
  isDangerous = false,
  isLoading = false,
  onConfirm,
  onCancel,
  colors,
}: ConfirmDialogProps) {
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 12,
        bounciness: 8,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible]);

  const accentColor = isDangerous ? "#dc2626" : colors?.primary || "#2563eb";
  const backgroundColor = colors?.background || "#fff";
  const surfaceColor = colors?.surface || "#f5f5f5";
  const textColor = colors?.text || "#000";
  const textSecondaryColor = colors?.textSecondary || "#666";

  return (
    <Modal visible={visible} transparent animationType="fade">
      {/* Overlay */}
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
        }}
      >
        {/* Dialog */}
        <Animated.View
          style={{
            width: "100%",
            maxWidth: 340,
            backgroundColor,
            borderRadius: 20,
            overflow: "hidden",
            transform: [{ scale: scaleAnim }],
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.25,
            shadowRadius: 20,
            elevation: 8,
          }}
        >
          {/* Header Icon */}
          <View
            style={{
              alignItems: "center",
              paddingTop: 24,
              paddingHorizontal: 20,
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: accentColor + "15",
                justifyContent: "center",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <AlertTriangle size={28} color={accentColor} strokeWidth={2.5} />
            </View>
          </View>

          {/* Content */}
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}>
            {/* Title */}
            <Text
              style={{
                fontSize: 18,
                fontWeight: "800",
                color: textColor,
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              {title}
            </Text>

            {/* Message */}
            <Text
              style={{
                fontSize: 14,
                color: textSecondaryColor,
                textAlign: "center",
                lineHeight: 21,
                marginBottom: 24,
                fontWeight: "500",
              }}
            >
              {message}
            </Text>

            {/* Buttons */}
            <View style={{ gap: 10 }}>
              {/* Confirm Button */}
              <TouchableOpacity
                onPress={onConfirm}
                disabled={isLoading}
                style={{
                  backgroundColor: accentColor,
                  borderRadius: 12,
                  paddingVertical: 13,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: isLoading ? 0.7 : 1,
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "700",
                    color: "white",
                  }}
                >
                  {isLoading ? "Patientez..." : confirmText}
                </Text>
              </TouchableOpacity>

              {/* Cancel Button */}
              <TouchableOpacity
                onPress={onCancel}
                disabled={isLoading}
                style={{
                  backgroundColor: surfaceColor,
                  borderRadius: 12,
                  paddingVertical: 13,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                  opacity: isLoading ? 0.7 : 1,
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "600",
                    color: textColor,
                  }}
                >
                  {cancelText}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
