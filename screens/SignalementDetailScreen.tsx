import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  TextInput,
  Platform,
  Modal,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/core";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { useNotifications } from "../hooks/useNotifications";
import { signalementService, userService } from "../services/api";
import { Signalement, User } from "../types";
import { formatDate } from "../utils/formatters";

// 🎨 Emoji mappings for dynamic display
const ANIMAL_EMOJIS: Record<string, string> = {
  "chien": "🐶",
  "chat": "🐱",
  "oiseau": "🦅",
  "lapin": "🐰",
  "renard": "🦊",
  "hérisson": "🦔",
  "écureuil": "🐿️",
  "souris": "🐭",
  "rat": "🐀",
  "hamster": "🐹",
  "cochon d'inde": "🐹",
  "tortue": "🐢",
  "lézard": "🦎",
  "serpent": "🐍",
  "poisson": "🐠",
  "grenouille": "🐸",
  "insecte": "🦗",
  "araignée": "🕷️",
};

const getAnimalEmoji = (species?: string): string => {
  if (!species) return "🐾";
  return ANIMAL_EMOJIS[species.toLowerCase()] || "🐾";
};

const statusColors: Record<string, { bg: string; text: string; emoji: string }> = {
  "En attente": { bg: "#ca8a0415", text: "#ca8a04", emoji: "⏳" },
  "EN_ATTENTE": { bg: "#ca8a0415", text: "#ca8a04", emoji: "⏳" },  // ✅ NEW
  "Assignée": { bg: "#2563eb15", text: "#2563eb", emoji: "👤" },
  "ASSIGNE": { bg: "#2563eb15", text: "#2563eb", emoji: "👤" },  // ✅ NEW
  "Traitée": { bg: "#16a34a15", text: "#16a34a", emoji: "✅" },
  "EN_COURS": { bg: "#16a34a15", text: "#16a34a", emoji: "✅" },  // ✅ NEW
  "Fermée": { bg: "#86869015", text: "#868690", emoji: "🔒" },
  "RESOLU": { bg: "#86869015", text: "#868690", emoji: "🔒" },  // ✅ NEW
};

const priorityColors: Record<string, { bg: string; text: string; emoji: string }> = {
  "Basse": { bg: "#2563eb15", text: "#2563eb", emoji: "🟢" },
  "Normale": { bg: "#16a34a15", text: "#16a34a", emoji: "🟡" },
  "Haute": { bg: "#f59e0b15", text: "#f59e0b", emoji: "⚠️" },
  "Critique": { bg: "#dc262615", text: "#dc2626", emoji: "🔴" },
};

