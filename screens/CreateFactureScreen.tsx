import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, AlertCircle, DollarSign, CalendarDays } from "lucide-react-native";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { factureService } from "../services/api";

function isValidDate(value: string): boolean {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

export default function CreateFactureScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateForm = (): boolean => {
    const amountValue = Number(amount);

    if (!invoiceNumber.trim()) {
      Alert.alert("Erreur", "Le numéro de facture est requis");
      return false;
    }
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      Alert.alert("Erreur", "Le montant doit être supérieur à 0");
      return false;
    }
    if (description.trim().length < 10) {
      Alert.alert("Erreur", "La description doit contenir au moins 10 caractères");
      return false;
    }
    if (!isValidDate(dueDate)) {
      Alert.alert("Erreur", "La date d'échéance doit être valide (YYYY-MM-DD)");
      return false;
    }

    const parsedDueDate = new Date(dueDate);
    parsedDueDate.setHours(23, 59, 59, 999);
    if (parsedDueDate < new Date()) {
      Alert.alert("Erreur", "La date d'échéance doit être future");
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const organizationId = (user as any)?.association_id || "";
      if (!organizationId) {
        Alert.alert("Erreur", "Aucune association liée à ce compte. Impossible de déposer la facture.");
        return;
      }

      const facture = await factureService.create({
        organization_id: organizationId,
        amount: Number(amount),
        tva_rate: 0,
        description: description.trim(),
        invoice_number: invoiceNumber.trim(),
        due_date: new Date(dueDate).toISOString(),
      });

      Alert.alert("✅ Succès", "La facture a été déposée avec succès!", [
        { text: "Voir la facture", onPress: () => navigation.navigate("FactureDetail", { factureId: facture.id }) },
        { text: "Retour à la liste", onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      const details = err.response?.data?.error?.details;
      const firstDetail = Array.isArray(details) && details.length > 0 ? details[0] : null;
      const message =
        firstDetail?.msg ||
        err.response?.data?.detail ||
        err.response?.data?.error?.message ||
        "Erreur lors de la création";
      Alert.alert("Erreur", message);
      console.error("Error creating facture:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, paddingTop: insets.top }}
      >
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <ArrowLeft size={24} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={{ fontSize: 14, color: colors.textSecondary }}>Nouvelle Facture</Text>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>Déposer une facture</Text>
          </View>
        </View>

        <View style={{ marginHorizontal: 16, marginBottom: 20, backgroundColor: colors.surface, borderRadius: 12, padding: 12, flexDirection: "row", gap: 12, borderLeftWidth: 4, borderLeftColor: colors.blue }}>
          <AlertCircle size={20} color={colors.blue} />
          <Text style={{ flex: 1, fontSize: 12, color: colors.text, lineHeight: 18 }}>
            Les utilisateurs pourront voir cette facture, suivre le reste à payer et proposer une contribution.
          </Text>
        </View>

        <View style={{ marginHorizontal: 16, gap: 16 }}>
          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>Numéro de facture *</Text>
            <TextInput
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, color: colors.text, backgroundColor: colors.background }}
              placeholder="Ex: INV-2024-001"
              placeholderTextColor={colors.textSecondary}
              value={invoiceNumber}
              onChangeText={setInvoiceNumber}
              editable={!isSubmitting}
            />
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>Montant TTC *</Text>
            <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.background }}>
              <DollarSign size={18} color={colors.textSecondary} />
              <TextInput
                style={{ flex: 1, paddingVertical: 12, marginLeft: 8, fontSize: 14, color: colors.text }}
                placeholder="0.00"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
                editable={!isSubmitting}
              />
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>TND</Text>
            </View>
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>Description / Raison *</Text>
            <TextInput
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, backgroundColor: colors.background, minHeight: 100, textAlignVertical: "top" }}
              placeholder="Ex: Frais vétérinaires pour urgence, traitement médical, etc..."
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
              editable={!isSubmitting}
            />
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>Date d'échéance *</Text>
            <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.background }}>
              <CalendarDays size={18} color={colors.textSecondary} />
              <TextInput
                style={{ flex: 1, paddingVertical: 12, marginLeft: 8, fontSize: 14, color: colors.text }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSecondary}
                value={dueDate}
                onChangeText={setDueDate}
                editable={!isSubmitting}
              />
            </View>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>Format attendu: 2026-05-01</Text>
          </View>
        </View>

        <View style={{ marginHorizontal: 16, marginTop: 24, marginBottom: 16, gap: 12 }}>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={isSubmitting}
            style={{ backgroundColor: isSubmitting ? colors.border : colors.primary, borderRadius: 12, paddingVertical: 16, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
          >
            {isSubmitting ? <ActivityIndicator size="small" color="white" /> : <Text style={{ color: "white", fontWeight: "700", fontSize: 16 }}>Déposer la facture</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.goBack()}
            disabled={isSubmitting}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 16, alignItems: "center" }}
          >
            <Text style={{ color: colors.text, fontWeight: "600", fontSize: 16 }}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
