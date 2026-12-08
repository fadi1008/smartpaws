import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Linking, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Mail, Phone, Globe, MapPin, Building2 } from "lucide-react-native";
import { useTheme } from "../hooks";
import { associationService } from "../services/api";
import type { Association } from "../types";

export default function AssociationContactScreen({ route, navigation }: any) {
  const { associationId, factureNumber } = route.params || {};
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [association, setAssociation] = useState<Association | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadAssociation = async () => {
      try {
        setLoading(true);
        const data = await associationService.getById(associationId);
        setAssociation(data);
        setError(null);
      } catch (err) {
        console.error("Error loading association contact:", err);
        setError("Impossible de charger les informations de contact");
      } finally {
        setLoading(false);
      }
    };

    if (associationId) {
      loadAssociation();
    } else {
      setError("Aucune association fournie");
      setLoading(false);
    }
  }, [associationId]);

  const openLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Erreur", "Impossible d'ouvrir ce lien");
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !association) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, paddingHorizontal: 16 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 16 }}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 8 }}>Contact association</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: "center" }}>{error}</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>{factureNumber ? `Facture ${factureNumber}` : "Contact association"}</Text>
          <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>Coordonnées de l'association</Text>
        </View>
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 18, backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderLeftWidth: 4, borderLeftColor: colors.primary }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primaryLight, justifyContent: "center", alignItems: "center" }}>
            <Building2 size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>{association.name}</Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>{association.description || "Association"}</Text>
          </View>
        </View>

        <View style={{ gap: 12 }}>
          {association.phone ? (
            <TouchableOpacity onPress={() => openLink(`tel:${association.phone}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
              <Phone size={18} color={colors.primary} />
              <View>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Téléphone</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{association.phone}</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity onPress={() => openLink(`mailto:${association.email}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
            <Mail size={18} color={colors.primary} />
            <View>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>Email</Text>
              <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{association.email}</Text>
            </View>
          </TouchableOpacity>

          {association.website ? (
            <TouchableOpacity onPress={() => openLink(association.website!)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
              <Globe size={18} color={colors.primary} />
              <View>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Site web</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{association.website}</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {(association.address || association.city) ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
              <MapPin size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Adresse</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                  {[association.address, association.city].filter(Boolean).join(", ")}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ marginHorizontal: 16, backgroundColor: colors.surface, borderRadius: 16, padding: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 8 }}>Comment les contacter</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
          Utilisez le téléphone, l'email ou le site web ci-dessus pour joindre directement l'association et confirmer votre prise en charge.
        </Text>
      </View>
    </ScrollView>
  );
}
