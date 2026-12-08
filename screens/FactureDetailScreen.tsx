import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, AlertCircle, CheckCircle, Clock, XCircle, Building2, Phone, Mail, DollarSign, Save, Trash2, RefreshCw } from "lucide-react-native";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import BadgeStatus from "../components/BadgeStatus";
import { formatCurrency, formatDate } from "../utils/formatters";
import { factureService } from "../services/api";
import type { Contribution, FactureWithContributions } from "../types";

const statusMeta: Record<string, { color: string; bg: string; icon: any }> = {
  "En attente": { color: "#ca8a04", bg: "#ca8a0415", icon: Clock },
  "Acceptée": { color: "#16a34a", bg: "#16a34a15", icon: CheckCircle },
  "Refusée": { color: "#dc2626", bg: "#dc262615", icon: XCircle },
  "Annulée": { color: "#6b7280", bg: "#6b728015", icon: AlertCircle },
};

export default function FactureDetailScreen({ route, navigation }: any) {
  const { factureId } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [facture, setFacture] = useState<FactureWithContributions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paymentInput, setPaymentInput] = useState<string>("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [submittingDelete, setSubmittingDelete] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await factureService.getWithContributions(factureId);
      setFacture(data);
      setPaymentInput(""); // Reset input
      setError(null);
    } catch (err) {
      console.error("Error loading facture details:", err);
      setError("Impossible de charger les détails de la facture");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [factureId]);

  const isOwner = useMemo(() => {
    if (!facture || !user) return false;
    const isAdmin = user.role === "admin";
    const isAssociationOwner = Boolean(user.association_id) && facture.organization_id === user.association_id;
    // Legacy fallback: some old rows may have organization_id equal to a user id.
    const isLegacyOwner = facture.organization_id === user.id;
    return isAdmin || isAssociationOwner || isLegacyOwner;
  }, [facture, user]);

  const handleUpdatePayment = async () => {
    if (!paymentInput.trim() || !facture) return;

    const paidAmount = parseFloat(paymentInput);
    const totalAmount = Number(facture.total_amount ?? facture.amount ?? 0);

    // ✅ Validation
    if (isNaN(paidAmount) || paidAmount < 0) {
      Alert.alert("Erreur", "Veuillez entrer un montant valide");
      return;
    }

    if (paidAmount > totalAmount) {
      Alert.alert("Erreur", `Le montant payé ne peut pas dépasser le total (${formatCurrency(totalAmount)})`);
      return;
    }

    try {
      setSubmittingPayment(true);
      await factureService.updatePayment(factureId, paidAmount);
      Alert.alert("Succès", "Montant payé mis à jour");
      await loadData(); // Reload facture
    } catch (err: any) {
      const message = err?.response?.data?.detail || "Impossible de mettre à jour le paiement";
      Alert.alert("Erreur", message);
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!facture) return;

    const newStatus = facture.status === "PAYEE" ? "EN_ATTENTE" : "PAYEE";

    Alert.alert(
      "Changer le statut",
      `Êtes-vous sûr de vouloir passer la facture en "${newStatus === "PAYEE" ? "Payée" : "En attente"}" ?`,
      [
        { text: "Annuler", onPress: () => {}, style: "cancel" },
        {
          text: "Confirmer",
          onPress: async () => {
            try {
              setSubmittingStatus(true);
              await factureService.updateStatus(factureId, newStatus as "EN_ATTENTE" | "PAYEE");
              Alert.alert("Succès", "Statut mis à jour");
              await loadData();
            } catch (err: any) {
              const message = err?.response?.data?.detail || "Impossible de mettre à jour le statut";
              Alert.alert("Erreur", message);
            } finally {
              setSubmittingStatus(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteFacture = async () => {
    Alert.alert(
      "Supprimer la facture",
      "Cette action est irréversible. Êtes-vous sûr de vouloir supprimer cette facture ?",
      [
        { text: "Annuler", onPress: () => {}, style: "cancel" },
        {
          text: "Supprimer",
          onPress: async () => {
            try {
              setSubmittingDelete(true);
              await factureService.delete(factureId);
              Alert.alert("Succès", "Facture supprimée");
              navigation.goBack();
            } catch (err: any) {
              const message = err?.response?.data?.detail || "Impossible de supprimer la facture";
              Alert.alert("Erreur", message);
            } finally {
              setSubmittingDelete(false);
            }
          },
          style: "destructive",
        },
      ]
    );
  };

  const totalToCover = Number(facture?.total_amount ?? facture?.amount ?? 0);
  const paidAmount = Number(facture?.paid_amount ?? 0);
  const remainingAmount = Math.max(0, totalToCover - paidAmount);
  const coveragePercent = useMemo(() => {
    if (!totalToCover) return 0;
    return Math.min(100, Math.round((paidAmount / totalToCover) * 100));
  }, [paidAmount, totalToCover]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !facture) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <TouchableOpacity style={{ marginLeft: 16, marginBottom: 16 }} onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24 }}>
          <AlertCircle size={64} color={colors.red} style={{ marginBottom: 16 }} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 8 }}>Erreur de chargement</Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: "center", marginBottom: 20 }}>{error}</Text>
          <TouchableOpacity onPress={loadData} style={{ backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 }}>
            <Text style={{ color: "white", fontWeight: "700" }}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const grouped = facture.contributions ?? [];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <ArrowLeft size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>Détail de facture</Text>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>{facture.invoice_number}</Text>
          </View>
        </View>

        <View style={{ marginHorizontal: 16, marginBottom: 18, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2, borderLeftWidth: 4, borderLeftColor: colors.purple }}>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Association / Vétérinaire</Text>
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 12 }}>{facture.organization_id}</Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Description</Text>
          <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 12 }}>{facture.description}</Text>

          <View style={{ backgroundColor: colors.background, borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Montant TTC</Text>
              <Text style={{ fontSize: 14, fontWeight: "800", color: colors.purple }}>{formatCurrency(totalToCover)}</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>Créée le</Text>
              <Text style={{ fontSize: 12, color: colors.text }}>{formatDate(facture.created_at)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>Échéance</Text>
              <Text style={{ fontSize: 12, color: colors.text }}>{formatDate(facture.due_date)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>Statut</Text>
              <BadgeStatus status={facture.status} />
            </View>
          </View>
        </View>

        {/* ✅ NEW: Action buttons (only for owner) */}
        {isOwner && (
          <View style={{ marginHorizontal: 16, marginBottom: 18, flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={handleToggleStatus}
              disabled={submittingStatus}
              style={{
                flex: 1,
                backgroundColor: facture.status === "PAYEE" ? colors.yellow : colors.green,
                borderRadius: 12,
                paddingVertical: 12,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 8,
                opacity: submittingStatus ? 0.6 : 1,
              }}
            >
              {submittingStatus ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <RefreshCw size={18} color="white" />
              )}
              <Text style={{ color: "white", fontWeight: "700", fontSize: 13 }}>
                {facture.status === "PAYEE" ? "Marquer impayée" : "Marquer payée"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDeleteFacture}
              disabled={submittingDelete}
              style={{
                flex: 1,
                backgroundColor: colors.red,
                borderRadius: 12,
                paddingVertical: 12,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 8,
                opacity: submittingDelete ? 0.6 : 1,
              }}
            >
              {submittingDelete ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Trash2 size={18} color="white" />
              )}
              <Text style={{ color: "white", fontWeight: "700", fontSize: 13 }}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ marginHorizontal: 16, marginBottom: 18, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 10 }}>Reste à payer / financement</Text>
          <View style={{ height: 8, borderRadius: 999, backgroundColor: colors.background, overflow: "hidden", marginBottom: 10 }}>
            <View style={{ height: "100%", width: `${coveragePercent}%`, backgroundColor: coveragePercent >= 100 ? colors.green : colors.primary }} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>Pourcentage de couverture</Text>
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text }}>{coveragePercent}%</Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: "800", color: colors.text }}>Reste à financer :</Text>
            <Text style={{ fontSize: 14, fontWeight: "800", color: remainingAmount <= 0 ? colors.green : colors.red }}>{formatCurrency(remainingAmount)}</Text>
          </View>
        </View>

        {grouped.length > 0 && (
          <View style={{ marginHorizontal: 16, marginBottom: 18 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 10 }}>Contributions reçues</Text>
            <View style={{ gap: 10 }}>
              {grouped.map((item: Contribution) => {
                const meta = statusMeta[item.status] || statusMeta["En attente"];
                const Icon = meta.icon;
                return (
                  <View key={item.id} style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 12, borderLeftWidth: 4, borderLeftColor: meta.color }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                        <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: meta.bg, justifyContent: "center", alignItems: "center" }}>
                          <Icon size={18} color={meta.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{item.contributor_name}</Text>
                          <Text style={{ fontSize: 11, color: colors.textSecondary }}>{item.contributor_phone || item.contributor_email}</Text>
                        </View>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={{ fontSize: 13, fontWeight: "800", color: colors.text }}>{formatCurrency(Number(item.proposed_amount))}</Text>
                        <Text style={{ fontSize: 11, fontWeight: "700", color: meta.color }}>{item.status}</Text>
                      </View>
                    </View>
                    {item.description ? <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic" }}>{item.description}</Text> : null}
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8 }}>{formatDate(item.created_at)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ✅ NEW: Payment Management Section (only for owner) */}
        {isOwner && (
          <View style={{ marginHorizontal: 16, marginBottom: 18, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2, borderLeftWidth: 4, borderLeftColor: colors.green }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <DollarSign size={20} color={colors.green} />
              <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text }}>Gestion du paiement</Text>
            </View>

            {/* Current payment info */}
            <View style={{ backgroundColor: colors.background, borderRadius: 10, padding: 12, marginBottom: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Total TTC</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>{formatCurrency(totalToCover)}</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Montant payé</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.green }}>{formatCurrency(Number(facture?.paid_amount ?? 0))}</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.text }}>Reste à payer</Text>
                <Text style={{ fontSize: 13, fontWeight: "800", color: remainingAmount <= 0 ? colors.green : colors.red }}>{formatCurrency(remainingAmount)}</Text>
              </View>
            </View>

            {/* Status display */}
            <View style={{ marginBottom: 14 }}>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>Statut</Text>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <BadgeStatus status={facture?.status || "EN_ATTENTE"} />
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 8 }}>
                  {facture?.status === "PAYEE" ? "Facture complètement payée" : "Facture en attente de paiement"}
                </Text>
              </View>
            </View>

            {/* Payment input form */}
            <View style={{ marginBottom: 12 }}>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>Mettre à jour le montant payé</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TextInput
                  placeholder="Montant payé"
                  placeholderTextColor={colors.textSecondary}
                  value={paymentInput}
                  onChangeText={setPaymentInput}
                  keyboardType="decimal-pad"
                  editable={!submittingPayment}
                  style={{
                    flex: 1,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 14,
                    color: colors.text,
                    backgroundColor: colors.background,
                  }}
                />
                <TouchableOpacity
                  onPress={handleUpdatePayment}
                  disabled={!paymentInput.trim() || submittingPayment}
                  style={{
                    backgroundColor: submittingPayment ? colors.border : colors.green,
                    borderRadius: 10,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  {submittingPayment ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Save size={18} color="white" />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>
                Entrez le montant total payé. Le statut se mettra à jour automatiquement.
              </Text>
            </View>

            {remainingAmount <= 0 && (
              <View style={{ backgroundColor: colors.greenLight, borderRadius: 10, padding: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <CheckCircle size={16} color={colors.green} />
                <Text style={{ flex: 1, fontSize: 12, color: colors.green, fontWeight: "600" }}>Facture complètement payée</Text>
              </View>
            )}
          </View>
        )}

        {facture.organization_id !== user?.association_id && (
          <View style={{ marginHorizontal: 16, marginBottom: 18 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 10 }}>Contacter l'association</Text>
            <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2, gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primaryLight, justifyContent: "center", alignItems: "center" }}>
                  <Building2 size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, color: colors.textSecondary }}>Association propriétaire</Text>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: colors.text }}>{facture.organization_id}</Text>
                </View>
              </View>

              <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
                Ouvrez la page de contact pour obtenir le téléphone, l'email et l'adresse de l'association liée à cette facture.
              </Text>

              <TouchableOpacity
                onPress={() => navigation.navigate("AssociationContact", { associationId: facture.organization_id, factureNumber: facture.invoice_number })}
                style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
              >
                <Mail size={18} color="white" />
                <Text style={{ color: "white", fontWeight: "800", fontSize: 14 }}>Voir les infos de contact</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
