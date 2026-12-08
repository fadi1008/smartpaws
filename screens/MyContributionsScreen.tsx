import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, FileText, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react-native";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import ScreenHeader from "../components/ScreenHeader";
import { formatCurrency, formatDate } from "../utils/formatters";
import { contributionService } from "../services/api";
import type { Contribution } from "../types";

const statusMeta: Record<string, { color: string; bg: string; icon: any }> = {
  "En attente": { color: "#ca8a04", bg: "#ca8a0415", icon: Clock },
  "Acceptée": { color: "#16a34a", bg: "#16a34a15", icon: CheckCircle },
  "Refusée": { color: "#dc2626", bg: "#dc262615", icon: XCircle },
  "Annulée": { color: "#6b7280", bg: "#6b728015", icon: AlertCircle },
};

export default function MyContributionsScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadContributions = async () => {
    try {
      setLoading(true);
      const data = await contributionService.getMe();
      setContributions(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error loading my contributions:", error);
      setContributions([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadContributions();
  }, []);

  const totalProposed = contributions.reduce((sum, item) => sum + Number(item.proposed_amount || 0), 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadContributions(); }} />}
    >
      <View style={{ paddingHorizontal: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, color: colors.textSecondary }}>Mes participations</Text>
          <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>Historique des contributions</Text>
        </View>
      </View>

      <View style={{ marginHorizontal: 16, marginBottom: 16, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2 }}>
        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Total proposé</Text>
        <Text style={{ fontSize: 28, fontWeight: "800", color: colors.purple }}>{formatCurrency(totalProposed)}</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
          {contributions.length} demande(s) envoyée(s) par {user?.name}
        </Text>
      </View>

      {loading ? (
        <View style={{ marginTop: 40, alignItems: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : contributions.length === 0 ? (
        <View style={{ marginTop: 48, alignItems: "center", paddingHorizontal: 24 }}>
          <FileText size={48} color={colors.textSecondary} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text, marginTop: 12, marginBottom: 6 }}>
            Aucune contribution
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
            Vous n'avez pas encore proposé de prise en charge sur une facture.
          </Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {contributions.map((item) => {
            const meta = statusMeta[item.status] || statusMeta["En attente"];
            const StatusIcon = meta.icon;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => navigation.navigate("FactureDetail", { factureId: item.facture_id })}
                style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14, elevation: 2 }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.purple + "15", justifyContent: "center", alignItems: "center" }}>
                      <FileText size={20} color={colors.purple} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{item.contributor_name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>{item.contributor_email}</Text>
                    </View>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, backgroundColor: meta.bg, flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <StatusIcon size={12} color={meta.color} />
                    <Text style={{ fontSize: 11, fontWeight: "700", color: meta.color }}>{item.status}</Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>Montant proposé</Text>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{formatCurrency(Number(item.proposed_amount))}</Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>Envoyée le</Text>
                  <Text style={{ fontSize: 12, color: colors.text }}>{formatDate(item.created_at)}</Text>
                </View>
                {item.response_message ? (
                  <View style={{ marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.background }}>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Réponse</Text>
                    <Text style={{ fontSize: 12, color: colors.text }}>{item.response_message}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
