import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, KeyboardAvoidingView, ActivityIndicator, Alert, FlatList, Animated, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/core";
import { AlertTriangle, Plus, X, MapPin, Calendar, CheckCircle, Clock, AlertCircle, Edit2, Trash2, ArrowLeft, Zap, ImageIcon } from "lucide-react-native";
import BadgeStatus from "../components/BadgeStatus";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ToastContainer, Toast } from "../components/Toast";
import ImageUploadSection from "../components/ImageUploadSection";
import ImageGallerySlider from "../components/ImageGallerySlider";
import { signalementService } from "../services/api";
import { signalementCache } from "../utils/cache";
import { Signalement } from "../types";
import { useTheme } from "../hooks";
import { useAuth } from "../hooks/useAuth";
import { useToasts } from "../hooks/useToasts";
import { canAccessScreen, getUnauthorizedMessage } from "../utils/rolePermissions";
import { NotAuthorized } from "../components/NotAuthorized";
import { formatDate } from "../utils/formatters";
import { TUNISIAN_REGIONS } from "../utils/constants";

const statusColors: Record<string, { bg: string; text: string; emoji: string }> = {
  "En attente": { bg: "#ca8a0415", text: "#ca8a04", emoji: "" },
  "Assignée": { bg: "#2563eb15", text: "#2563eb", emoji: "" },
  "Traitée": { bg: "#16a34a15", text: "#16a34a", emoji: "" },
  "Fermée": { bg: "#86869015", text: "#868690", emoji: "" },
};

const priorityColors: Record<string, { bg: string; text: string; emoji: string }> = {
  "Basse": { bg: "#2563eb15", text: "#2563eb", emoji: "" },
  "Normale": { bg: "#16a34a15", text: "#16a34a", emoji: "" },
  "Haute": { bg: "#f59e0b15", text: "#f59e0b", emoji: "" },
  "Critique": { bg: "#dc262615", text: "#dc2626", emoji: "" },
};

