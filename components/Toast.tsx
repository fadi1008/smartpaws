import React, { useEffect } from "react";
import { View, Text, Animated, TouchableOpacity } from "react-native";
import { X, AlertTriangle, CheckCircle, Info } from "lucide-react-native";

export interface ToastConfig {
  id: string;
  type: "success" | "error" | "info";
  message: string;
  duration?: number;
  onDismiss?: () => void;
}

interface ToastProps extends ToastConfig {}

export function Toast({
  id,
  type,
  message,
  duration = 4000,
  onDismiss,
}: ToastProps) {
  const slideAnim = new Animated.Value(0);

  useEffect(() => {
    // Slide in
    Animated.timing(slideAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // Auto dismiss
    const timer = setTimeout(() => {
      slideOut();
    }, duration);

    return () => clearTimeout(timer);
  }, []);

  const slideOut = () => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      onDismiss?.();
    });
  };

  const backgroundColor = {
    success: "#16a34a",
    error: "#dc2626",
    info: "#2563eb",
  }[type];

  const Icon = {
    success: CheckCircle,
    error: AlertTriangle,
    info: Info,
  }[type];

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [120, 0],
  });

  const opacity = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 20,
        left: 16,
        right: 16,
        transform: [{ translateY }],
        opacity,
      }}
    >
      <View
        style={{
          backgroundColor,
          borderRadius: 12,
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 5,
        }}
      >
        <Icon size={20} color="white" strokeWidth={2.5} />
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            color: "white",
            flex: 1,
            lineHeight: 20,
          }}
          numberOfLines={2}
        >
          {message}
        </Text>
        <TouchableOpacity onPress={slideOut} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <X size={18} color="white" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export function ToastContainer({ toasts, onDismiss }: { toasts: ToastConfig[]; onDismiss: (id: string) => void }) {
  return (
    <View style={{ pointerEvents: "box-none" }}>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          {...toast}
          onDismiss={() => onDismiss(toast.id)}
        />
      ))}
    </View>
  );
}
