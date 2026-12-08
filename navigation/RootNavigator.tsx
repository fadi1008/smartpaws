import React from "react";
import { useAuth } from "../services/AuthContext";
import LoginScreen from "../screens/AuthScreens/LoginScreen";
import SignupScreen from "../screens/AuthScreens/SignupScreen";
import SplashScreen from "../screens/AuthScreens/SplashScreen";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Home, AlertTriangle, Heart, User, BarChart3, FileText, Flag } from "lucide-react-native";
import HomeScreen from "../screens/HomeScreen";
import SignalementsScreen from "../screens/SignalementsScreen";
import SignalementDetailScreen from "../screens/SignalementDetailScreen";
import EditSignalementScreen from "../screens/EditSignalementScreen";
import AdoptionsScreen from "../screens/AdoptionsScreen";
import ProfilScreen from "../screens/ProfilScreen";
import DashboardScreen from "../screens/DashboardScreen";
import FacturesScreen from "../screens/FacturesScreen";
import FactureDetailScreen from "../screens/FactureDetailView";
import CreateFactureScreen from "../screens/CreateFactureScreen";
import MyContributionsScreen from "../screens/MyContributionsScreen";
import AssociationContactScreen from "../screens/AssociationContactScreen";
import ReclamationsScreen from "../screens/ReclamationsScreen";
import EditReclamationScreen from "../screens/EditReclamationScreen";
import SuggestionsScreen from "../screens/SuggestionsScreen";
import RecherchePage from "../screens/RecherchePage";
import EditProfileScreen from "../screens/EditProfileScreen";
import FavorisScreen from "../screens/FavorisScreen";
import DisponibilitesScreen from "../screens/DisponibilitesScreen";
import BecomeAssociationScreen from "../screens/BecomeAssociationScreen";
import { NotAuthorized } from "../components/NotAuthorized";
import { isScreenTabVisible } from "../utils/rolePermissions";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();

// ============= AUTH STACK =============
function AuthStackScreen() {
  return (
    <AuthStack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName="Login"
    >
      <AuthStack.Screen name="Splash" component={SplashScreen} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Signup" component={SignupScreen} />
    </AuthStack.Navigator>
  );
}

// ============= GUEST STACK (Visitor before login) =============
function GuestStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Home">
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Recherche" component={RecherchePage} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
    </Stack.Navigator>
  );
}

const tabScreenOptions = ({ route }: { route: any }) => ({
  headerShown: false,
  tabBarIcon: ({ focused, color, size }: { focused: boolean; color: string; size: number }) => {
    let icon;
    if (route.name === "HomeTab") icon = <Home size={size} color={color} />;
    else if (route.name === "SignalementsTab")
      icon = <AlertTriangle size={size} color={color} />;
    else if (route.name === "AdoptionsTab") icon = <Heart size={size} color={color} />;
    else if (route.name === "FacturesTab") icon = <FileText size={size} color={color} />;
    else if (route.name === "ReclamationsTab") icon = <Flag size={size} color={color} />;
    else if (route.name === "ProfilTab") icon = <User size={size} color={color} />;
    else if (route.name === "DashboardTab")
      icon = <BarChart3 size={size} color={color} />;
    return icon;
  },
  tabBarActiveTintColor: "#2563eb",
  tabBarInactiveTintColor: "#9ca3af",
  tabBarStyle: {
    borderTopColor: "#e5e7eb",
    backgroundColor: "#ffffff",
    paddingBottom: 8,
    paddingTop: 8,
    height: 60,
  },
  tabBarLabelStyle: {
    fontSize: 11,
    marginTop: 4,
  },
});

/**
 * ============= UNIFIED MAIN STACK FOR ALL ROLES =============
 * All roles now see the same tab order:
 * 1. Dashboard (admin only)
 * 2. Accueil (home)
 * 3. Adoptions
 * 4. Signalements
 * 5. Réclamations
 * 6. Factures
 * 7. Profil
 *
 * Non-visible tabs are hidden based on user role
 * Permission checks are handled at the screen level with NotAuthorized component
 */
function MainAppStack() {
  const { user } = useAuth();

  return (
    <Tab.Navigator screenOptions={tabScreenOptions}>
      {/* Dashboard - Admin only */}
      {isScreenTabVisible('Dashboard', user?.role) && (
        <Tab.Screen
          name="DashboardTab"
          component={DashboardScreen}
          options={{ tabBarLabel: "Dashboard" }}
        />
      )}

      {/* Home - All roles */}
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ tabBarLabel: "Accueil" }}
      />

      {/* Adoptions - All roles */}
      <Tab.Screen
        name="AdoptionsTab"
        component={AdoptionsScreen}
        options={{ tabBarLabel: "Adoptions" }}
      />

      {/* Signalements - Benevole, Association, Admin */}
      {isScreenTabVisible('Signalements', user?.role) && (
        <Tab.Screen
          name="SignalementsTab"
          component={SignalementsScreen}
          options={{ tabBarLabel: "Signalements" }}
        />
      )}

      {/* Reclamations - Benevole, Association, Admin */}
      {isScreenTabVisible('Reclamations', user?.role) && (
        <Tab.Screen
          name="ReclamationsTab"
          component={ReclamationsScreen}
          options={{ tabBarLabel: "Réclamations" }}
        />
      )}

      {/* Factures - Benevole, Association, Admin */}
      {isScreenTabVisible('Factures', user?.role) && (
        <Tab.Screen
          name="FacturesTab"
          component={FacturesScreen}
          options={{ tabBarLabel: "Factures" }}
        />
      )}

      {/* Profil - All roles */}
      <Tab.Screen
        name="ProfilTab"
        component={ProfilScreen}
        options={{ tabBarLabel: "Profil" }}
      />
    </Tab.Navigator>
  );
}

// ============= MAIN NAVIGATOR =============
export default function RootNavigator() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <SplashScreen />;
  }

  if (!isAuthenticated) {
    return <GuestStack />;
  }

  // All authenticated users use the unified MainAppStack
  // Permission differences are managed at the screen level
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName="MainApp"
    >
      {user?.role && ['admin', 'benevole', 'association', 'visitor'].includes(user.role) ? (
        <Stack.Screen
          name="MainApp"
          component={MainAppStack}
          options={{ animationEnabled: false }}
        />
      ) : (
        <Stack.Screen
          name="NotAuthorized"
          component={() => (
            <NotAuthorized message={`Rôle d'utilisateur non reconnu: ${user?.role}`} />
          )}
        />
      )}

      {/* Additional modal/overlay screens */}
      <Stack.Group screenOptions={{ presentation: "modal" }}>
        <Stack.Screen
          name="Recherche"
          component={RecherchePage}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="SignalementDetail"
          component={SignalementDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditSignalement"
          component={EditSignalementScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditReclamation"
          component={EditReclamationScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Factures"
          component={FacturesScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="FactureDetail"
          component={FactureDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="CreateFacture"
          component={CreateFactureScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="AssociationContact"
          component={AssociationContactScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="MyContributions"
          component={MyContributionsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Reclamations"
          component={ReclamationsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Suggestions"
          component={SuggestionsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Favoris"
          component={FavorisScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Disponibilites"
          component={DisponibilitesScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="BecomeAssociation"
          component={BecomeAssociationScreen}
          options={{ headerShown: false }}
        />
      </Stack.Group>
    </Stack.Navigator>
  );
}