export default function SignalementsScreen({ route }: any) {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { toasts, addToast, removeToast } = useToasts(3);
  
  // Check if user has permission to access Signalements
  if (!canAccessScreen('Signalements', user?.role)) {
    return (
      <NotAuthorized
        title="Accès refusé"
        message={getUnauthorizedMessage('Signalements', user?.role)}
        showLogout={false}
      />
    );
  }
  
  // ✅ Guard contre requêtes en boucle
  const isLoadingRef = useRef(false);
  const lastFetchTimeRef = useRef(0);
  const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showMySignalements, setShowMySignalements] = useState(false);
  const [showImageGallery, setShowImageGallery] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedGalleryImages, setSelectedGalleryImages] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<{ visible: boolean; id: string | null; loading: boolean }>({
    visible: false,
    id: null,
    loading: false,
  });
  const [deletingAnimations, setDeletingAnimations] = useState<Record<string, Animated.Value>>({});

  // Get filter mode from route params
  const filterMode = route?.params?.filterMode || "ALL_DATA";
  const isMyData = filterMode === "MY_DATA";

  const [formData, setFormData] = useState({
    species: "Chat" as "Chat" | "Chien",
    priority: "Normale" as "Basse" | "Normale" | "Haute" | "Critique",
    region: "",
    location_details: "",
    description: "",
    images_urls: [] as string[],
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    loadSignalements();
  }, []);

  // 📲 NEW: Handle direct navigation from notification tap
  // If initialSignalementId is provided, fetch and navigate directly
  useEffect(() => {
    const handleDeepLink = async () => {
      const initialSignalementId = route?.params?.initialSignalementId;

      if (!initialSignalementId) {
        return; // No deep link
      }

      console.log("🔗 Direct link detected, fetching signalement:", initialSignalementId);

      try {
        const signalement = await signalementService.getById(initialSignalementId);
        console.log("✅ Fetched signalement from deep link:", signalement.id);

        // Navigate to detail screen with the signalement
        navigation.navigate("SignalementDetail", { signalement });
      } catch (error) {
        console.error("❌ Failed to fetch signalement from deep link:", error);
        addToast("error", "Impossible de charger le signalement");
      }
    };

    handleDeepLink();
  }, [route?.params?.initialSignalementId]);

  // ✅ Reload data when coming back from edit screen
  useFocusEffect(
    useCallback(() => {
      // Invalidate cache for signalements to force reload of latest data
      signalementCache.invalidate("signalements_list");
      loadSignalements();
    }, [user?.id])
  );

  /**
   * ✅ Load signalements dengan cache & guard
   * 
   * Prevents:
   * - Multiple simultaneous requests
   * - Excessive cache misses
   * - Network thrashing
   */
  const loadSignalements = async () => {
    // ✅ GUARD 1: Ne pas faire de requête si une est déjà en cours
    if (isLoadingRef.current) {
      console.log("⏳ [Signalements] Requête déjà en cours, ignorer");
      return;
    }

    // ✅ GUARD 2: Ne pas faire de requête si le cache est frais (<5min)
    const timeSinceLastFetch = Date.now() - lastFetchTimeRef.current;
    if (timeSinceLastFetch < CACHE_TTL && signalements.length > 0) {
      console.log(`✅ [Signalements] Cache frais (${(timeSinceLastFetch / 1000).toFixed(0)}s), utiliser`);
      return;
    }

    // ✅ Utiliser le cache avec TTL 5min
    try {
      isLoadingRef.current = true;
      setIsLoading(true);
      console.log("🔄 [Signalements] Chargement depuis API...");
      
      const data: any = await signalementCache.get(
        "signalements_list",
        async () => {
          const result = await signalementService.getAll({ skip: 0, limit: 50 });
          // API returns { total, items } or just array
          return Array.isArray(result) ? result : (result?.items || []);
        },
        CACHE_TTL
      );
      
      let signalementList = data || [];
      
      // Filter by current user if MY_DATA mode
      if (isMyData && user?.id) {
        signalementList = signalementList.filter(
          (s: any) => s.reporter_id === user.id
        );
      }
      
      setSignalements(signalementList);
      lastFetchTimeRef.current = Date.now();
      console.log(`✅ [Signalements] Chargé ${signalementList.length} signalements`);
    } catch (err) {
      console.error("❌ [Signalements] Erreur:", err);
      addToast("error", "Erreur lors du chargement des signalements");
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  };

  // Filter signalements based on showMySignalements toggle
  const displayedSignalements = showMySignalements && user?.id
    ? signalements.filter((s) => s.reporter_id === user.id)
    : signalements;
  const isBenevole = user?.role === "benevole" || user?.role === "association" || user?.role === "admin";
  const statCount = displayedSignalements.length;
  const pendingCount = displayedSignalements.filter((s) => s.status === "En attente").length;
  const assignedCount = displayedSignalements.filter((s) => s.status === "Assignée").length;

  const submitSignalement = async () => {
    // Validation complète avant envoi
    const newErrors: Record<string, string> = {};

    // Vérifier species
    if (!formData.species) {
      newErrors.species = "L'espèce est obligatoire";
    } else if (!["Chat", "Chien"].includes(formData.species)) {
      newErrors.species = "Espèce invalide";
    }

    // Vérifier region
    if (!formData.region.trim()) {
      newErrors.region = "La région est obligatoire";
    }

    // Vérifier location_details
    if (!formData.location_details.trim()) {
      newErrors.location_details = "Les détails de localisation sont obligatoires";
    }

    // Vérifier description
    if (!formData.description.trim()) {
      newErrors.description = "La description est obligatoire";
    } else if (formData.description.trim().length < 10) {
      newErrors.description = "La description doit contenir au moins 10 caractères";
    }

    setFormErrors(newErrors);

    // Si erreurs, ne pas envoyer
    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      setIsSubmitting(true);
      console.log("📤 Creating signalement with", formData.images_urls.length, "images");
      
      // Separate new images (base64) from existing URLs
      const newImages = formData.images_urls.filter(img => img.startsWith('data:'));
      const existingUrls = formData.images_urls.filter(img => !img.startsWith('data:'));
      
      console.log(`📸 ${newImages.length} new images, ${existingUrls.length} existing URLs`);
      
      // Step 1: Create signalement WITHOUT images first
      const createdSignalement = await signalementService.create({
        species: formData.species,
        description: formData.description.trim(),
        region: formData.region.trim(),
        location_details: formData.location_details.trim(),
        priority: formData.priority,
        images_urls: existingUrls && existingUrls.length > 0 ? existingUrls : undefined,
      });

      console.log("✅ Signalement created:", createdSignalement.id);
      
      // Step 2: Upload new images if there are any
      if (newImages.length > 0) {
        console.log("⬆️  Uploading images...");
        setSuccessMessage("📤 Uploading images...");
        
        try {
          const uploadedUrls = await signalementService.uploadImages(createdSignalement.id, newImages);
          console.log(`✅ Uploaded ${uploadedUrls.length} images`);
          
          // Step 3: Update signalement with image URLs
          const finalUrls = [...existingUrls, ...uploadedUrls];
          if (finalUrls.length > 0) {
            console.log("💾 Adding image URLs to signalement...");
            await signalementService.update(createdSignalement.id, {
              images_urls: finalUrls,
            });
          }
        } catch (uploadErr: any) {
          console.error("❌ Image upload failed:", uploadErr);
          // Signalement was created, but images failed - still a partial success
          setSuccessMessage("⚠️  Signalement created but image upload failed. Try uploading images later.");
        }
      }
      
      console.log("✅ Signalement submitted successfully");
      setSuccessMessage("✅ Signalement sent!");
      setShowForm(false);
      setFormErrors({});
      setFormData({
        species: "Chat",
        priority: "Normale",
        region: "",
        location_details: "",
        description: "",
        images_urls: [],
      });
      
      // Auto-hide success message after 3 seconds
      setTimeout(() => {
        setSuccessMessage("");
      }, 3000);
      
      loadSignalements();
    } catch (err: any) {
      console.error("❌ Error creating signalement:", err);
      console.error("   Status:", err.response?.status);
      console.error("   Data:", err.response?.data);
      console.error("   Message:", err.message);
      console.error("   Code:", err.code);
      
      let errorMsg = "Unable to create signalement";

      // Handle different error types
      if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
        errorMsg = "⏱️ Request timeout. Please check your connection and try again.";
      } else if (err.response?.status === 422) {
        // Handle 422 validation errors
        const errors = err.response?.data?.detail;
        if (Array.isArray(errors)) {
          errorMsg = "Validation error:\n" + errors.map((e: any) => e.msg || e.message).join("\n");
        } else {
          errorMsg = "Invalid data. Please check your fields.";
        }
      } else if (err.response?.status === 413) {
        errorMsg = "❌ Images are too large. Please select smaller images.";
      } else if (err.message === "Network Error" || err.code === "ERR_NETWORK") {
        errorMsg = "❌ Network error:\nUnable to connect to server.\nCheck if backend is running.";
      } else if (err.response?.status >= 500) {
        errorMsg = "❌ Server error. Please try again later.";
      } else if (err.message?.includes("Base64")) {
        errorMsg = "❌ Images must be uploaded separately.";
      } else {
        errorMsg = err.response?.data?.error?.message || err.message || "Unknown error";
      }

      alert(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Vérifier si l'utilisateur est le créateur du signalement
  const canEditSignalement = (signalement: Signalement | undefined): boolean => {
    if (!signalement || !user?.id) return false;
    return signalement.reporter_id === user.id;
  };

  // Helper function: Get priority colors
  const getPriorityColor = (priority: string) => {
    return priorityColors[priority] || priorityColors["Normale"];
  };

  // Helper function: Get status emoji
  const getStatusEmoji = (status: string) => {
    return statusColors[status]?.emoji || "";
  };

  // Supprimer le signalement avec suppression réactive
  const handleDeleteSignalement = async (id: string) => {
    if (!id) {
      console.error("ID manquant pour suppression");
      addToast("error", "Erreur : ID signalement invalide", 3000);
      return;
    }

    setConfirmDelete({ visible: true, id, loading: false });
  };

  const confirmDeleteSignalement = async () => {
    if (!confirmDelete.id) return;
    
    setConfirmDelete((prev) => ({ ...prev, loading: true }));
    const deleteId = confirmDelete.id;

    try {
      console.log("Suppression du signalement ID:", deleteId);
      
      // Créer une animation pour la suppression
      const anim = new Animated.Value(0);
      setDeletingAnimations((prev) => ({ ...prev, [deleteId]: anim }));

      // Animer la suppression
      Animated.timing(anim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      // Appeler l'API
      await signalementService.delete(deleteId);
      console.log("Signalement supprimé avec succès");

      // Attendre un peu pour la transition d'animation
      await new Promise((resolve) => setTimeout(resolve, 350));

      // Retirer immédiatement du state (suppression réactive)
      setSignalements((prev) => prev.filter((s) => s.id !== deleteId));

      // Afficher un toast de succès
      addToast("success", "Signalement supprimé avec succès.", 3000);

      // Fermer le dialogue
      setConfirmDelete({ visible: false, id: null, loading: false });

      // Nettoyer l'animation après quelques millisecondes
      setTimeout(() => {
        setDeletingAnimations((prev) => {
          const newState = { ...prev };
          delete newState[deleteId];
          return newState;
        });
      }, 400);
    } catch (err: any) {
      console.error("Erreur suppression:", err.response?.status, err.message);
      addToast("error", "Erreur : Impossible de supprimer le signalement", 3000);
      setConfirmDelete((prev) => ({ ...prev, loading: false }));

      // Réinitialiser l'animation en cas d'erreur
      if (deletingAnimations[deleteId]) {
        Animated.timing(deletingAnimations[deleteId], {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(() => {
          setDeletingAnimations((prev) => {
            const newState = { ...prev };
            delete newState[deleteId];
            return newState;
          });
        });
      }
    }
  };

  // Naviguer vers l'écran d'édition
  const handleEditSignalement = (signalement: Signalement | undefined) => {
    if (!signalement?.id) {
      console.error("ID manquant pour édition");
      alert("Erreur : ID signalement invalide");
      return;
    }
    if (!canEditSignalement(signalement)) {
      alert("Vous pouvez uniquement modifier vos propres signalements");
      return;
    }
    console.log("Édition du signalement ID:", signalement.id);
    // Navigation vers EditSignalementScreen avec les données
    navigation.navigate("EditSignalement", {
      id: signalement.id,
      signalement: signalement,
    });
  };

  if (isLoading && signalements.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        nestedScrollEnabled={true}>
        <View style={{ flex: 1 }}>
          {/* Header */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 12,
              padding: 8,
              marginLeft: -8,
            }}
          >
            <ArrowLeft size={20} color={colors.primary} />
            <Text style={{ fontSize: 15, color: colors.primary, marginLeft: 6, fontWeight: "700" }}>
              Retour
            </Text>
          </TouchableOpacity>

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text }}>
              {isMyData ? "Mes signalements" : "Signalements"}
            </Text>
            {isBenevole && !isMyData && (
              <TouchableOpacity
                onPress={() => setShowForm(!showForm)}
                style={{
                  backgroundColor: colors.red,
                borderRadius: 20,
                paddingHorizontal: 12,
                paddingVertical: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                elevation: 2,
              }}
            >
              <Plus size={16} color="white" />
              <Text style={{ color: "white", fontSize: 12, fontWeight: "600" }}>Signaler</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 12, fontWeight: "500", lineHeight: 20 }}>
          Signalez les animaux en dangers ou maltraités
        </Text>

        {/* Filter Toggle - Segment Control */}
        <View style={{ marginBottom: 16 }}>
          <View
            style={{
              flexDirection: "row",
              backgroundColor: colors.surface,
              borderRadius: 12,
              padding: 4,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            {/* All Signalements Button */}
            <TouchableOpacity
              onPress={() => setShowMySignalements(false)}
              style={{
                flex: 1,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: !showMySignalements ? colors.primary : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: !showMySignalements ? "white" : colors.text,
                }}
              >
                Tous les signalements
              </Text>
            </TouchableOpacity>

            {/* My Signalements Button */}
            <TouchableOpacity
              onPress={() => setShowMySignalements(true)}
              style={{
                flex: 1,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: showMySignalements ? colors.primary : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "600",
                  color: showMySignalements ? "white" : colors.text,
                }}
              >
                Mes signalements
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 10, elevation: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.red }}>{statCount}</Text>
            <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>Total</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 10, elevation: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.yellow }}>{pendingCount}</Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, fontWeight: "600" }}>En attente</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 10, elevation: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.primary }}>{assignedCount}</Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, fontWeight: "600" }}>Assignés</Text>
          </View>
        </View>
        </View>

        {/* Form Modal */}
        <Modal visible={showForm} animationType="slide">
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
              <ScrollView 
                style={{ backgroundColor: colors.background }}
                contentContainerStyle={{ paddingBottom: 16 }}>
                {/* Header */}
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingHorizontal: 16,
                    paddingTop: 12,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: "800", color: colors.text }}>Nouveau signalement</Text>
              <TouchableOpacity onPress={() => setShowForm(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
              {/* Info Box */}
              <View
                style={{
                  backgroundColor: colors.red + "15",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 20,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.red,
                }}
              >
                <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20, fontWeight: "500" }}>
                  Votre signalement aide à sauver des vies. Soyez précis et détaillé pour faciliter l'intervention.
                </Text>
              </View>

              {/* Species Selection */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 8 }}>
                  Espèce de l'animal * {formErrors.species && <Text style={{ color: colors.red }}>({formErrors.species})</Text>}
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {["Chat", "Chien"].map((species) => (
                    <TouchableOpacity
                      key={species}
                      onPress={() => {
                        setFormData({ ...formData, species: species as any });
                        setFormErrors({ ...formErrors, species: "" });
                      }}
                      style={{
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 8,
                        borderWidth: formErrors.species && formData.species !== species ? 2 : 1.5,
                        borderColor: formErrors.species && formData.species !== species ? colors.red : (formData.species === species ? colors.primary : colors.border),
                        backgroundColor: formData.species === species ? colors.primary + "15" : "transparent",
                      }}
                    >
                      <Text 
                        style={{ 
                          fontSize: 14, 
                          fontWeight: "700", 
                          color: formData.species === species ? colors.primary : colors.text 
                        }}
                      >
                        {species === "Chat" ? "Chat" : "Chien"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Description Input */}
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>
                    Description détaillée *
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "600" }}>
                    {formData.description.length}/10
                  </Text>
                </View>
                <View
                  style={{
                    borderWidth: formErrors.description ? 2 : 1,
                    borderColor: formErrors.description ? colors.red : colors.border,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: colors.surface,
                  }}
                >
                  <TextInput
                    placeholder="Décrivez la situation en détail (minimum 10 caractères)..."
                    value={formData.description}
                    onChangeText={(text) => {
                      setFormData({ ...formData, description: text });
                      if (formErrors.description) {
                        setFormErrors({ ...formErrors, description: "" });
                      }
                    }}
                    multiline
                    numberOfLines={4}
                    style={{ fontSize: 14, color: colors.text, minHeight: 80, lineHeight: 20 }}
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
                {formErrors.description && (
                  <Text style={{ fontSize: 11, color: colors.red, marginTop: 6 }}>
                    {formErrors.description}
                  </Text>
                )}
              </View>

              {/* Region Selection */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 8 }}>
                  Région * {formErrors.region && <Text style={{ color: colors.red }}>({formErrors.region})</Text>}
                </Text>
                <View
                  style={{
                    borderWidth: formErrors.region ? 2 : 1,
                    borderColor: formErrors.region ? colors.red : colors.border,
                    borderRadius: 12,
                    backgroundColor: colors.surface,
                  }}
                >
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingVertical: 8 }}
                  >
                    {TUNISIAN_REGIONS.map((region) => (
                      <TouchableOpacity
                        key={region}
                        onPress={() => {
                          setFormData({ ...formData, region });
                          setFormErrors({ ...formErrors, region: "" });
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          marginHorizontal: 4,
                          borderRadius: 20,
                          borderWidth: 1.5,
                          borderColor: formData.region === region ? colors.primary : colors.border,
                          backgroundColor: formData.region === region ? colors.primary + "15" : "transparent",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: formData.region === region ? "700" : "500",
                            color: formData.region === region ? colors.primary : colors.text,
                          }}
                        >
                          {region}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
                {formErrors.region && (
                  <Text style={{ fontSize: 11, color: colors.red, marginTop: 6 }}>
                    {formErrors.region}
                  </Text>
                )}
              </View>

              {/* Location Details Input */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 8 }}>
                  Détails / Ville / Quartier / Lien Map * {formErrors.location_details && <Text style={{ color: colors.red }}>({formErrors.location_details})</Text>}
                </Text>
                <View
                  style={{
                    borderWidth: formErrors.location_details ? 2 : 1,
                    borderColor: formErrors.location_details ? colors.red : colors.border,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: colors.surface,
                  }}
                >
                  <TextInput
                    placeholder="Ex: Rue Mohamed Ali, Dar Chaabane, près du marché ou lien Google Maps..."
                    value={formData.location_details}
                    onChangeText={(text) => {
                      setFormData({ ...formData, location_details: text });
                      if (formErrors.location_details) {
                        setFormErrors({ ...formErrors, location_details: "" });
                      }
                    }}
                    style={{ fontSize: 14, color: colors.text, fontWeight: "500" }}
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
                {formErrors.location_details && (
                  <Text style={{ fontSize: 11, color: colors.red, marginTop: 6 }}>
                    {formErrors.location_details}
                  </Text>
                )}
              </View>

              {/* Priority Selection */}
              <View style={{ marginBottom: 24 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 8 }}>
                  Priorité
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {["Basse", "Normale", "Haute", "Critique"].map((priority) => (
                    <TouchableOpacity
                      key={priority}
                      onPress={() => setFormData({ ...formData, priority: priority as any })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1.5,
                        borderColor: formData.priority === priority ? colors.primary : colors.border,
                        backgroundColor: formData.priority === priority ? colors.primary + "15" : "transparent",
                      }}
                    >
                      <Text 
                        style={{ 
                          fontSize: 13, 
                          fontWeight: "600", 
                          color: formData.priority === priority ? colors.primary : colors.text 
                        }}
                      >
                        {priority}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Image Upload Section */}
              <ImageUploadSection
                images={formData.images_urls}
                onImagesChange={(images) =>
                  setFormData({ ...formData, images_urls: images })
                }
                maxImages={5}
                isUploading={isSubmitting}
              />

              {/* Submit Button */}
              <TouchableOpacity
                onPress={submitSignalement}
                disabled={isSubmitting}
                style={{
                  backgroundColor: colors.red,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  marginBottom: 12,
                  opacity: isSubmitting ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "white", fontSize: 15, fontWeight: "700" }}>
                  {isSubmitting ? "Envoi en cours..." : "Envoyer le signalement"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowForm(false);
                  setFormErrors({});
                }}
                disabled={isSubmitting}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: colors.border,
                  opacity: isSubmitting ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: "700" }}>Annuler</Text>
              </TouchableOpacity>
            </View>
            </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>

      {/* List */}
      <ScrollView 
        style={{ flex: 1, paddingHorizontal: 16 }} 
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}>
        <View style={{ gap: 12 }}>
          {displayedSignalements.length > 0 ? (
            displayedSignalements.map((s) => {
              const statusColor = statusColors[s.status] || statusColors["En attente"];
              const priorityColor = getPriorityColor(s.priority);
              const isMySignalement = canEditSignalement(s);

              return (
                <Animated.View
                  key={s.id}
                  style={{
                    opacity: deletingAnimations[s.id]
                      ? deletingAnimations[s.id].interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 0],
                        })
                      : 1,
                    transform: [
                      {
                        translateX: deletingAnimations[s.id]
                          ? deletingAnimations[s.id].interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, 100],
                            })
                          : 0,
                      },
                    ],
                  }}
                >
                  <TouchableOpacity
                    onPress={() => navigation.navigate("SignalementDetail", { 
                      signalement: s,
                      isFromMySignalements: showMySignalements 
                    })}
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 16,
                      overflow: "hidden",
                      marginBottom: 0,
                      elevation: 3,
                      borderWidth: isMySignalement ? 2 : 1,
                      borderColor: isMySignalement ? colors.primary : colors.border,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.08,
                      shadowRadius: 4,
                    }}
                  >
                    <View style={{ padding: 14 }}>
                      {/* Header: Title + Status Badge */}
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: 10,
                          gap: 8,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              fontSize: 16,
                              fontWeight: "800",
                              color: colors.text,
                              marginBottom: 2,
                              lineHeight: 22,
                            }}
                            numberOfLines={2}
                          >
                            {s.description}
                          </Text>
                          {isMySignalement && (
                            <View
                              style={{
                                backgroundColor: colors.primary,
                                borderRadius: 4,
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                marginTop: 4,
                              }}
                            >
                              <Text style={{ fontSize: 9, fontWeight: "700", color: "white" }}>
                                Votre signalement
                              </Text>
                            </View>
                          )}

                        </View>

                        {/* Status Badge */}
                        <View
                          style={{
                            backgroundColor: statusColor.bg,
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            flexShrink: 0,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "700",
                              color: statusColor.text,
                            }}
                          >
                            {s.status.split(" ")[0]}
                          </Text>
                        </View>
                      </View>

                      {/* Photo + Info Layout - Matching Adoptions Style */}
                      <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                        {/* Photo Section - Left Side */}
                        {/* Handle both list (images_count) and detail (images_urls) API responses */}
                        {(s.images_urls && s.images_urls.length > 0) || (s.images_count && s.images_count > 0) ? (
                          <TouchableOpacity
                            onPress={async () => {
                              // If images aren't loaded yet, fetch them
                              if (!s.images_urls && s.images_count && s.images_count > 0) {
                                try {
                                  console.log(`📸 Fetching images for signalement ${s.id}...`);
                                  const fullSignalement = await signalementService.getById(s.id);
                                  if (fullSignalement?.images_urls) {
                                    setSelectedGalleryImages(fullSignalement.images_urls);
                                    setSelectedImageIndex(0);
                                    setShowImageGallery(true);
                                  }
                                } catch (err) {
                                  console.error("Erreur chargement images:", err);
                                  addToast("error", "Impossible de charger les images", 3000);
                                }
                              } else {
                                setSelectedGalleryImages(s.images_urls || []);
                                setSelectedImageIndex(0);
                                setShowImageGallery(true);
                              }
                            }}
                            style={{
                              position: "relative",
                              borderRadius: 12,
                              overflow: "hidden",
                              backgroundColor: colors.background,
                              borderWidth: 1,
                              borderColor: colors.border,
                              shadowColor: colors.primary,
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: 0.1,
                              shadowRadius: 4,
                              elevation: 3,
                            }}
                          >
                            {s.images_urls && s.images_urls.length > 0 ? (
                              <>
                                <Image
                                  source={{ uri: s.images_urls[0] }}
                                  style={{
                                    width: 100,
                                    height: 100,
                                    backgroundColor: colors.background,
                                  }}
                                  resizeMode="cover"
                                />
                                {s.images_urls.length > 1 && (
                                  <View
                                    style={{
                                      position: "absolute",
                                      bottom: 6,
                                      right: 6,
                                      backgroundColor: "#00000090",
                                      borderRadius: 10,
                                      paddingHorizontal: 6,
                                      paddingVertical: 3,
                                      borderWidth: 1,
                                      borderColor: "rgba(255,255,255,0.3)",
                                    }}
                                  >
                                    <Text
                                      style={{
                                        color: "white",
                                        fontSize: 10,
                                        fontWeight: "700",
                                      }}
                                    >
                                      +{s.images_urls.length - 1}
                                    </Text>
                                  </View>
                                )}
                              </>
                            ) : (
                              // Show placeholder with image count - indicates images exist but need to load
                              <View
                                style={{
                                  width: 100,
                                  height: 100,
                                  backgroundColor: colors.primary + "20",
                                  justifyContent: "center",
                                  alignItems: "center",
                                  borderWidth: 1,
                                  borderColor: colors.primary + "40",
                                  borderStyle: "dashed",
                                }}
                              >
                                <View style={{ alignItems: "center" }}>
                                  <Text style={{ fontSize: 24, marginBottom: 2 }}>📸</Text>
                                  <Text
                                    style={{
                                      fontSize: 11,
                                      fontWeight: "700",
                                      color: colors.primary,
                                    }}
                                  >
                                    {s.images_count || 0} photo{s.images_count !== 1 ? "s" : ""}
                                  </Text>
                                </View>
                              </View>
                            )}
                          </TouchableOpacity>
                        ) : (
                          <View
                            style={{
                              width: 100,
                              height: 100,
                              borderRadius: 12,
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: colors.border,
                              borderStyle: "dashed",
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Text style={{ fontSize: 32 }}>🖼️</Text>
                          </View>
                        )}

                        {/* Content Section - Right Side */}
                        <View style={{ flex: 1, justifyContent: "space-between" }}>
                          {/* Species & Location */}
                          <View>
                            <Text
                              style={{
                                fontSize: 13,
                                color: colors.textSecondary,
                                fontWeight: "600",
                                marginBottom: 3,
                              }}
                            >
                              {s.species}
                            </Text>

                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <MapPin size={10} color={colors.primary} />
                              <Text
                                style={{
                                  fontSize: 11,
                                  color: colors.textSecondary,
                                  fontWeight: "500",
                                  flex: 1,
                                }}
                                numberOfLines={1}
                              >
                                {s.location}
                              </Text>
                            </View>
                          </View>

                          {/* Priority & Date */}
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                              marginTop: 6,
                            }}
                          >
                            <View
                              style={{
                                backgroundColor: priorityColor.bg,
                                borderRadius: 4,
                                paddingHorizontal: 5,
                                paddingVertical: 2,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 9,
                                  fontWeight: "700",
                                  color: priorityColor.text,
                                }}
                              >
                                {s.priority}
                              </Text>
                            </View>

                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 2,
                              }}
                            >
                              <Calendar size={9} color={colors.textSecondary} />
                              <Text
                                style={{
                                  fontSize: 9,
                                  color: colors.textSecondary,
                                  fontWeight: "600",
                                }}
                              >
                                {formatDate(s.created_at)}
                              </Text>
                            </View>

                            {s.assigned_to_id && (
                              <Text
                                style={{
                                  fontSize: 8,
                                  fontWeight: "700",
                                  color: colors.primary,
                                  backgroundColor: colors.primary + "15",
                                  paddingHorizontal: 4,
                                  paddingVertical: 1,
                                  borderRadius: 3,
                                }}
                              >
                                Assigné
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>

                      {/* Action Buttons - Only visible on "Mes signalements" tab for own signalements */}
                      {showMySignalements && isMySignalement && (
                        <View
                          style={{
                            flexDirection: "row",
                            gap: 10,
                            paddingTop: 10,
                            borderTopWidth: 1,
                            borderTopColor: colors.border,
                          }}
                        >
                          <TouchableOpacity
                            onPress={() => handleEditSignalement(s)}
                            style={{
                              flex: 1,
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              paddingVertical: 9,
                              borderRadius: 8,
                              backgroundColor: colors.primary + "15",
                            }}
                          >
                            <Edit2 size={16} color={colors.primary} strokeWidth={2} />
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: "600",
                                color: colors.primary,
                              }}
                            >
                              Modifier
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => handleDeleteSignalement(s.id)}
                            style={{
                              flex: 1,
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              paddingVertical: 9,
                              borderRadius: 8,
                              backgroundColor: "#dc2626" + "15",
                            }}
                          >
                            <Trash2 size={16} color="#dc2626" strokeWidth={2} />
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: "600",
                                color: "#dc2626",
                              }}
                            >
                              Supprimer
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              );
            })
          ) : (
            <View style={{ paddingVertical: 32, alignItems: "center" }}>
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                {showMySignalements
                  ? "Aucun de vos signalements"
                  : isMyData
                    ? "Aucun signalement créé"
                    : "Aucun signalement"}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Success Toast */}
      {successMessage && (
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
          <Text
            style={{
              fontSize: 14,
              fontWeight: "600",
              color: "white",
              flex: 1,
            }}
          >
            {successMessage}
          </Text>
        </View>
      )}

      {/* Toast Container */}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        visible={confirmDelete.visible}
        title="Supprimer le signalement"
        message="Êtes-vous sûr ? Cette action est irréversible."
        confirmText="Supprimer"
        cancelText="Annuler"
        isDangerous={true}
        isLoading={confirmDelete.loading}
        colors={colors}
        onConfirm={confirmDeleteSignalement}
        onCancel={() => setConfirmDelete({ visible: false, id: null, loading: false })}
      />

      {/* Image Gallery Slider Modal */}
      <ImageGallerySlider
        images={selectedGalleryImages}
        visible={showImageGallery}
        onClose={() => setShowImageGallery(false)}
        initialIndex={selectedImageIndex}
        canDelete={false}
        isDeleting={false}
      />
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}
