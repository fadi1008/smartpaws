import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import BadgeStatus from "./BadgeStatus";

interface CardAnimalProps {
  name: string;
  species: string;
  age: string;
  location: string;
  status?: string;
  score?: number;
  onPress?: () => void;
}

export default function CardAnimal({ name, species, age, location, status, score, onPress }: CardAnimalProps) {
  return (
    <TouchableOpacity onPress={onPress} className="bg-white rounded-xl shadow p-4 mb-2">
      <View className="flex-row justify-between items-center mb-1">
        <Text className="text-base font-bold">{name}</Text>
        {score ? (
          <Text className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{score}% match</Text>
        ) : null}
      </View>
      <Text className="text-xs text-gray-500 mb-1">{species} · {age}</Text>
      <Text className="text-xs text-gray-500 mb-2">{location}</Text>
      {status ? <BadgeStatus status={status} /> : null}
    </TouchableOpacity>
  );
}
