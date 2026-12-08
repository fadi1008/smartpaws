import React from "react";
import { Text } from "react-native";
import { cn } from "../utils/utils";

const statusStyles: Record<string, string> = {
  signalé: "bg-yellow-100 text-yellow-700",
  assigné: "bg-blue-100 text-blue-700",
  "en cours": "bg-green-100 text-green-700",
  clôturé: "bg-gray-100 text-gray-700",
  disponible: "bg-green-100 text-green-700",
  payée: "bg-green-100 text-green-700",
  validée: "bg-purple-100 text-purple-700",
  "en attente": "bg-yellow-100 text-yellow-700",
  urgent: "bg-red-100 text-red-700",
  critique: "bg-red-200 text-red-800",
  normal: "bg-gray-100 text-gray-700",
  traité: "bg-green-100 text-green-700",
  // Priority levels (Signalement)
  basse: "bg-blue-100 text-blue-700",
  normale: "bg-yellow-100 text-yellow-700",
  haute: "bg-red-100 text-red-700",
  // Adoption statuses
  "en attente": "bg-yellow-100 text-yellow-700",
  approuvée: "bg-green-100 text-green-700",
  rejetée: "bg-red-100 text-red-700",
  finalisée: "bg-purple-100 text-purple-700",
  // Other statuses
  "moyen": "bg-yellow-100 text-yellow-700",
  "faible": "bg-blue-100 text-blue-700",
  "résolu": "bg-green-100 text-green-700",
  // ✅ NEW: Payment statuses (English)
  "en_attente": "bg-yellow-100 text-yellow-700",
  "payee": "bg-green-100 text-green-700",
};

// ✅ Status translation map (English → French)
const statusTranslations: Record<string, string> = {
  "EN_ATTENTE": "En attente",
  "PAYEE": "Payée",
  "En attente": "En attente",
  "Payée": "Payée",
};

export default function BadgeStatus({ status, style = {} }: { status?: string; style?: any }) {
  if (!status) {
    return null;
  }
  
  // ✅ Translate status if needed
  const displayStatus = statusTranslations[status] || status;
  const key = displayStatus.toLowerCase();
  const styleClass = statusStyles[key] || "bg-gray-100 text-gray-700";
  // Utilisation de NativeWind ou StyleSheet pour le style
  return (
    <Text className={cn("text-xs font-semibold px-3 py-1 rounded-full", styleClass)} style={style}>
      {displayStatus}
    </Text>
  );
}
