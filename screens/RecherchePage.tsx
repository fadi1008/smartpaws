import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MapPin, Phone, Mail, Search, Stethoscope, Building2 } from "lucide-react-native";
import { mockVeterinaires, mockAssociations } from "../services/mockData";
import { useTheme } from "../hooks";
import ScreenHeader from "../components/ScreenHeader";

const villes = ["Toutes", "Tunis", "Sousse", "Sfax", "Bizerte"];

export default function RecherchePage() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"vet" | "asso">("vet");
  const [search, setSearch] = useState("");
  const [villeFilter, setVilleFilter] = useState("Toutes");

  const filteredVets = mockVeterinaires.filter((v) => {
    const matchSearch = v.name.toLowerCase().includes(search.toLowerCase());
    const matchVille = villeFilter === "Toutes" || v.ville === villeFilter;
    return matchSearch && matchVille;
  });

  const filteredAssos = mockAssociations.filter((a) => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase());
    const matchVille = villeFilter === "Toutes" || a.ville === villeFilter;
    return matchSearch && matchVille;
  });

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: colors.background }} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
    >
      {/* Header */}
      <ScreenHeader
        title="Recherche"
        subtitle={tab === "vet" ? "Trouvez un vétérinaire" : "Trouvez une association"}
        colors={colors}
      />

      {/* Tabs */}
      <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: "row", gap: 8 }}>
        <TouchableOpacity
          onPress={() => setTab("vet")}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: tab === "vet" ? colors.surface : colors.border,
            elevation: tab === "vet" ? 2 : 0,
          }}
        >
          <Stethoscope size={16} color={tab === "vet" ? colors.green : colors.textSecondary} />
          <Text
            style={{
              fontSize: 13,
              fontWeight: tab === "vet" ? "600" : "500",
              color: tab === "vet" ? colors.green : colors.textSecondary,
            }}
          >
            Vétérinaires
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab("asso")}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: tab === "asso" ? colors.surface : colors.border,
            elevation: tab === "asso" ? 2 : 0,
          }}
        >
          <Building2 size={16} color={tab === "asso" ? colors.primary : colors.textSecondary} />
          <Text
            style={{
              fontSize: 13,
              fontWeight: tab === "asso" ? "600" : "500",
              color: tab === "asso" ? colors.primary : colors.textSecondary,
            }}
          >
            Associations
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 10,
            elevation: 2,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Search size={18} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={tab === "vet" ? "Rechercher un vétérinaire..." : "Rechercher une association..."}
            style={{ flex: 1, marginLeft: 8, fontSize: 13, color: colors.text }}
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      </View>

      {/* Filters */}
      <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: "row", gap: 6 }}>
        {villes.map((v) => (
          <TouchableOpacity
            key={v}
            onPress={() => setVilleFilter(v)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 20,
              backgroundColor: villeFilter === v ? colors.primary : colors.surface,
              elevation: villeFilter === v ? 1 : 0,
              borderWidth: villeFilter === v ? 0 : 1,
              borderColor: colors.border,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: villeFilter === v ? "600" : "500",
                color: villeFilter === v ? colors.surface : colors.textSecondary,
              }}
            >
              {v}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Results */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={{ gap: 12 }}>
          {tab === "vet"
            ? filteredVets.length > 0
              ? filteredVets.map((vet) => (
                  <TouchableOpacity
                    key={vet.id}
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 16,
                      padding: 14,
                      elevation: 2,
                    }}
                  >
                    {/* Header with Icon */}
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 12,
                          backgroundColor: colors.green + "15",
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Stethoscope size={24} color={colors.green} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text }}>{vet.name}</Text>
                        <Text style={{ fontSize: 11, color: colors.green, fontWeight: "500", marginTop: 2 }}>
                          {vet.specialite}
                        </Text>
                      </View>
                    </View>

                    {/* Contact Info */}
                    <View style={{ backgroundColor: colors.border, borderRadius: 12, padding: 10, gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <MapPin size={14} color={colors.primary} />
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{vet.adresse}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Phone size={14} color={colors.primary} />
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{vet.phone}</Text>
                      </View>
                    </View>

                    {/* Action Button */}
                    <TouchableOpacity
                      style={{
                        marginTop: 10,
                        backgroundColor: colors.green + "15",
                        borderRadius: 8,
                        paddingVertical: 8,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.green }}>Contacter</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))
              : (
                <View style={{ paddingVertical: 32, alignItems: "center" }}>
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>Aucun vétérinaire trouvé</Text>
                </View>
              )
            : filteredAssos.length > 0
            ? filteredAssos.map((asso) => (
                <TouchableOpacity
                  key={asso.id}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 14,
                    elevation: 2,
                  }}
                >
                  {/* Header with Icon */}
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        backgroundColor: colors.primary + "15",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Building2 size={24} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text }}>{asso.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "500", marginTop: 2 }}>
                        {asso.members} membres
                      </Text>
                    </View>
                  </View>

                  {/* Description */}
                  <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginBottom: 12 }}>
                    {asso.description}
                  </Text>

                  {/* Location */}
                  <View style={{ backgroundColor: colors.border, borderRadius: 12, padding: 10, marginBottom: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <MapPin size={14} color={colors.primary} />
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>{asso.ville}, Tunisie</Text>
                    </View>
                  </View>

                  {/* Action Button */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: colors.primary + "15",
                      borderRadius: 8,
                      paddingVertical: 8,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>En savoir plus</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            : (
              <View style={{ paddingVertical: 32, alignItems: "center" }}>
                <Text style={{ fontSize: 14, color: colors.textSecondary }}>Aucune association trouvée</Text>
              </View>
            )
          }
        </View>
      </View>
    </ScrollView>
  );
}
