import React, { useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Animated, Easing, Share, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertTriangle, Heart, PawPrint, Search, Share2, MapPin, Clock, FileText } from "lucide-react-native";
import RoleBadge from "../components/RoleBadge";
import BadgeStatus from "../components/BadgeStatus";
import { NotificationBell } from "../components/NotificationBell";
import { NotificationCenter } from "../components/NotificationCenter";
import AIAssistantModal from "../components/AIAssistantModal";
import SkinDiagnosisModal from "../components/SkinDiagnosisModal";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { useHomeData, useHomeDataSelectors } from "../hooks/useHomeData";
import { useNotifications } from "../hooks/useNotifications";
import { formatSeverity } from "../utils/formatters";
import { hasPermission } from "../utils/permissions";
import { Signalement, Notification } from "../types";

const stats = [
  { label: "Animaux sauvés", icon: PawPrint },
  { label: "Adoptions", icon: Heart },
  { label: "Signalements", icon: AlertTriangle },
];

// 🔢 Animated Counter Component
function AnimatedCounter({ value, duration = 1500 }: { value: number; duration?: number }) {
  const animatedValueRef = React.useRef(new Animated.Value(0));
  const [displayValue, setDisplayValue] = useState("0");

  useEffect(() => {
    const animatedValue = animatedValueRef.current;
    animatedValue.setValue(0);
    
    Animated.timing(animatedValue, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const listener = animatedValue.addListener(({ value: val }) => {
      setDisplayValue(Math.floor(val).toString());
    });

    return () => animatedValue.removeListener(listener);
  }, [value, duration]);

  return <Text style={{ fontSize: 24, fontWeight: "800", color: "currentColor" }}>{displayValue}</Text>;
}

export default function HomeScreen({ navigation }: any) {
  const { user, isAuthenticated } = useAuth();
  const { colors } = useTheme();
  const [notificationCenterVisible, setNotificationCenterVisible] = useState(false);
  const [chatbotVisible, setChatbotVisible] = useState(false);
  const [diagnosisVisible, setDiagnosisVisible] = useState(false);
  const pawPulseAnim = new Animated.Value(1);

  // 🎯 Hero Section Animations (fade + slide)
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;

  // ✨ Header Animation (light entrance)
  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [headerAnim]);

  // ✅ Isolated data fetching and business logic
  const homeData = useHomeData();
  const { recentSignalements, stats: dataStats } = useHomeDataSelectors(homeData);
  const notificationsHook = useNotifications();

  // Animation subtile de paw pulse
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pawPulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
        Animated.timing(pawPulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Dynamic stats with correct data
  const dynamicStats = [
    { ...stats[0], value: dataStats.animals.toString() },
    { ...stats[1], value: dataStats.adoptions.toString() },
    { ...stats[2], value: dataStats.signalements.toString() },
  ];

  /**
   * ✅ Frontend RBAC check
   * Uses hasPermission() which mirrors backend logic
   * 
   * ⚠️ Important: This is UX only!
   * Real authorization happens on backend
   */
  const canAccessSignalements = (): boolean => {
    if (!isAuthenticated || !user) return false;
    return hasPermission(user.role, "read_signalements");
  };

  const goToProtectedScreen = (screenName: string) => {
    if (!isAuthenticated) {
      navigation?.navigate("Login");
      return;
    }

    // Map screen names to tab names
    const screenToTabMap: { [key: string]: string } = {
      "Signalements": "SignalementsTab",
      "Adoptions": "AdoptionsTab",
      "Accueil": "HomeTab",
      "Reclamations": "ReclamationsTab",
      "Factures": "FacturesTab",
      "Profil": "ProfilTab",
      "Dashboard": "DashboardTab",
    };

    // ✅ RBAC validation using frontend permission check
    if (screenName === "Signalements" && !canAccessSignalements()) {
      navigation?.navigate("NotAuthorized");
      return;
    }

    const tabName = screenToTabMap[screenName] || screenName;
    navigation?.navigate(tabName);
  };

  // Handle notification click navigation
  const handleNotificationPress = (notification: Notification) => {
    setNotificationCenterVisible(false);
    
    // Navigate based on notification type
    switch (notification.type) {
      case "signalement":
        if (notification.related_id) {
          navigation?.navigate("SignalementDetail", { id: notification.related_id });
        } else {
          goToProtectedScreen("Signalements");
        }
        break;
      case "adoption":
        goToProtectedScreen("Adoptions");
        break;
      case "facture":
        goToProtectedScreen("Factures");
        break;
      case "reclamation":
        if (notification.related_id) {
          navigation?.navigate("Reclamation", { id: notification.related_id });
        } else {
          goToProtectedScreen("Reclamations");
        }
        break;
      case "message":
      case "alert":
      case "system":
      default:
        // Show in modal or toast
        break;
    }
  };

  return (
    <>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Error Banner */}
          {homeData.error && (
            <View style={{ backgroundColor: colors.red + "20", padding: 12, marginHorizontal: 16, marginTop: 8, borderRadius: 8, borderLeftWidth: 4, borderLeftColor: colors.red }}>
              <Text style={{ color: colors.red, fontSize: 12, fontWeight: "500" }}>{homeData.error}</Text>
            </View>
          )}

          {/* 🌟 HEADER - Premium Design with Animation */}
          <Animated.View
            style={{
              padding: 16,
              paddingBottom: 14,
              opacity: headerAnim,
              transform: [
                {
                  translateY: headerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            }}
          >
            <View style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}>

              {/* BRAND SECTION */}
              <View style={{ flex: 1, paddingBottom: 6 }}>

                {/* App Name */}
                <Text style={{
                  fontSize: 40,
                  fontWeight: "900",
                  color: colors.text,
                  letterSpacing: -0.8,
                  lineHeight: 46,
                }}>
                  SmartPaws
                </Text>

                {/* Subtitle row (more premium) */}
                <View style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginTop: 6,
                }}>
                  <View style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.primary,
                    marginRight: 8,
                    opacity: 0.9,
                  }} />

                  <Text style={{
                    fontSize: 14,
                    color: colors.textSecondary,
                    fontWeight: "600",
                    letterSpacing: 0.2,
                  }}>
                    Protection animale en Tunisie
                  </Text>
                </View>
              </View>

              {/* ACTION AREA */}
              <View style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                marginLeft: 10,
              }}>
                {user && (
                  <View style={{
                    transform: [{ scale: 0.95 }],
                  }}>
                    <RoleBadge role={user.role} />
                  </View>
                )}

                {isAuthenticated && (
                  <View style={{
                    backgroundColor: colors.surface,
                    borderRadius: 12,
                    padding: 6,
                    shadowColor: "#000",
                    shadowOpacity: 0.05,
                    shadowRadius: 4,
                    elevation: 1,
                  }}>
                    <NotificationBell
                      size={20}
                      onPress={() => setNotificationCenterVisible(true)}
                    />
                  </View>
                )}
              </View>

            </View>
          </Animated.View>

          {/* 🎯 HERO SECTION - "Chaque animal mérite un foyer" with 3 action cards */}
          <View style={{ paddingHorizontal: 16, marginTop: 24, marginBottom: 32 }}>
            {/* Title with Gradient - Apple Style */}
            <Animated.View
              style={{
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
                marginBottom: 8,
              }}
            >
              <MaskedView
                maskElement={
                  <Text style={{
                    fontSize: 30,
                    fontWeight: "900",
                    lineHeight: 36,
                    letterSpacing: -0.4,
                  }}>
                    Chaque animal mérite un foyer
                  </Text>
                }
              >
                <LinearGradient
                  colors={[colors.primary, "#4FD1C5", "#60A5FA"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={{
                    fontSize: 30,
                    fontWeight: "900",
                    opacity: 0,
                    lineHeight: 36,
                    letterSpacing: -0.4,
                  }}>
                    Chaque animal mérite un foyer
                  </Text>
                </LinearGradient>
              </MaskedView>
            </Animated.View>

            {/* Subtitle - Clean + Animated */}
            <Animated.Text
              style={{
                fontSize: 15,
                fontWeight: "500",
                color: colors.textSecondary,
                marginBottom: 24,
                lineHeight: 22,
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }}
            >
              Rejoignez-nous pour protéger et sauver des vies
            </Animated.Text>

            {/* 4 Action Cards - Grid 2x2 */}
            <View style={{ gap: 14 }}>
              {/* Row 1 */}
              <View style={{ flexDirection: "row", gap: 14 }}>
                {/* Signaler */}
                <TouchableOpacity
                  onPress={() => goToProtectedScreen("Signalements")}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    elevation: 1,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                  }}
                  activeOpacity={0.7}
                >
                  <AlertTriangle size={32} color={colors.red} strokeWidth={1.8} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, textAlign: "center" }}>Signaler</Text>
                  <Text style={{ fontSize: 10, fontWeight: "400", color: colors.textSecondary, textAlign: "center" }}>Animaux en détresse</Text>
                </TouchableOpacity>

                {/* Adopter */}
                <TouchableOpacity
                  onPress={() => goToProtectedScreen("Adoptions")}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    elevation: 1,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                  }}
                  activeOpacity={0.7}
                >
                  <Heart size={32} color={colors.primary} strokeWidth={1.8} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, textAlign: "center" }}>Adopter</Text>
                  <Text style={{ fontSize: 10, fontWeight: "400", color: colors.textSecondary, textAlign: "center" }}>Trouver un compagnon</Text>
                </TouchableOpacity>
              </View>

              {/* Row 2 */}
              <View style={{ flexDirection: "row", gap: 14 }}>
                {/* Consulter Factures */}
                <TouchableOpacity
                  onPress={() => goToProtectedScreen("Factures")}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    elevation: 1,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                  }}
                  activeOpacity={0.7}
                >
                  <FileText size={32} color={colors.green} strokeWidth={1.8} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, textAlign: "center" }}>Factures</Text>
                  <Text style={{ fontSize: 10, fontWeight: "400", color: colors.textSecondary, textAlign: "center" }}>Consulter</Text>
                </TouchableOpacity>

                {/* Sensibiliser */}
                <TouchableOpacity
                  onPress={() => {
                    Share.share({
                      message: "Rejoignez SmartPaws ! 🐾 Ensemble, protégeons les animaux. Signaler, Adopter, Sensibiliser.",
                      title: "SmartPaws - Protéger les animaux",
                    }).catch(err => console.log("Share error:", err));
                  }}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    padding: 20,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    elevation: 1,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                  }}
                  activeOpacity={0.7}
                >
                  <Share2 size={32} color={colors.yellow} strokeWidth={1.8} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, textAlign: "center" }}>Sensibiliser</Text>
                  <Text style={{ fontSize: 10, fontWeight: "400", color: colors.textSecondary, textAlign: "center" }}>Partager</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/*  IMPACT DASHBOARD - Fused Stats + Activity Feed */}
          <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
            {/* Stats Section - Horizontal Dashboard */}
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 14 }}>Impact en chiffres 📈</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
              {dynamicStats.map((stat, index) => {
                const IconComponent = stat.icon;
                const colors_list = [colors.primary, colors.red, colors.yellow];
                const bgColor = colors_list[index % 3];
                
                return (
                  <View
                    key={`stat-${stat.label}`}
                    style={{
                      minWidth: 160,
                      backgroundColor: colors.surface,
                      borderRadius: 16,
                      padding: 16,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 12,
                      elevation: 2,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.06,
                      shadowRadius: 3,
                      marginRight: 8,
                    }}
                  >
                    {/* Icon Container */}
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        backgroundColor: bgColor + "15",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <IconComponent size={24} color={bgColor} />
                    </View>

                    {/* Stats Info */}
                    <Text style={{ fontSize: 24, fontWeight: "800", color: colors.text }}>
                      <AnimatedCounter value={parseInt(stat.value)} duration={1800} />
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, textAlign: "center" }}>
                      {stat.label}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>

            {/* Activity Feed - Recent Signalements */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text }}>Activité récente 🔔</Text>
              {recentSignalements.length > 0 && (
                <TouchableOpacity
                  onPress={() => goToProtectedScreen("Signalements")}
                  style={{ backgroundColor: colors.primary + "15", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>Voir tout →</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={{ gap: 10 }}>
              {homeData.isLoading ? (
                <View style={{ height: 120, justifyContent: "center", alignItems: "center" }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : recentSignalements.length > 0 ? (
                recentSignalements.slice(0, 3).map((signal: Signalement, idx: number) => {
                  const priorityInfo = formatSeverity(signal.priority);
                  // Simple relative time
                  const getTimeAgo = (dateString: string) => {
                    if (!dateString) return "Récemment";
                    const date = new Date(dateString);
                    const now = new Date();
                    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
                    
                    if (seconds < 60) return "À l'instant";
                    if (seconds < 3600) return `Il y a ${Math.floor(seconds / 60)}m`;
                    if (seconds < 86400) return `Il y a ${Math.floor(seconds / 3600)}h`;
                    if (seconds < 604800) return `Il y a ${Math.floor(seconds / 86400)}j`;
                    return "Récemment";
                  };
                  
                  return (
                    <TouchableOpacity
                      key={signal.id}
                      onPress={() => navigation?.navigate("SignalementDetail", { signalement: signal })}
                      style={{
                        backgroundColor: colors.surface,
                        borderRadius: 14,
                        padding: 12,
                        elevation: 1,
                        flexDirection: "row",
                        gap: 10,
                        alignItems: "flex-start",
                        shadowColor: "#000",
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.04,
                        shadowRadius: 2,
                      }}
                      activeOpacity={0.6}
                    >
                      {/* Icon */}
                      <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: colors.primary + "15", justifyContent: "center", alignItems: "center", flexShrink: 0, marginTop: 2 }}>
                        <PawPrint size={20} color={colors.primary} />
                      </View>

                      {/* Content */}
                      <View style={{ flex: 1, justifyContent: "center" }}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 2 }} numberOfLines={1}>
                          {signal.species}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <MapPin size={12} color={colors.textSecondary} />
                          <Text style={{ fontSize: 11, fontWeight: "500", color: colors.textSecondary, flex: 1 }} numberOfLines={1}>
                            {signal.location}
                          </Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
                          <Clock size={12} color={colors.textSecondary} />
                          <Text style={{ fontSize: 10, fontWeight: "500", color: colors.textSecondary }}>
                            {getTimeAgo(signal.created_at)}
                          </Text>
                        </View>
                      </View>

                      {/* Priority Badge */}
                      <BadgeStatus status={signal.priority} />
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 24, alignItems: "center" }}>
                  <PawPrint size={40} color={colors.textSecondary} style={{ marginBottom: 12, opacity: 0.3 }} />
                  <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textAlign: "center", marginBottom: 4 }}>
                    Aucun signalement pour le moment
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: "500", color: colors.textSecondary, textAlign: "center" }}>
                    Soyez vigilant et contribuez à la protection des animaux 🐾
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* 🤖 AI CHATBOT PREVIEW SECTION - AUTHENTICATED ONLY */}
          {isAuthenticated && (
          <View style={{ paddingHorizontal: 16, marginTop: 32, marginBottom: 24 }}>
            {/* Title */}
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 12 }}>Besoin d'aide? 🤖</Text>

            {/* Chatbot Card */}
            <TouchableOpacity
              onPress={() => setChatbotVisible(true)}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 16,
                elevation: 2,
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 4,
                overflow: "hidden",
                borderWidth: 1.5,
                borderColor: colors.primary + "30",
              }}
              activeOpacity={0.75}
            >
              {/* Gradient background accent */}
              <View
                style={{
                  position: "absolute",
                  top: -20,
                  right: -20,
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  backgroundColor: colors.primary + "15",
                }}
              />

              {/* Content */}
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, zIndex: 1 }}>
                {/* Icon */}
                <View
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 12,
                    backgroundColor: colors.primary + "20",
                    justifyContent: "center",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: 28 }}>💬</Text>
                </View>

                {/* Text & CTA */}
                <View style={{ flex: 1, justifyContent: "center" }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 4 }}>
                    Assistant IA SmartPaws
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: "500", color: colors.textSecondary, marginBottom: 10, lineHeight: 18 }}>
                    Obtenez des conseils instantanés sur la protection animale, les procédures d'adoption et plus.
                  </Text>

                  {/* Button */}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      alignSelf: "flex-start",
                      backgroundColor: colors.primary + "20",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>Ouvrir le chat</Text>
                    <Text style={{ fontSize: 14, color: colors.primary }}>→</Text>
                  </View>
                </View>

                {/* Badge "Coming Soon" */}
                <View
                  style={{
                    backgroundColor: colors.green + "30",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    alignSelf: "flex-start",
                    marginLeft: 8,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: colors.green }}>Active</Text>
                </View>
              </View>

              {/* Quick Features */}
              <View
                style={{
                  marginTop: 14,
                  paddingTop: 14,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  flexDirection: "row",
                  gap: 8,
                  zIndex: 1,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>⚡</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Réponses rapides</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>🎯</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Personnalisé</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>🔒</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Confidentiel</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
          )}

          {/* 🔍 SKIN DIAGNOSIS SECTION - AUTHENTICATED ONLY */}
          {isAuthenticated && (
          <View style={{ paddingHorizontal: 16, marginTop: 16, marginBottom: 24 }}>
            {/* Title */}
            <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 12 }}>Diagnostiquer la peau 🔍</Text>

            {/* Diagnosis Card */}
            <TouchableOpacity
              onPress={() => setDiagnosisVisible(true)}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 16,
                elevation: 2,
                shadowColor: colors.yellow,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 4,
                overflow: "hidden",
                borderWidth: 1.5,
                borderColor: colors.yellow + "30",
              }}
              activeOpacity={0.75}
            >
              {/* Gradient background accent */}
              <View
                style={{
                  position: "absolute",
                  top: -20,
                  right: -20,
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  backgroundColor: colors.yellow + "15",
                }}
              />

              {/* Content */}
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, zIndex: 1 }}>
                {/* Icon */}
                <View
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 12,
                    backgroundColor: colors.yellow + "20",
                    justifyContent: "center",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: 28 }}>🏥</Text>
                </View>

                {/* Text & CTA */}
                <View style={{ flex: 1, justifyContent: "center" }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 4 }}>
                    Diagnostic Peau
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: "500", color: colors.textSecondary, marginBottom: 10, lineHeight: 18 }}>
                    Analysez une image pour détecter les maladies de peau chez votre chien.
                  </Text>

                  {/* Button */}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      alignSelf: "flex-start",
                      backgroundColor: colors.yellow + "20",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.yellow }}>Analyser une image</Text>
                    <Text style={{ fontSize: 14, color: colors.yellow }}>→</Text>
                  </View>
                </View>

                {/* Badge */}
                <View
                  style={{
                    backgroundColor: colors.yellow + "30",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    alignSelf: "flex-start",
                    marginLeft: 8,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: colors.yellow }}>IA</Text>
                </View>
              </View>

              {/* Quick Features */}
              <View
                style={{
                  marginTop: 14,
                  paddingTop: 14,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  flexDirection: "row",
                  gap: 8,
                  zIndex: 1,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>📸</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Photo/Galerie</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>⚡</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Instantané</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, flex: 1 }}>
                  <Text style={{ fontSize: 10 }}>🔬</Text>
                  <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary }}>Précis</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
          )}
        </ScrollView>
      </SafeAreaView>

      {/* Notification Center Modal */}
      {isAuthenticated && (
        <NotificationCenter
          visible={notificationCenterVisible}
          onClose={() => setNotificationCenterVisible(false)}
          onNotificationPress={handleNotificationPress}
        />
      )}

      {/* AI Chatbot Modal */}
      <AIAssistantModal
        visible={chatbotVisible}
        onClose={() => setChatbotVisible(false)}
      />

      {/* Skin Diagnosis Modal */}
      <SkinDiagnosisModal
        visible={diagnosisVisible}
        onClose={() => setDiagnosisVisible(false)}
      />
    </>
  );
}