export default function SignalementDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { invalidateAndRefetch: invalidateAndRefetchNotifications } = useNotifications();
  const insets = useSafeAreaInsets();

  const signalementInitial: Signalement = route.params?.signalement;
  const [signalement, setSignalement] = useState<Signalement | null>(signalementInitial); // ✅ NEW: Manage signalement state
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPerformingAction, setIsPerformingAction] = useState(false);  // ✅ NEW: For workflow actions
  const [successMessage, setSuccessMessage] = useState("");
  const [deleteSuccessMessage, setDeleteSuccessMessage] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [reporterInfo, setReporterInfo] = useState<User | null>(null);
  const [isLoadingReporter, setIsLoadingReporter] = useState(false);
  const [remainingMinutes, setRemainingMinutes] = useState<number | null>(null);  // ⏰ NEW: Timer countdown

  const [formData, setFormData] = useState({
    description: signalement?.description || "",
    species: signalement?.species || "Chat",
    priority: signalement?.priority || "Normale",
    region: signalement?.region || "",
    location_details: signalement?.location_details || "",
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (signalementInitial) {
      setSignalement(signalementInitial);
      console.log("📥 SIGNALEMENT RECEIVED:", {
        id: signalementInitial.id,
        reporter_id: signalementInitial.reporter_id,
        species: signalementInitial.species,
        description: signalementInitial.description,
        status: signalementInitial.status,
      });
      setFormData({
        description: signalementInitial.description,
        species: signalementInitial.species,
        priority: signalementInitial.priority,
        region: signalementInitial.region || "",
        location_details: signalementInitial.location_details || "",
      });
    }
  }, [signalementInitial]);

  // ⏰ NEW: Timer countdown when status is ASSIGNE
  useEffect(() => {
    if (!signalement || (signalement.status !== "ASSIGNE" && signalement.status !== "Assignée") || !signalement.expires_at) {
      setRemainingMinutes(null);
      return;
    }

    const updateTimer = () => {
      const now = new Date();
      const expiresAt = new Date(signalement.expires_at as string);
      const diffMs = expiresAt.getTime() - now.getTime();
      const diffMinutes = Math.ceil(diffMs / 60000);

      if (diffMinutes <= 0) {
        setRemainingMinutes(null);
      } else {
        setRemainingMinutes(diffMinutes);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [signalement?.status, signalement?.expires_at, signalement]);

  const loadReporterInfo = async () => {
    if (!signalement?.reporter_id) return;
    try {
      setIsLoadingReporter(true);
      const data: any = await userService.getUserById(signalement.reporter_id);
      setReporterInfo(data);
    } catch (err) {
      console.error("Error loading reporter info:", err);
      Alert.alert("Erreur", "Impossible de charger les infos du signaleur");
    } finally {
      setIsLoadingReporter(false);
    }
  };

  const handleViewContact = () => {
    setShowContactModal(true);
    if (!reporterInfo) {
      loadReporterInfo();
    }
  };

  const handleCallReporter = () => {
    if (reporterInfo?.phone) {
      Linking.openURL(`tel:${reporterInfo.phone}`);
    } else {
      Alert.alert("Information", "Le numéro de téléphone n'est pas disponible");
    }
  };

  const canEditSignalement = (): boolean => {
    if (!signalement || !user?.id) {
      return false;
    }
    return signalement.reporter_id === user.id;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.description.trim()) {
      newErrors.description = "La description est obligatoire";
    } else if (formData.description.length < 10) {
      newErrors.description = "La description doit contenir au moins 10 caractères";
    }
    if (!formData.region.trim()) {
      newErrors.region = "La région est obligatoire";
    }
    if (!formData.location_details.trim()) {
      newErrors.location_details = "Les détails de localisation sont obligatoires";
    }
    setFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    if (!validateForm()) return;
    try {
      setIsSaving(true);
      await signalementService.update(signalement.id, {
        description: formData.description.trim(),
        species: formData.species as any,
        priority: formData.priority as any,
        region: formData.region.trim(),
        location_details: formData.location_details.trim(),
      });
      setSuccessMessage("✅ Modifié avec succès");
      setTimeout(() => {
        setIsEditing(false);
        setSuccessMessage("");
      }, 2000);
    } catch (err: any) {
      Alert.alert("Erreur", "Impossible de mettre à jour le signalement");
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    try {
      setIsSaving(true);
      setShowDeleteModal(false);
      await signalementService.delete(signalement.id);
      setDeleteSuccessMessage("✅ Suppression réussie");
      setTimeout(() => {
        setIsSaving(false);
        navigation.goBack();
      }, 2000);
    } catch (err: any) {
      const errorMessage = err?.response?.status === 403
        ? "Permission refusée - Vous ne pouvez supprimer que vos propres signalements"
        : err?.response?.status === 404
        ? "Le signalement n'a pas été trouvé"
        : "Impossible de supprimer le signalement";
      alert("❌ Erreur de suppression\n\n" + errorMessage);
      setIsSaving(false);
    }
  };

  // ✅ NEW: Workflow Action Handlers
  const handleTakeCharge = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    try {
      setIsPerformingAction(true);
      const updated = await signalementService.takeCharge(signalement.id);
      setSignalement(updated); // ✅ Update state immediately
      
      // 🔔 Refresh notifications IMMEDIATELY (wait for it to complete before showing alert)
      console.log("🔔 Refreshing notifications after take charge...");
      await invalidateAndRefetchNotifications();
      console.log("✅ Notifications refreshed successfully");
      
      Alert.alert("✅ Succès", "Vous avez pris en charge ce signalement.\nVous avez 15 minutes pour confirmer votre présence.");
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "Impossible de prendre en charge ce signalement";
      Alert.alert("❌ Erreur", errorMsg);
    } finally {
      setIsPerformingAction(false);
    }
  };

  const handleConfirmPresence = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    try {
      setIsPerformingAction(true);
      const updated = await signalementService.confirmPresence(signalement.id);
      setSignalement(updated); // ✅ Update state immediately
      Alert.alert("✅ Succès", "Votre présence a été confirmée.\nVous pouvez maintenant traiter le signalement.");
      
      // 🔔 Refresh notifications immediately
      await invalidateAndRefetchNotifications();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "Impossible de confirmer votre présence";
      Alert.alert("❌ Erreur", errorMsg);
    } finally {
      setIsPerformingAction(false);
    }
  };

  const handleMarkResolved = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    try {
      setIsPerformingAction(true);
      const updated = await signalementService.markResolved(signalement.id);
      setSignalement(updated); // ✅ Update state immediately
      Alert.alert("✅ Succès", "Le signalement a été marqué comme résolu.");
      
      // 🔔 Refresh notifications immediately
      await invalidateAndRefetchNotifications();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.detail || "Impossible de marquer comme résolu";
      Alert.alert("❌ Erreur", errorMsg);
    } finally {
      setIsPerformingAction(false);
    }
  };

  const handleCancelAssignment = async () => {
    if (!signalement) {
      Alert.alert("Erreur", "Le signalement n'est pas chargé");
      return;
    }
    Alert.alert(
      "Annuler l'assignation",
      "Êtes-vous sûr de vouloir relâcher ce signalement pour un autre bénévole?",
      [
        { text: "Annuler", onPress: () => {} },
        {
          text: "Confirmer",
          onPress: async () => {
            try {
              setIsPerformingAction(true);
              const updated = await signalementService.cancelAssignment(signalement.id);
              setSignalement(updated); // ✅ Update state immediately
              Alert.alert("✅ Succès", "L'assignation a été annulée. Le signalal est maintenant disponible.");
              
              // 🔔 Refresh notifications immediately
              await invalidateAndRefetchNotifications();
              
              setTimeout(() => {
                navigation.replace("SignalementDetail", { signalement: updated });
              }, 1500);
            } catch (err: any) {
              const errorMsg = err?.response?.data?.detail || "Impossible d'annuler l'assignation";
              Alert.alert("❌ Erreur", errorMsg);
            } finally {
              setIsPerformingAction(false);
            }
          },
          style: "destructive",
        },
      ]
    );
  };

  // ✅ NEW: Helper to determine what buttons to show
  const getWorkflowButtons = () => {
    if (!user || !signalement) return null; // ✅ Proper null guard
    
    const status = signalement.status;
    const isIntervenant = user.role === "benevole" || user.role === "association" || user.role === "admin";
    const isAssignedToUser = signalement.assigned_to_id === user.id;
    const isReporter = signalement.reporter_id === user.id;

    // Reporter can't take actions
    if (isReporter) return null;

    // Only intervenants can take action
    if (!isIntervenant) return null;

    // NEW STATUS SYSTEM: EN_ATTENTE | ASSIGNE | EN_COURS | RESOLU
    // Also support OLD FORMAT: "En attente", "Assignée", "Traitée", "Fermée"
    if (status === "EN_ATTENTE" || status === "En attente") {
      return (
        <TouchableOpacity
          onPress={handleTakeCharge}
          disabled={isPerformingAction}
          style={{
            backgroundColor: "#2563eb",
            borderRadius: 12,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: isPerformingAction ? 0.6 : 1,
          }}
        >
          {isPerformingAction ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <Text style={{ fontSize: 14 }}>📋</Text>
              <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Prendre en charge</Text>
            </>
          )}
        </TouchableOpacity>
      );
    }

    if ((status === "ASSIGNE" || status === "Assignée") && isAssignedToUser) {
      return (
        <View style={{ gap: 10 }}>
          {/* ⏰ NEW: Timer Display */}
          {remainingMinutes !== null && (
            <View
              style={{
                backgroundColor: remainingMinutes <= 3 ? "#dc262615" : "#f59e0b15",
                borderRadius: 12,
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderLeftWidth: 4,
                borderLeftColor: remainingMinutes <= 3 ? "#dc2626" : "#f59e0b",
              }}
            >
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>⏰ Temps restant</Text>
              <Text style={{ fontSize: 16, fontWeight: "700", color: remainingMinutes <= 3 ? "#dc2626" : "#f59e0b" }}>
                {remainingMinutes} minute{remainingMinutes > 1 ? "s" : ""} restante{remainingMinutes > 1 ? "s" : ""}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>Confirmez votre présence avant expiration</Text>
            </View>
          )}
          <TouchableOpacity
            onPress={handleConfirmPresence}
            disabled={isPerformingAction}
            style={{
              backgroundColor: "#16a34a",
              borderRadius: 12,
              paddingVertical: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: isPerformingAction ? 0.6 : 1,
            }}
          >
            {isPerformingAction ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Text style={{ fontSize: 14 }}>✅</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Confirmer présence</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleCancelAssignment}
            disabled={isPerformingAction}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 12,
              paddingVertical: 12,
              borderWidth: 1.5,
              borderColor: colors.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: isPerformingAction ? 0.6 : 1,
            }}
          >
            <Text style={{ fontSize: 14 }}>❌</Text>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>Annuler assignation</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if ((status === "EN_COURS" || status === "Traitée") && isAssignedToUser) {
      return (
        <TouchableOpacity
          onPress={handleMarkResolved}
          disabled={isPerformingAction}
          style={{
            backgroundColor: "#16a34a",
            borderRadius: 12,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: isPerformingAction ? 0.6 : 1,
          }}
        >
          {isPerformingAction ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <Text style={{ fontSize: 14 }}>🎉</Text>
              <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Marquer comme résolu</Text>
            </>
          )}
        </TouchableOpacity>
      );
    }

    return null;
  };

  // 🎨 Dynamically get status/priority colors (will update when signalement changes)
  const getStatusColor = () => {
    if (!signalement?.status) return statusColors["En attente"];
    return statusColors[signalement.status] || statusColors["En attente"];
  };
  const getPriorityColor = () => {
    if (!formData.priority) return priorityColors["Normale"];
    return priorityColors[formData.priority] || priorityColors["Normale"];
  };
  
  const statusColor = getStatusColor();
  const priorityColor = getPriorityColor();
  
  // 📅 Format date with time
  const formatDateWithTime = (dateStr?: string) => {
    if (!dateStr) return "Non spécifiée";
    const date = new Date(dateStr);
    const dateFormatted = date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const timeFormatted = date.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dateFormatted} à ${timeFormatted}`;
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, paddingTop: insets.top }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
            marginTop: 12,
          }}
        >
          <TouchableOpacity
            onPress={() => (isEditing ? setIsEditing(false) : navigation.goBack())}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 8,
              marginLeft: -8,
            }}
          >
            <Text style={{ fontSize: 18 }}>←</Text>
            <Text style={{ fontSize: 15, color: colors.primary, marginLeft: 6, fontWeight: "700" }}>Retour</Text>
          </TouchableOpacity>

          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>
            {isEditing ? "Modifier" : "Détails"}
          </Text>

          <View style={{ width: 40 }} />
        </View>

        {!isEditing ? (
          <View>
            <View
              style={{
                backgroundColor: statusColor.bg,
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
                borderLeftWidth: 4,
                borderLeftColor: statusColor.text,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 2, fontWeight: "600" }}>Statut</Text>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: statusColor.text }}>
                    {statusColor.emoji}
                  </Text>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: statusColor.text }}>
                    {signalement?.status}
                  </Text>
                </View>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: statusColor.bg,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 22 }}>{statusColor.emoji}</Text>
                </View>
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginBottom: 6 }}>Titre</Text>
              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, lineHeight: 22 }}>
                  {signalement?.description}
                </Text>
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginBottom: 8 }}>Informations</Text>
              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14, gap: 12 }}>
                <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 12 }}>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4, fontWeight: "600" }}>Type d'animal</Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>
                    {signalement?.species}
                  </Text>
                </View>

                <View>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4, fontWeight: "600" }}>Priorité</Text>
                  <View
                    style={{
                      backgroundColor: priorityColor.bg,
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 6,
                      alignSelf: "flex-start",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: priorityColor.text }}>
                      {priorityColor.emoji}
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: "700", color: priorityColor.text }}>
                      {signalement?.priority}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={{ gap: 12, marginBottom: 16 }}>
              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6, fontWeight: "600" }}>Région</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 14 }}>📍</Text>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, lineHeight: 20 }}>
                    {signalement?.region || "Non spécifiée"}
                  </Text>
                </View>
              </View>

              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6, fontWeight: "600" }}>Localisation détaillée</Text>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                  <Text style={{ fontSize: 14, marginTop: 2 }}>🗺️</Text>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, lineHeight: 20, flex: 1 }}>
                    {signalement?.location_details || (signalement?.location || "Non spécifiée")}
                  </Text>
                </View>
              </View>

              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6, fontWeight: "600" }}>Date du signalement</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 14 }}>📅</Text>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
                    {formatDateWithTime(signalement?.created_at)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginBottom: 8 }}>Description détaillée</Text>
              <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 14 }}>
                <Text style={{ fontSize: 14, color: colors.text, lineHeight: 22, fontWeight: "500" }}>
                  {signalement?.description}
                </Text>
              </View>
            </View>

            {/* ✅ NEW: Workflow Action Buttons */}
            {getWorkflowButtons() && (
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginBottom: 8 }}>Actions</Text>
                <View style={{ gap: 10 }}>
                  {getWorkflowButtons()}
                </View>
              </View>
            )}

            {/* View Contact Button - Available for benevole, association, admin */}
            {user?.id && user.id !== signalement?.reporter_id && (user?.role === "benevole" || user?.role === "association" || user?.role === "admin") && (
              <View style={{ gap: 10, marginBottom: 32 }}>
                <TouchableOpacity
                  onPress={handleViewContact}
                  style={{
                    backgroundColor: colors.primary + "15",
                    borderRadius: 12,
                    paddingVertical: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    borderWidth: 1.5,
                    borderColor: colors.primary,
                  }}
                >
                  <Text style={{ fontSize: 14 }}>📞</Text>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>Voir contact du signaleur</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={{ marginBottom: 32 }}>
            {/* Header Section */}
            <View style={{ marginBottom: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Text style={{ fontSize: 24 }}>✏️</Text>
                <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>Modifier le signalement</Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: "500", marginLeft: 32 }}>Mettez à jour les informations du signalement</Text>
            </View>

            {/* Description Input */}
            <View style={{ marginBottom: 20 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ fontSize: 16 }}>📝</Text>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Description</Text>
                </View>
                <View
                  style={{
                    backgroundColor: formData.description.length < 10 ? colors.red + "15" : "#16a34a15",
                    borderRadius: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: formData.description.length < 10 ? colors.red : "#16a34a",
                    }}
                  >
                    {formData.description.length || "0"}/500
                  </Text>
                </View>
              </View>
              <View
                style={{
                  borderWidth: formErrors.description ? 2 : 1,
                  borderColor: formErrors.description ? colors.red : colors.border,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  backgroundColor: colors.surface,
                  minHeight: 120,
                  shadowColor: formErrors.description ? colors.red : colors.primary,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: formErrors.description ? 0.1 : 0.05,
                  shadowRadius: 3,
                  elevation: 2,
                }}
              >
                <TextInput
                  placeholder="Décrivez le signalement en détail..."
                  value={formData.description}
                  onChangeText={(text) => {
                    setFormData({ ...formData, description: text });
                    if (formErrors.description) setFormErrors({ ...formErrors, description: "" });
                  }}
                  multiline
                  numberOfLines={5}
                  maxLength={500}
                  style={{ fontSize: 14, color: colors.text, fontWeight: "500" }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
              {formErrors.description && (
                <Text style={{ fontSize: 12, color: colors.red, marginTop: 8, fontWeight: "600" }}>
                  {formErrors.description}
                </Text>
              )}
            </View>

            {/* Species Selection */}
            <View style={{ marginBottom: 20 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <Text style={{ fontSize: 16 }}>🐾</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Type d'animal</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {["Chat", "Chien", "Oiseau", "Lapin", "Autre"].map((species) => (
                  <TouchableOpacity
                    key={species}
                    onPress={() => setFormData({ ...formData, species: species as any })}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 2,
                      borderColor: formData.species === species ? colors.primary : colors.border,
                      backgroundColor: formData.species === species ? colors.primary + "15" : colors.surface,
                      shadowColor: formData.species === species ? colors.primary : "transparent",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: formData.species === species ? 0.15 : 0,
                      shadowRadius: 3,
                      elevation: formData.species === species ? 3 : 0,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: formData.species === species ? colors.primary : colors.text,
                      }}
                    >
                      {species}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Location Input */}
            <View style={{ marginBottom: 20 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <Text style={{ fontSize: 16 }}>📍</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Localisation</Text>
              </View>
              <View
                style={{
                  borderWidth: formErrors.location_details ? 2 : 1,
                  borderColor: formErrors.location_details ? colors.red : colors.border,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  backgroundColor: colors.surface,
                  shadowColor: formErrors.location_details ? colors.red : colors.primary,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: formErrors.location_details ? 0.1 : 0.05,
                  shadowRadius: 3,
                  elevation: 2,
                }}
              >
                <TextInput
                  placeholder="Ex: Rue de la Paix, 123..."
                  value={formData.location_details}
                  onChangeText={(text) => {
                    setFormData({ ...formData, location_details: text });
                    if (formErrors.location_details) setFormErrors({ ...formErrors, location_details: "" });
                  }}
                  style={{ fontSize: 14, color: colors.text, fontWeight: "500" }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
              {formErrors.location_details && (
                <Text style={{ fontSize: 12, color: colors.red, marginTop: 8, fontWeight: "600" }}>
                  {formErrors.location_details}
                </Text>
              )}
            </View>

            {/* Priority Selection */}
            <View style={{ marginBottom: 28 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <Text style={{ fontSize: 16 }}>⚡</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Priorité</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {["Basse", "Normale", "Haute", "Critique"].map((priority) => {
                  const pColor = priorityColors[priority];
                  return (
                    <TouchableOpacity
                      key={priority}
                      onPress={() => setFormData({ ...formData, priority: priority as any })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 10,
                        borderWidth: 2,
                        borderColor: formData.priority === priority ? pColor.text : colors.border,
                        backgroundColor: formData.priority === priority ? pColor.bg : colors.surface,
                        shadowColor: formData.priority === priority ? pColor.text : "transparent",
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: formData.priority === priority ? 0.15 : 0,
                        shadowRadius: 3,
                        elevation: formData.priority === priority ? 3 : 0,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <Text style={{ fontSize: 12 }}>{pColor.emoji}</Text>
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: "700",
                            color: formData.priority === priority ? pColor.text : colors.text,
                          }}
                        >
                          {priority}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Success Message */}
            {successMessage && (
              <View
                style={{
                  backgroundColor: "#16a34a15",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginBottom: 12,
                  borderLeftWidth: 4,
                  borderLeftColor: "#16a34a",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Text style={{ fontSize: 16 }}>✅</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#16a34a", flex: 1 }}>
                  {successMessage}
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={{ gap: 10 }}>
              <TouchableOpacity
                onPress={handleSave}
                disabled={isSaving}
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  opacity: isSaving ? 0.6 : 1,
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 8,
                  shadowColor: colors.primary,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 6,
                  elevation: 4,
                }}
              >
                <Text style={{ fontSize: 16 }}>💾</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>
                  {isSaving ? "Enregistrement..." : "Enregistrer les modifications"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setIsEditing(false)}
                disabled={isSaving}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  borderWidth: 1.5,
                  borderColor: colors.border,
                  opacity: isSaving ? 0.6 : 1,
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Text style={{ fontSize: 16 }}>✕</Text>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>Annuler</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {deleteSuccessMessage && (
        <View
          style={{
            position: "absolute",
            bottom: 20,
            left: 20,
            right: 20,
            backgroundColor: "#16a34a",
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.15,
            shadowRadius: 8,
            elevation: 5,
          }}
        >
          <Text style={{ fontSize: 18 }}>✅</Text>
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: "white",
              flex: 1,
            }}
          >
            {deleteSuccessMessage}
          </Text>
        </View>
      )}

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              paddingHorizontal: 20,
              paddingVertical: 24,
              width: "100%",
              maxWidth: 400,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.25,
              shadowRadius: 20,
              elevation: 8,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "800",
                color: colors.text,
                marginBottom: 12,
                textAlign: "center",
              }}
            >
              Confirmer la suppression
            </Text>

            <Text
              style={{
                fontSize: 14,
                color: colors.textSecondary,
                lineHeight: 20,
                marginBottom: 24,
                textAlign: "center",
              }}
            >
              Cette action est irréversible. Le signalement sera supprimé définitivement.
            </Text>

            <View style={{ gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowDeleteModal(false)}
                style={{
                  backgroundColor: colors.border,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: colors.text,
                  }}
                >
                  Annuler
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleConfirmDelete}
                disabled={isSaving}
                style={{
                  backgroundColor: colors.red,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  opacity: isSaving ? 0.7 : 1,
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                {isSaving ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <ActivityIndicator color="white" size="small" />
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: "white",
                      }}
                    >
                      Suppression en cours...
                    </Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ fontSize: 14 }}>🗑️</Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: "white",
                      }}
                    >
                      Supprimer définitivement
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Contact Modal - WITHOUT EMAIL */}
      <Modal
        visible={showContactModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowContactModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 16,
              paddingTop: 24,
              paddingBottom: insets.bottom + 16,
              maxHeight: "80%",
            }}
          >
            {/* Header */}
            <View style={{ marginBottom: 24 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>Contact du signaleur</Text>
                <TouchableOpacity onPress={() => setShowContactModal(false)}>
                  <Text style={{ fontSize: 20, color: colors.textSecondary }}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>

            {isLoadingReporter ? (
              <View style={{ justifyContent: "center", alignItems: "center", paddingVertical: 40 }}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ marginTop: 12, color: colors.textSecondary, fontSize: 14 }}>Chargement des infos...</Text>
              </View>
            ) : reporterInfo ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Name Card */}
                <View
                  style={{
                    backgroundColor: colors.primary + "10",
                    borderRadius: 16,
                    padding: 16,
                    marginBottom: 16,
                    borderLeftWidth: 4,
                    borderLeftColor: colors.primary,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View
                      style={{
                        width: 50,
                        height: 50,
                        borderRadius: 25,
                        backgroundColor: colors.primary + "20",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ fontSize: 24 }}>👤</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Nom du signaleur</Text>
                      <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text }}>
                        {reporterInfo.name || "Utilisateur anonyme"}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Phone Card */}
                {reporterInfo.phone && (
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 16,
                      padding: 16,
                      marginBottom: 12,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <View
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            backgroundColor: "#10b98115",
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          <Text style={{ fontSize: 18 }}>📱</Text>
                        </View>
                        <View>
                          <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 2 }}>Téléphone</Text>
                          <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
                            {reporterInfo.phone}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={handleCallReporter}
                      style={{
                        backgroundColor: "#10b98115",
                        borderRadius: 10,
                        paddingVertical: 10,
                        alignItems: "center",
                        borderWidth: 1,
                        borderColor: "#10b981",
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: "700", color: "#10b981" }}>Appeler</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* No contact info */}
                {!reporterInfo.phone && (
                  <View style={{ alignItems: "center", paddingVertical: 24 }}>
                    <Text style={{ fontSize: 16, color: colors.textSecondary, textAlign: "center" }}>
                      Aucun numéro de téléphone disponible
                    </Text>
                  </View>
                )}

                {/* Close Button */}
                <TouchableOpacity
                  onPress={() => setShowContactModal(false)}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: "center",
                    marginTop: 16,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Fermer</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Text style={{ fontSize: 16, color: colors.textSecondary, textAlign: "center" }}>
                  Impossible de charger les informations du signaleur
                </Text>
                <TouchableOpacity
                  onPress={() => setShowContactModal(false)}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 12,
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                    marginTop: 16,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "white" }}>Fermer</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
