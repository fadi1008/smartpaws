import React from "react";
import { Modal, Image, View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/core";
import * as ImagePicker from "expo-image-picker";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Edit2,
  LogOut,
  CheckCircle,
  Camera,
  Trash2,
  X,
  Building2,
} from "lucide-react-native";
import RoleBadge from "../components/RoleBadge";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { formatDate } from "../utils/formatters";
import { getBackendUrl, userService } from "../services/api";

export default function ProfilScreen() {
  const [showAvatarModal, setShowAvatarModal] = React.useState(false);
  const [isLoadingAvatar, setIsLoadingAvatar] = React.useState(false);
  const navigation = useNavigation();
  const { user, logout, isLoading, setUser } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!user) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const hasAvatar = user.avatar && user.avatar.length > 0;

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission refusée", "Nous avons besoin de l'accès à votre galerie");
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        return result.assets[0];
      }
      return null;
    } catch (error) {
      console.error("Image picker error:", error);
      Alert.alert("Erreur", "Impossible d'ouvrir la galerie");
      return null;
    }
  };

  const uploadAvatar = async (imageAsset: any) => {
    try {
      setIsLoadingAvatar(true);
      const response = await userService.uploadAvatar(imageAsset.uri);

      if (response.avatar) {
        setUser({ ...user, avatar: response.avatar });
        Alert.alert("Succes", "Photo de profil mise a jour");
      }
    } catch (error: any) {
      console.error("Avatar upload error:", error);
      const errorMsg = error?.response?.data?.detail || "Erreur lors de l'upload";
      Alert.alert("Erreur", errorMsg);
    } finally {
      setIsLoadingAvatar(false);
    }
  };

  const handleAvatarAction = async (action: "add" | "change" | "remove") => {
    if (action === "remove") {
      Alert.alert(
        "Supprimer la photo de profil",
        "Etes-vous sur de vouloir supprimer votre photo de profil ?",
        [
          { text: "Annuler", style: "cancel" },
          {
            text: "Supprimer",
            style: "destructive",
            onPress: async () => {
              try {
                setIsLoadingAvatar(true);
                await userService.removeAvatar();
                setUser({ ...user, avatar: "" });
                Alert.alert("Succes", "Photo de profil supprimee");
              } catch (error: any) {
                console.error("Remove avatar error:", error);
                const errorMsg = error?.response?.data?.detail || "Erreur lors de la suppression";
                Alert.alert("Erreur", errorMsg);
              } finally {
                setIsLoadingAvatar(false);
              }
            },
          },
        ]
      );
      return;
    }

    const imageAsset = await pickImage();
    if (imageAsset) {
      await uploadAvatar(imageAsset);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top + 8,
        paddingBottom: Math.max(insets.bottom + 16, 24),
        paddingHorizontal: 16,
        justifyContent: "space-between",
      }}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 20,
            padding: 24,
            marginTop: 8,
            elevation: 2,
            alignItems: "center",
          }}
        >
          <TouchableOpacity
            onPress={() => setShowAvatarModal(true)}
            activeOpacity={0.85}
            style={{
              width: 100,
              height: 100,
              borderRadius: 50,
              backgroundColor: colors.primary,
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 18,
              borderWidth: 4,
              borderColor: colors.surface,
            }}
          >
            {hasAvatar ? (
              <Image
                source={{ uri: getBackendUrl(user.avatar) }}
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                }}
              />
            ) : (
              <User size={48} color="white" />
            )}

            <View
              style={{
                position: "absolute",
                bottom: 0,
                right: 0,
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: colors.primary,
                justifyContent: "center",
                alignItems: "center",
                borderWidth: 2,
                borderColor: colors.surface,
              }}
            >
              <Camera size={14} color="white" />
            </View>
          </TouchableOpacity>
          <Text style={{ fontSize: 22, fontWeight: "bold", color: colors.text }}>
            {user.name || "Utilisateur"}
          </Text>
          <View style={{ marginTop: 14, marginBottom: 10 }}>
            <RoleBadge role={user.role} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
            <CheckCircle size={14} color={user.is_active ? "#16a34a" : "#ef4444"} />
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 6 }}>
              {user.is_active ? "Compte actif" : "Compte inactif"}
            </Text>
          </View>
          {!!user.email && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Mail size={14} color={colors.textSecondary} />
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 6 }}>
                {user.email}
              </Text>
            </View>
          )}
          {!!user.phone && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <Phone size={14} color={colors.textSecondary} />
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 6 }}>
                {user.phone}
              </Text>
            </View>
          )}
          {user.region && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <MapPin size={14} color={colors.textSecondary} />
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginLeft: 6 }}>
                Région: {user.region}
              </Text>
            </View>
          )}
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Membre depuis {formatDate(user.created_at)}
          </Text>
        </View>

        <View style={{ marginTop: 14 }}>
        <TouchableOpacity
          onPress={() => navigation.navigate("EditProfile" as never)}
          style={{
            backgroundColor: colors.surface,
            borderRadius: 14,
            padding: 14,
            elevation: 2,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              backgroundColor: colors.primary + "15",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Edit2 size={20} color={colors.primary} />
          </View>
          <Text
            style={{ fontSize: 14, fontWeight: "600", color: colors.text, flex: 1, marginLeft: 12 }}
          >
            Modifier le profil
          </Text>
        </TouchableOpacity>

        {user.role === "benevole" && (
          <TouchableOpacity
            onPress={() => navigation.navigate("BecomeAssociation" as never)}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 14,
              padding: 14,
              elevation: 2,
              flexDirection: "row",
              alignItems: "center",
              marginTop: 10,
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                backgroundColor: colors.primary + "15",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Building2 size={20} color={colors.primary} />
            </View>
            <Text
              style={{ fontSize: 14, fontWeight: "600", color: colors.text, flex: 1, marginLeft: 12 }}
            >
              Associer mon compte a une association
            </Text>
          </TouchableOpacity>
        )}
        </View>
      </View>

      <View style={{ marginTop: 12 }}>
        <TouchableOpacity
          onPress={handleLogout}
          disabled={isLoading}
          style={{
            backgroundColor: colors.red + "15",
            borderRadius: 12,
            padding: 12,
            flexDirection: "row",
            alignItems: "center",
            opacity: isLoading ? 0.5 : 1,
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.red} />
          ) : (
            <LogOut size={20} color={colors.red} />
          )}
          <Text style={{ fontSize: 13, fontWeight: "500", color: colors.red, flex: 1, marginLeft: 12 }}>
            {isLoading ? "Déconnexion..." : "Déconnexion"}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showAvatarModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAvatarModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 16,
              paddingTop: 20,
              paddingBottom: 30,
              maxHeight: "50%",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>
                {hasAvatar ? "Gerer votre photo" : "Ajouter une photo de profil"}
              </Text>
              <TouchableOpacity onPress={() => setShowAvatarModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View>
              {!hasAvatar && (
                <TouchableOpacity
                  onPress={() => {
                    handleAvatarAction("add");
                    setShowAvatarModal(false);
                  }}
                  disabled={isLoadingAvatar}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    opacity: isLoadingAvatar ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ justifyContent: "center", alignItems: "center" }}>
                      <Camera size={20} color="white" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: "white" }}>
                        Ajouter une photo
                      </Text>
                      <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>
                        Selectionnez une photo de votre galerie
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}

              {hasAvatar && (
                <TouchableOpacity
                  onPress={() => {
                    handleAvatarAction("change");
                    setShowAvatarModal(false);
                  }}
                  disabled={isLoadingAvatar}
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    opacity: isLoadingAvatar ? 0.6 : 1,
                    marginTop: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ justifyContent: "center", alignItems: "center" }}>
                      <Camera size={20} color="white" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: "white" }}>
                        Changer la photo
                      </Text>
                      <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>
                        Remplacez votre photo actuelle
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
              {hasAvatar && (
                <TouchableOpacity
                  onPress={() => {
                    handleAvatarAction("remove");
                    setShowAvatarModal(false);
                  }}
                  disabled={isLoadingAvatar}
                  style={{
                    backgroundColor: colors.red + "15",
                    borderRadius: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderWidth: 1,
                    borderColor: colors.red + "30",
                    opacity: isLoadingAvatar ? 0.6 : 1,
                    marginTop: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ justifyContent: "center", alignItems: "center" }}>
                      <Trash2 size={20} color={colors.red} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.red }}>
                        Supprimer la photo
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                        Revenir a l'icone par defaut
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => setShowAvatarModal(false)}
                disabled={isLoadingAvatar}
                style={{
                  backgroundColor: colors.background,
                  borderRadius: 12,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: colors.border,
                  opacity: isLoadingAvatar ? 0.6 : 1,
                  marginTop: 12,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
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
