import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import BadgeStatus from "./BadgeStatus";

interface CardSignalementProps {
  espece: string;
  etat: string;
  lieu: string;
  date: string;
  status: string;
  onPress?: () => void;
}

export default function CardSignalement({ espece, etat, lieu, date, status, onPress }: CardSignalementProps) {
  return (
    <TouchableOpacity onPress={onPress} className="bg-white rounded-xl shadow p-4 mb-2 flex-row items-center">
      <View className="flex-1">
        <Text className="text-base font-bold">{espece} – {etat}</Text>
        <Text className="text-xs text-gray-500">{lieu} · {date}</Text>
      </View>
      <BadgeStatus status={status} />
    </TouchableOpacity>
  );
}
