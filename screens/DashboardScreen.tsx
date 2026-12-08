import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarChart3, Clock, Users, AlertTriangle, Heart, FileText, TrendingUp, Activity } from "lucide-react-native";
import { adoptionService, factureService, signalementService, reclamationService, animalService } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks";
import { canAccessScreen, getUnauthorizedMessage } from "../utils/rolePermissions";
import { NotAuthorized } from "../components/NotAuthorized";
import { formatDate } from "../utils/formatters";
import ScreenHeader from "../components/ScreenHeader";

const stats = [
  { label: "Animaux sauvés", icon: BarChart3, colorKey: "primary" },
  { label: "Adoptions", icon: Heart, colorKey: "red" },
  { label: "Utilisateurs", icon: Users, colorKey: "green" },
  { label: "Signalements", icon: AlertTriangle, colorKey: "yellow" },
  { label: "Factures", icon: FileText, colorKey: "purple" },
];

export default function DashboardScreen({ navigation }: any) {
  const { user, isLoading: userLoading } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  // Check if user has permission to access Dashboard
  if (!canAccessScreen('Dashboard', user?.role)) {
    return (
      <NotAuthorized
        title="Accès refusé"
        message={getUnauthorizedMessage('Dashboard', user?.role)}
        showLogout={false}
      />
    );
  }
  
  // State for API data
  const [animals, setAnimals] = useState<any[]>([]);
  const [adoptions, setAdoptions] = useState<any[]>([]);
  const [factures, setFactures] = useState<any[]>([]);
  const [signalements, setSignalements] = useState<any[]>([]);
  const [reclamations, setReclamations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Fetch all data on mount
  useEffect(() => {
    loadDashboardData();
  }, []);
  
  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      // Normalize response helper
      const normalizeResponse = (data: any): any[] => {
        if (Array.isArray(data)) return data;
        return Array.isArray(data?.items) ? data.items : [];
      };
      
      // Load sequentially with pagination (limit: 20 for dashboard summary)
      const animalsRes = await animalService.getAll({ skip: 0, limit: 20 }).catch(() => []);
      const adoptionsRes = await adoptionService.getAll({ skip: 0, limit: 20 }).catch(() => []);
      const facturesRes = await factureService.getAll({ skip: 0, limit: 20 }).catch(() => []);
      const signalementsRes = await signalementService.getAll({ skip: 0, limit: 20 }).catch(() => []);
      const reclamationsRes = await reclamationService.getAll({ skip: 0, limit: 20 }).catch(() => []);
      
      setAnimals(normalizeResponse(animalsRes));
      setAdoptions(normalizeResponse(adoptionsRes));
      setFactures(normalizeResponse(facturesRes));
      setSignalements(normalizeResponse(signalementsRes));
      setReclamations(normalizeResponse(reclamationsRes));
    } catch (err) {
      console.error("Error loading dashboard data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  
  // Calculate stats from API data
  const animalsSaved = animals.length;
  const adoptionsCount = adoptions.filter((a: any) => a.status === "Adopté").length;
  const signalementsPending = signalements.filter((s: any) => s.severity === "Pending").length;
  const facturesUnpaid = factures.filter((f: any) => f.status === "En attente").length;
  
  // Generate dynamic stats
  const dynamicStats = [
    { ...stats[0], value: animalsSaved.toString() },
    { ...stats[1], value: adoptionsCount.toString() },
    { ...stats[2], value: "—" },
    { ...stats[3], value: signalements.length.toString() },
    { ...stats[4], value: factures.length.toString() },
  ];
  
  // Generate recent activities from API data
  const recentActivities = [
    ...reclamations.slice(0, 2).map((r: any) => ({
      id: r.id,
      type: "reclamation",
      text: "Réclamation",
      desc: r.subject || "Réclamation reçue",
      time: formatDate(r.created_at),
      icon: AlertTriangle,
      colorKey: "red",
    })),
    ...signalements.slice(0, 2).map((s: any) => ({
      id: s.id,
      type: "signalement",
      text: "Signalement",
      desc: `${s.species} - ${s.priority}`,
      time: formatDate(s.created_at),
      icon: AlertTriangle,
      colorKey: "yellow",
    })),
    ...adoptions.slice(0, 1).map((a: any) => ({
      id: a.id,
      type: "adoption",
      text: "Adoption",
      desc: a.animal?.name || "Adoption validée",
      time: formatDate(a.created_at),
      icon: Heart,
      colorKey: "red",
    })),
  ];

  return (
    <ScrollView 
      style={{ flex: 1, backgroundColor: colors.background }} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
    >
      {/* Header */}
      <ScreenHeader
        title="Dashboard"
        subtitle="Bienvenue, Administrateur"
        colors={colors}
      />

      {/* Main Stats Card */}
      <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 16,
            padding: 16,
            elevation: 2,
            borderLeftWidth: 4,
            borderLeftColor: colors.primary,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <View>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>Total des animaux</Text>
              <Text style={{ fontSize: 28, fontWeight: "bold", color: colors.primary }}>{animalsSaved}</Text>
            </View>
            <View style={{ width: 50, height: 50, borderRadius: 12, backgroundColor: colors.primary + "15", justifyContent: "center", alignItems: "center" }}>
              <TrendingUp size={28} color={colors.primary} />
            </View>
          </View>
          <Text style={{ fontSize: 11, color: colors.textSecondary }}>+ {Math.floor(Math.random() * 20)}% par rapport au mois dernier</Text>
        </View>
      </View>

      {/* Stats Grid */}
      <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
        <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text, marginBottom: 12 }}>Statistiques principales</Text>
        <View style={{ gap: 12 }}>
          {dynamicStats.map((stat, i) => {
            const IconComponent = stat.icon;
            const statColor = colors[stat.colorKey as keyof typeof colors];
            return (
              <View key={i} style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14, elevation: 2, flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 12,
                    backgroundColor: typeof statColor === 'string' ? statColor + "15" : colors.border + "15",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <IconComponent size={24} color={statColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}>{stat.value}</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{stat.label}</Text>
                </View>
                <Activity size={18} color={colors.border} />
              </View>
            );
          })}
        </View>
      </View>

      {/* Recent Activities */}
      <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text }}>Activités récentes</Text>
          <TouchableOpacity>
            <Text style={{ fontSize: 12, color: colors.primary, fontWeight: "500" }}>Voir tout</Text>
          </TouchableOpacity>
        </View>
        <View style={{ gap: 10 }}>
          {recentActivities.map((activity) => {
            const IconComponent = activity.icon;
            const activityColor = colors[activity.colorKey as keyof typeof colors];
            return (
              <View key={activity.id} style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 12, elevation: 2, flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: typeof activityColor === 'string' ? activityColor + "15" : colors.border + "15",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <IconComponent size={20} color={activityColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>{activity.text}</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{activity.desc}</Text>
                </View>
                <Text style={{ fontSize: 10, color: colors.border, fontWeight: "500" }}>{activity.time}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Quick Actions */}
      <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
        <Text style={{ fontSize: 14, fontWeight: "bold", color: colors.text, marginBottom: 12 }}>Actions rapides</Text>
        <View style={{ gap: 8 }}>
          <TouchableOpacity style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 2, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: colors.primary + "15", justifyContent: "center", alignItems: "center" }}>
              <Users size={20} color={colors.primary} />
            </View>
            <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text, flex: 1 }}>Gérer les utilisateurs</Text>
            <Text style={{ fontSize: 12, color: colors.border }}>→</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 2, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: colors.red + "15", justifyContent: "center", alignItems: "center" }}>
              <AlertTriangle size={20} color={colors.red} />
            </View>
            <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text, flex: 1 }}>Signalements en attente</Text>
            <Text style={{ fontSize: 12, color: colors.border }}>→</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 12, elevation: 2, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: colors.yellow + "15", justifyContent: "center", alignItems: "center" }}>
              <FileText size={20} color={colors.yellow} />
            </View>
            <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text, flex: 1 }}>Factures impayées</Text>
            <Text style={{ fontSize: 12, color: colors.border }}>→</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
