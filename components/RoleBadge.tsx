import React from "react";
import { Text } from "react-native";
import { UserRole } from "../types";
import { roleLabels, roleColors } from "../services/roles";
import { cn } from "../utils/utils";

export default function RoleBadge({ role, style = {} }: { role: UserRole; style?: any }) {
  return (
    <Text className={cn("text-xs font-semibold px-3 py-1 rounded-full", roleColors[role])} style={style}>
      {roleLabels[role]}
    </Text>
  );
}
