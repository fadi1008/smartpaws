import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal, ActivityIndicator, TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/core";
import { AlertCircle, CheckCircle, Clock, X, MessageSquare, Plus, Trash2, Edit2, RefreshCw } from "lucide-react-native";
import { reclamationService } from "../services/api";
import ScreenHeader from "../components/ScreenHeader";
import { Reclamation } from "../types";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { canAccessScreen, getUnauthorizedMessage } from "../utils/rolePermissions";
import { NotAuthorized } from "../components/NotAuthorized";
import { formatDate, formatReclamationStatus, formatPriority } from "../utils/formatters";

const categoryColors: Record<string, string> = {
  "Service": "#2563eb",
  "Animal": "#dc2626",
  "Facture": "#ca8a04",
  "Autre": "#868690",
};

const priorityColors: Record<string, string> = {
  "Basse": "#2563eb",
  "Normale": "#ca8a04",
  "Haute": "#dc2626",
};

export default function ReclamationsScreen({ route }: any) {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  
  // Check if user has permission to access Reclamations
  if (!canAccessScreen('Reclamations', user?.role)) {
    return (
      <NotAuthorized
        title="Accès refusé"
        message={getUnauthorizedMessage('Reclamations', user?.role)}
        showLogout={false}
      />
    );
  }
  
  const [reclamations, setReclamations] = useState<Reclamation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [responseText, setResponseText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingReclamation, setEditingReclamation] = useState<Reclamation | null>(null);
  const [editFormData, setEditFormData] = useState({
    subject: "",
    description: "",
    category: "Autre",
    priority: "Normale",
    status: "En attente",
  });
  const [editFormErrors, setEditFormErrors] = useState<Record<string, string>>({});

  // Form states for create
  const [formData, setFormData] = useState({
    subject: "",
    description: "",
    category: "Autre",
    priority: "Normale",
  });

  // Déterminer le mode de filtrage basé sur le rôle
  const getFilterMode = () => {
    if (user?.role === "admin") return "ALL_DATA";
    if (user?.role === "association") return "FILTERED_BY_ASSOCIATION";
    if (user?.role === "benevole") return "MY_DATA";
    return "MY_DATA"; // Default
  };

  const filterMode = getFilterMode();

  const loadReclamations = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await reclamationService.getAll({ skip: 0, limit: 50 }) as any;
      let reclamationList = Array.isArray(data) ? data : (data?.items || []);
      
      // Backend now filters by user_id automatically unless admin
      // No need for client-side filtering anymore
      
      setReclamations(reclamationList);
    } catch (err) {
      console.error("Erreur:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReclamations();
  }, [filterMode, loadReclamations]);

  useFocusEffect(
    useCallback(() => {
      loadReclamations();
    }, [loadReclamations])
  );

  // Déterminer le titre dynamique
  const getTitle = () => {
    switch (filterMode) {
      case "ALL_DATA":
        return "Réclamations";
      case "FILTERED_BY_ASSOCIATION":
        return "Mes réclamations";
      case "MY_DATA":
        return "Mes réclamations";
      default:
        return "Réclamations";
    }
  };

  const getSubtitle = () => {
    switch (filterMode) {
      case "ALL_DATA":
        return "Suivi de toutes les réclamations";
      case "FILTERED_BY_ASSOCIATION":
        return "Vos réclamations";
      case "MY_DATA":
        return "Vos réclamations";
      default:
        return "Suivi des réclamations";
    }
  };

  // Vérifier si l'utilisateur peut effectuer une action
  const canCreateReclamation = filterMode === "MY_DATA" || filterMode === "FILTERED_BY_ASSOCIATION"; // Bénévoles et associations
  const canRespondToReclamation = user?.role === "admin"; // Seulement les admins
  const canEditReclamation = (reclamation: Reclamation) => {
    // Bénévoles et associations peuvent modifier leurs propres réclamations si pas encore résolues
    if (filterMode === "MY_DATA" || filterMode === "FILTERED_BY_ASSOCIATION") {
      return reclamation.user_id === user?.id && reclamation.status !== "Résolue";
    }
    return false;
  };
  const canDeleteReclamation = (reclamation: Reclamation) => {
    // Bénévoles et associations peuvent supprimer leurs propres réclamations
    if (filterMode === "MY_DATA" || filterMode === "FILTERED_BY_ASSOCIATION") {
      return reclamation.user_id === user?.id;
    }
    // Admin peut supprimer n'importe quelle réclamation
    if (filterMode === "ALL_DATA") {
      return true;
    }
    return false;
  };

  const selected = reclamations.find((r) => r.id === selectedId);
  const totalCount = reclamations.length;
  const resolvedCount = reclamations.filter((r) => r.status === "Résolue").length;
  const pendingCount = reclamations.filter((r) => r.status === "En attente" || r.status === "En cours").length;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Résolue":
        return { bg: "#16a34a15", text: "#16a34a", icon: CheckCircle };
      case "En cours":
        return { bg: "#ca8a0415", text: "#ca8a04", icon: Clock };
      case "En attente":
        return { bg: "#ca8a0415", text: "#ca8a04", icon: Clock };
      case "Fermée":
        return { bg: "#86869015", text: "#868690", icon: CheckCircle };
      default:
        return { bg: "#ca8a0415", text: "#ca8a04", icon: Clock };
    }
  };

  const handleRespond = async () => {
    const trimmedResponse = responseText.trim();
    if (!selected?.id || !trimmedResponse) return;
    if (trimmedResponse.length < 10) {
      alert("La réponse doit contenir au moins 10 caractères");
      return;
    }
    try {
      setIsSubmitting(true);
      console.log("📤 Réponse envoyée pour ID:", selected.id);
      await reclamationService.respond(selected.id, trimmedResponse);
      
      // Update local state with new status
      setReclamations(reclamations.map(r => 
        r.id === selected.id 
            ? { ...r, status: "Résolue", admin_response: trimmedResponse }
          : r
      ));
      
      setResponseText("");
      setShowResponseModal(false);
      setSelectedId(null);
      
      // Refetch to ensure sync
      await loadReclamations();
    } catch (err: any) {
      console.error("❌ Erreur réponse:", err);

      if (err.response?.status === 422) {
        const errors = err.response?.data?.detail;
        if (Array.isArray(errors)) {
          const messages = errors.map((e: any) => e.msg || e.message).join("\n");
          alert(`Erreur de validation :\n${messages}`);
        } else {
          alert("La réponse doit respecter les règles de validation du serveur");
        }
      } else {
        alert("Une erreur s'est produite lors de l'envoi de la réponse");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!id) {
      console.error("❌ ID manquant pour suppression");
      alert("Erreur : ID réclamation invalide");
      return;
    }
    try {
      setIsSubmitting(true);
      console.log("🗑️ Suppression en cours pour ID:", id);
      await reclamationService.delete(id);
      console.log("✅ Suppression réussie");
      setSelectedId(null);
      loadReclamations();
    } catch (err: any) {
      console.error("❌ Erreur suppression:", err.response?.status, err.message);
      alert("Impossible de supprimer la réclamation");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateReclamation = async () => {
    // Validation des champs vides
    if (!formData.subject.trim() || !formData.description.trim()) {
      console.warn("Veuillez remplir tous les champs");
      return;
    }

    // Validation des longueurs minimales
    if (formData.subject.length < 5) {
      alert("Le sujet doit contenir au moins 5 caractères");
      return;
    }

    if (formData.description.length < 20) {
      alert("La description doit contenir au moins 20 caractères");
      return;
    }
    
    try {
      setIsSubmitting(true);
      const newReclamation = await reclamationService.create({
        subject: formData.subject,
        description: formData.description,
        category: formData.category as "Service" | "Animal" | "Facture" | "Autre",
        priority: formData.priority as "Basse" | "Normale" | "Haute",
        user_id: user?.id,
        status: "En attente",
      });
      
      // Add new reclamation to local list immediately (optimistic update)
      if (newReclamation && newReclamation.id) {
        setReclamations([newReclamation as any, ...reclamations]);
      }
      
      // Reset form
      setFormData({
        subject: "",
        description: "",
        category: "Autre",
        priority: "Normale",
      });
      setShowCreateModal(false);
      
      // Refetch to ensure sync
      await loadReclamations();
    } catch (err: any) {
      console.error("Erreur:", err);
      
      // Gestion propre des erreurs de validation (422)
      if (err.response?.status === 422) {
        const errors = err.response?.data?.detail;
        if (Array.isArray(errors)) {
          const messages = errors.map((e: any) => e.msg || e.message).join("\n");
          alert(`Erreur de validation :\n${messages}`);
        } else {
          alert("Les données saisies ne respectent pas les règles de validation");
        }
      } else {
        alert("Une erreur s'est produite lors de la création de la réclamation");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditReclamation = async () => {
    // Validation des champs vides
    if (!editFormData.subject.trim() || !editFormData.description.trim()) {
      setEditFormErrors({
        subject: !editFormData.subject.trim() ? "Le sujet est obligatoire" : "",
        description: !editFormData.description.trim() ? "La description est obligatoire" : "",
      });
      return;
    }

    // Validation des longueurs minimales
    const errors: Record<string, string> = {};
    if (editFormData.subject.length < 3) {
      errors.subject = "Min 3 caractères";
    }
    if (editFormData.description.length < 10) {
      errors.description = "Min 10 caractères";
    }
    if (!editFormData.category) {
      errors.category = "Catégorie obligatoire";
    }

    if (Object.keys(errors).length > 0) {
      setEditFormErrors(errors);
      return;
    }

    if (!editingReclamation) return;

    try {
      setIsSubmitting(true);
      await reclamationService.update(editingReclamation.id, {
        subject: editFormData.subject,
        description: editFormData.description,
        category: editFormData.category as "Service" | "Animal" | "Facture" | "Autre",
        priority: editFormData.priority as "Basse" | "Normale" | "Haute",
        status: editFormData.status as "En attente" | "En cours" | "Résolue" | "Fermée",
      });

      // Reset form and close modal
      setShowEditModal(false);
      setEditingReclamation(null);
      setEditFormData({
        subject: "",
        description: "",
        category: "Autre",
        priority: "Normale",
        status: "En attente",
      });
      setEditFormErrors({});
      
      // Reload reclamations
      loadReclamations();
    } catch (err: any) {
      console.error("Erreur lors de la modification:", err);
      
      // Handle authorization errors
      if (err.response?.status === 403) {
        alert("Vous n'avez pas le droit de modifier cette réclamation");
      } else if (err.response?.status === 422) {
        // Handle validation errors
        const errors = err.response?.data?.detail;
        if (Array.isArray(errors)) {
          const messages = errors.map((e: any) => e.msg || e.message).join("\n");
          alert(`Erreur de validation :\n${messages}`);
        } else {
          alert("Les données saisies ne respectent pas les règles de validation");
        }
      } else {
        alert("Une erreur s'est produite lors de la modification de la réclamation");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && reclamations.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 24, paddingTop: insets.top }}>
      {/* Header */}
      <ScreenHeader
        title={getTitle()}
        subtitle={getSubtitle()}
        colors={colors}
      />

      <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
        <TouchableOpacity
          onPress={loadReclamations}
          disabled={isLoading}
          style={{
            backgroundColor: colors.surface,
            borderRadius: 12,
            paddingVertical: 12,
            paddingHorizontal: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: isLoading ? 0.7 : 1,
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <RefreshCw size={18} color={colors.primary} />
          )}
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary }}>
            {isLoading ? "Actualisation..." : "Actualiser"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Create Button (for Bénévoles only) */}
      {canCreateReclamation && (
        <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 12,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Plus size={20} color="white" />
            <Text style={{ fontSize: 14, fontWeight: "600", color: "white" }}>
              Ajouter une réclamation
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Stats */}
      <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: colors.red }}>{totalCount}</Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>Total</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: colors.green }}>
            {resolvedCount}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>Résolues</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: colors.yellow }}>
            {pendingCount}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>En cours</Text>
        </View>
      </View>

      {/* List */}
      <ScrollView 
        style={{ flex: 1, paddingHorizontal: 16 }} 
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}>
        <View style={{ gap: 12 }}>
          {reclamations.length > 0 ? (
            reclamations.map((reclamation) => {
              const stat = getStatusColor(reclamation.status);
              const IconComponent = stat?.icon;
              const categoryColor = categoryColors[reclamation.category] || colors.textSecondary;
              const priorityColor = priorityColors[reclamation.priority] || colors.textSecondary;
              return (
                <TouchableOpacity
                  key={reclamation.id}
                  onPress={() => setSelectedId(reclamation.id)}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 14,
                    elevation: 2,
                    borderLeftWidth: 4,
                    borderLeftColor: stat?.text || colors.textSecondary,
                  }}
                >
                  {/* Header */}
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          marginBottom: 4,
                        }}
                      >
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            backgroundColor: `${categoryColor}15`,
                            borderRadius: 6,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "600",
                              color: categoryColor,
                            }}
                          >
                            {reclamation.category}
                          </Text>
                        </View>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            backgroundColor: `${priorityColor}15`,
                            borderRadius: 6,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "600",
                              color: priorityColor,
                            }}
                          >
                            {reclamation.priority === "Basse" ? "Basse" : reclamation.priority === "Haute" ? "Haute" : "Normale"}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: colors.text,
                          marginBottom: 2,
                        }}
                      >
                        {reclamation.subject}
                      </Text>
                    </View>
                    {IconComponent && (
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 8,
                          backgroundColor: stat.bg,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <IconComponent size={18} color={stat.text} />
                      </View>
                    )}
                  </View>

                  {/* Description */}
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.textSecondary,
                      lineHeight: 16,
                      marginBottom: 10,
                    }}
                    numberOfLines={2}
                  >
                    {reclamation.description}
                  </Text>

                  {/* Footer */}
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{formatDate(reclamation.created_at)}</Text>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "600",
                        color: stat?.text || colors.textSecondary,
                      }}
                    >
                      {reclamation.status}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                {filterMode === "MY_DATA" ? "Aucune réclamation créée" : "Aucune réclamation"}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Detail Modal */}
      <Modal visible={selectedId !== null && selected !== undefined} animationType="slide" transparent={true}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 16,
              maxHeight: "70%",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>
                Détails de la réclamation
              </Text>
              <TouchableOpacity onPress={() => setSelectedId(null)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Subject */}
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                    Sujet
                  </Text>
                  <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                      {selected.subject}
                    </Text>
                  </View>
                </View>

                {/* Category & Priority */}
                <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                      Catégorie
                    </Text>
                    <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                        {selected.category}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                      Priorité
                    </Text>
                    <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                        {selected.priority}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Status */}
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                    Statut
                  </Text>
                  <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary }}>
                      {selected.status}
                    </Text>
                  </View>
                </View>

                {/* Description */}
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                    Description
                  </Text>
                  <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18 }}>
                      {selected.description}
                    </Text>
                  </View>
                </View>

                {/* Date & Response */}
                <View style={{ gap: 12, marginBottom: 16 }}>
                  <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                      Créée le
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                      {formatDate(selected.created_at)}
                    </Text>
                  </View>
                  {selected.response && (
                    <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                        Réponse
                      </Text>
                      <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>
                        {selected.response}
                      </Text>
                    </View>
                  )}
                  {selected.resolved_at && (
                    <View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 }}>
                        Résolu le
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.green }}>
                        {formatDate(selected.resolved_at)}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Action Buttons */}
                <View style={{ gap: 8 }}>
                  {/* Respond button - for ASSOCIATION and ADMIN */}
                  {canRespondToReclamation && !selected.response && selected.status !== "Résolue" && (
                    <TouchableOpacity
                      onPress={() => setShowResponseModal(true)}
                      style={{
                        backgroundColor: colors.primary,
                        borderRadius: 12,
                        paddingVertical: 12,
                        alignItems: "center",
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: 8,
                      }}
                    >
                      <MessageSquare size={16} color="white" />
                      <Text style={{ fontSize: 13, fontWeight: "600", color: "white" }}>
                        Répondre
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Edit button - for BENEVOLE */}
                  {canEditReclamation(selected) && (
                    <TouchableOpacity
                      onPress={() => {
                        if (!selected?.id) {
                          console.error("❌ ID manquant pour édition");
                          alert("Erreur : ID réclamation invalide");
                          return;
                        }
                        console.log("✏️ Ouverture modal édition - ID:", selected.id);
                        setEditingReclamation(selected);
                        setEditFormData({
                          subject: selected.subject,
                          description: selected.description,
                          category: selected.category,
                          priority: selected.priority,
                          status: selected.status,
                        });
                        setEditFormErrors({});
                        setShowEditModal(true);
                      }}
                      style={{
                        backgroundColor: colors.primary + "15",
                        borderRadius: 12,
                        paddingVertical: 12,
                        alignItems: "center",
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: 8,
                      }}
                    >
                      <Edit2 size={16} color={colors.primary} />
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary }}>
                        Modifier
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Delete button - for BENEVOLE & ADMIN */}
                  {canDeleteReclamation(selected) && selected?.id && (
                    <TouchableOpacity
                      onPress={() => handleDelete(selected.id)}
                      disabled={isSubmitting}
                      style={{
                        backgroundColor: colors.red + "15",
                        borderRadius: 12,
                        paddingVertical: 12,
                        alignItems: "center",
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: 8,
                        opacity: isSubmitting ? 0.6 : 1,
                      }}
                    >
                      <Trash2 size={16} color={colors.red} />
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.red }}>
                        {isSubmitting ? "Suppression..." : "Supprimer"}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {!selected?.id && canDeleteReclamation(selected) && (
                    <View style={{ backgroundColor: colors.red + "15", borderRadius: 12, paddingVertical: 12, alignItems: "center" }}>
                      <Text style={{ fontSize: 13, color: colors.red }}>❌ ID invalide</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={{
                      backgroundColor: colors.background,
                      borderRadius: 12,
                      paddingVertical: 12,
                      alignItems: "center",
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                    onPress={() => setSelectedId(null)}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>
                      Fermer
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Response Modal */}
      <Modal visible={showResponseModal} animationType="slide" transparent={true}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 16,
              maxHeight: "60%",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>
                Répondre à la réclamation
              </Text>
              <TouchableOpacity onPress={() => { setShowResponseModal(false); setResponseText(""); }}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Response Input */}
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
                Message de réponse
              </Text>
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 12,
                  padding: 12,
                  color: colors.text,
                  maxHeight: 150,
                }}
                placeholder="Écrivez votre réponse..."
                placeholderTextColor={colors.textSecondary}
                value={responseText}
                onChangeText={setResponseText}
                multiline
                editable={!isSubmitting}
              />
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8 }}>
                Minimum 10 caractères requis.
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={{ gap: 8 }}>
              <TouchableOpacity
                onPress={handleRespond}
                disabled={isSubmitting || responseText.trim().length < 10}
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  opacity: isSubmitting || responseText.trim().length < 10 ? 0.6 : 1,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: "white" }}>
                  {isSubmitting ? "Envoi..." : "Envoyer la réponse"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setShowResponseModal(false); setResponseText(""); }}
                disabled={isSubmitting}
                style={{
                  backgroundColor: colors.background,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>
                  Annuler
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Modal (for BENEVOLE) */}
      <Modal visible={showCreateModal} animationType="slide" transparent={true}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 16,
              maxHeight: "80%",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>
                Créer une réclamation
              </Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Subject */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
                  Sujet *
                </Text>
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 12,
                    color: colors.text,
                  }}
                  placeholder="Sujet de la réclamation..."
                  placeholderTextColor={colors.textSecondary}
                  value={formData.subject}
                  onChangeText={(text) => setFormData({ ...formData, subject: text })}
                  editable={!isSubmitting}
                />
              </View>

              {/* Category */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
                  Catégorie *
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {["Service", "Animal", "Facture", "Autre"].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setFormData({ ...formData, category: cat })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor:
                          formData.category === cat
                            ? colors.primary
                            : colors.background,
                        borderWidth: 1,
                        borderColor:
                          formData.category === cat
                            ? colors.primary
                            : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "500",
                          color:
                            formData.category === cat
                              ? "white"
                              : colors.text,
                        }}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Priority */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
                  Priorité *
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {["Basse", "Normale", "Haute"].map((priority) => (
                    <TouchableOpacity
                      key={priority}
                      onPress={() => setFormData({ ...formData, priority })}
                      style={{
                        flex: 1,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor:
                          formData.priority === priority
                            ? colors.primary
                            : colors.background,
                        borderWidth: 1,
                        borderColor:
                          formData.priority === priority
                            ? colors.primary
                            : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "500",
                          color:
                            formData.priority === priority
                              ? "white"
                              : colors.text,
                          textAlign: "center",
                        }}
                      >
                        {priority}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Description */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
                  Description *
                </Text>
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    padding: 12,
                    color: colors.text,
                    maxHeight: 150,
                    textAlignVertical: "top",
                  }}
                  placeholder="Décrivez votre réclamation..."
                  placeholderTextColor={colors.textSecondary}
                  value={formData.description}
                  onChangeText={(text) => setFormData({ ...formData, description: text })}
                  multiline
                  editable={!isSubmitting}
                />
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={{ gap: 8, marginTop: 16 }}>
              <TouchableOpacity
                onPress={handleCreateReclamation}
                disabled={
                  isSubmitting ||
                  !formData.subject.trim() ||
                  !formData.description.trim()
                }
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  opacity:
                    isSubmitting ||
                    !formData.subject.trim() ||
                    !formData.description.trim()
                      ? 0.6
                      : 1,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: "white" }}>
                  {isSubmitting ? "Création..." : "Créer la réclamation"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowCreateModal(false);
                  setFormData({
                    subject: "",
                    description: "",
                    category: "Autre",
                    priority: "Normale",
                  });
                }}
                disabled={isSubmitting}
                style={{
                  backgroundColor: colors.background,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>
                  Annuler
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent={true}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 16,
              maxHeight: "85%",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>
                Modifier la réclamation
              </Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView>
              {/* Subject */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Sujet * {editFormErrors.subject && <Text style={{ color: colors.red }}>({editFormErrors.subject})</Text>}
                </Text>
                <View
                  style={{
                    borderWidth: editFormErrors.subject ? 2 : 1,
                    borderColor: editFormErrors.subject ? colors.red : colors.border,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: colors.background,
                  }}
                >
                  <TextInput
                    placeholder="Sujet..."
                    value={editFormData.subject}
                    onChangeText={(text) => {
                      setEditFormData({ ...editFormData, subject: text });
                      if (editFormErrors.subject) setEditFormErrors({ ...editFormErrors, subject: "" });
                    }}
                    style={{ fontSize: 13, color: colors.text }}
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
              </View>

              {/* Description */}
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text }}>
                    Description * {editFormErrors.description && <Text style={{ color: colors.red }}>({editFormErrors.description})</Text>}
                  </Text>
                  <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                    {editFormData.description.length}/10
                  </Text>
                </View>
                <View
                  style={{
                    borderWidth: editFormErrors.description ? 2 : 1,
                    borderColor: editFormErrors.description ? colors.red : colors.border,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: colors.background,
                  }}
                >
                  <TextInput
                    placeholder="Description..."
                    value={editFormData.description}
                    onChangeText={(text) => {
                      setEditFormData({ ...editFormData, description: text });
                      if (editFormErrors.description) setEditFormErrors({ ...editFormErrors, description: "" });
                    }}
                    multiline
                    numberOfLines={3}
                    style={{ fontSize: 13, color: colors.text, minHeight: 60 }}
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
              </View>

              {/* Category */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Catégorie * {editFormErrors.category && <Text style={{ color: colors.red }}>({editFormErrors.category})</Text>}
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {["Service", "Animal", "Facture", "Autre"].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => {
                        setEditFormData({ ...editFormData, category: cat });
                        if (editFormErrors.category) setEditFormErrors({ ...editFormErrors, category: "" });
                      }}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: editFormErrors.category && editFormData.category !== cat ? 2 : 1,
                        borderColor: editFormErrors.category && editFormData.category !== cat ? colors.red : (editFormData.category === cat ? colors.primary : colors.border),
                        backgroundColor: editFormData.category === cat ? colors.primary + "15" : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "500",
                          color: editFormData.category === cat ? colors.primary : colors.text,
                        }}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Priority */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Priorité
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {["Basse", "Normale", "Haute"].map((prio) => (
                    <TouchableOpacity
                      key={prio}
                      onPress={() => setEditFormData({ ...editFormData, priority: prio })}
                      style={{
                        flex: 1,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: editFormData.priority === prio ? colors.primary + "15" : colors.background,
                        borderWidth: 1,
                        borderColor: editFormData.priority === prio ? colors.primary : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "500",
                          color: editFormData.priority === prio ? colors.primary : colors.text,
                          textAlign: "center",
                        }}
                      >
                        {prio}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Status */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Statut
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {["En attente", "En cours", "Résolue", "Fermée"].map((stat) => (
                    <TouchableOpacity
                      key={stat}
                      onPress={() => setEditFormData({ ...editFormData, status: stat })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: editFormData.status === stat ? colors.primary : colors.border,
                        backgroundColor: editFormData.status === stat ? colors.primary + "15" : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "500",
                          color: editFormData.status === stat ? colors.primary : colors.text,
                        }}
                      >
                        {stat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={{ gap: 8, marginTop: 16 }}>
              <TouchableOpacity
                onPress={handleEditReclamation}
                disabled={isSubmitting || !editFormData.subject.trim() || !editFormData.description.trim()}
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  opacity: isSubmitting || !editFormData.subject.trim() || !editFormData.description.trim() ? 0.6 : 1,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: "white" }}>
                  {isSubmitting ? "Mise à jour..." : "Mettre à jour"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowEditModal(false)}
                disabled={isSubmitting}
                style={{
                  backgroundColor: colors.background,
                  borderRadius: 12,
                  paddingVertical: 12,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>
                  Annuler
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
