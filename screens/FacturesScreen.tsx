import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FileText, TrendingUp, Clock, CheckCircle, AlertCircle, Plus } from "lucide-react-native";
import BadgeStatus from "../components/BadgeStatus";
import ScreenHeader from "../components/ScreenHeader";
import { factureService } from "../services/api";
import { Facture } from "../types";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { canAccessScreen, getUnauthorizedMessage } from "../utils/rolePermissions";
import { NotAuthorized } from "../components/NotAuthorized";
import { formatCurrency, formatDate } from "../utils/formatters";

const statusColors: Record<string, { bg: string; text: string; icon: any }> = {
  "Payée": { bg: "#16a34a15", text: "#16a34a", icon: CheckCircle },
  "En attente": { bg: "#ca8a0415", text: "#ca8a04", icon: Clock },
  "Annulée": { bg: "#dc262615", text: "#dc2626", icon: AlertCircle },
};

export default function FacturesScreen({ route, navigation }: any) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  
  // Check if user has permission to access Factures
  if (!canAccessScreen('Factures', user?.role)) {
    return (
      <NotAuthorized
        title="Accès refusé"
        message={getUnauthorizedMessage('Factures', user?.role)}
        showLogout={false}
      />
    );
  }
  
  const [factures, setFactures] = useState<Facture[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"toutes" | "Payée" | "En attente">("toutes");

  // Get filter mode from route params
  const filterMode = route?.params?.filterMode || "ALL_DATA";
  const isMyData = filterMode === "MY_DATA";
  
  // Check if user is admin or association
  const canCreateFacture = user?.role === "admin" || user?.role === "association";

  useEffect(() => {
    // Load on mount
    loadFactures();

    // Set up listener to reload when screen is focused
    const unsubscribe = navigation.addListener('focus', () => {
      loadFactures();
    });

    return unsubscribe;
  }, [navigation, isMyData, user?.association_id, user?.id]);

  const loadFactures = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data: any = await factureService.getAll({ skip: 0, limit: 50 });
      let factureList = Array.isArray(data) ? data : (data?.items || []);
      
      // Filter by current user if MY_DATA mode
      if (isMyData && (user?.association_id || user?.id)) {
        const organizationId = user?.association_id || user?.id;
        factureList = factureList.filter(
          (f: any) => f.organization_id === organizationId || f.created_by === user.id || f.user_id === user.id
        );
      }
      
      setFactures(factureList);
    } catch (err) {
      console.error("Erreur lors du chargement des factures:", err);
      setError("Impossible de charger les factures");
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = filter === "toutes" ? factures : factures.filter((f) => f.status === filter);
  const total = filtered.reduce((sum, f) => sum + (f.total_amount || f.amount), 0);

  if (isLoading && factures.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: colors.background }} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom, paddingTop: insets.top }}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <ScreenHeader
          title={isMyData ? "Mes factures prises en charge" : "Factures"}
          subtitle={isMyData ? "Factures de votre organisation" : "Gestion des factures vétérinaires"}
          colors={colors}
        />
      </View>

      <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: "row", gap: 10 }}>
        {canCreateFacture && (
          <TouchableOpacity
            onPress={() => navigation.navigate("CreateFacture")}
            style={{
              width: "100%",
              backgroundColor: colors.primary,
              borderRadius: 12,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Plus size={18} color="white" />
            <Text style={{ color: "white", fontWeight: "700", fontSize: 13 }}>Déposer une facture</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Total Card */}
      <View style={{ marginHorizontal: 16, marginTop: 12, marginBottom: 20, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2, borderLeftWidth: 4, borderLeftColor: colors.purple }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
          <View>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>
              Total {filter === "toutes" ? "des factures" : filter.toLowerCase()}
            </Text>
            <Text style={{ fontSize: 32, fontWeight: "bold", color: colors.purple }}>{formatCurrency(total)}</Text>
          </View>
          <View style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: colors.purple + "15", justifyContent: "center", alignItems: "center" }}>
            <TrendingUp size={28} color={colors.purple} />
          </View>
        </View>
      </View>

      {/* Filters */}
      <View style={{ paddingHorizontal: 16, marginBottom: 20 }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>Statut</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {["toutes", "Payée", "En attente"].map((f) => (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f as any)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: filter === f ? colors.purple : colors.surface,
                elevation: filter === f ? 2 : 0,
                borderWidth: filter === f ? 0 : 1,
                borderColor: colors.border,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: filter === f ? "600" : "500",
                  color: filter === f ? "white" : colors.text,
                }}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* List */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={{ gap: 12 }}>
          {filtered.length > 0 ? (
            filtered.map((facture) => {
              const statInfo = statusColors[facture.status] || statusColors["En attente"];
              const IconComponent = statInfo?.icon || AlertCircle;
              return (
                <TouchableOpacity
                  key={facture.id}
                  onPress={() => navigation.navigate("FactureDetail", { factureId: facture.id })}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 14,
                    elevation: 2,
                    overflow: "hidden",
                  }}
                >
                  {/* Header */}
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          backgroundColor: colors.purple + "15",
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <FileText size={22} color={colors.purple} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: "bold", color: colors.text, marginBottom: 2 }}>
                          {facture.invoice_number}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>{facture.description}</Text>
                      </View>
                    </View>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        backgroundColor: statInfo?.bg,
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <IconComponent size={16} color={statInfo?.text} />
                    </View>
                  </View>

                  {/* Montant TTC */}
                  <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 8, marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>Montant TTC</Text>
                      <Text style={{ fontSize: 13, fontWeight: "bold", color: colors.purple }}>
                        {formatCurrency(facture.total_amount || facture.amount)}
                      </Text>
                    </View>
                  </View>

                  {/* Footer */}
                  <View
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                      paddingTop: 12,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 2 }}>Créée le</Text>
                      <Text style={{ fontSize: 12, fontWeight: "500", color: colors.text }}>{formatDate(facture.created_at)}</Text>
                    </View>
                    <View>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 2 }}>Échéance</Text>
                      <Text style={{ fontSize: 12, fontWeight: "500", color: facture.status === "Payée" ? colors.green : colors.yellow }}>
                        {formatDate(facture.due_date)}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 2 }}>Statut</Text>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: statInfo?.text }}>
                        {facture.status}
                      </Text>
                    </View>
                  </View>

                  {facture.organization_id !== user?.association_id && (
                    <TouchableOpacity
                      onPress={() => navigation.navigate("AssociationContact", { associationId: facture.organization_id, factureNumber: facture.invoice_number })}
                      style={{
                        marginTop: 12,
                        backgroundColor: colors.primary,
                        borderRadius: 10,
                        paddingVertical: 10,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "white", fontSize: 13, fontWeight: "700" }}>Prendre en charge</Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>Aucune facture trouvée</Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
