// Types et interfaces pour l'application

export type UserRole = "visitor" | "benevole" | "association" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  location?: string;
  region?: string;  // ✅ NEW: Gouvernorat pour notifications par région
  association_id?: string;
  role: UserRole;
  avatar?: string;
  is_active: boolean;
  is_verified: boolean;  // ✅ NEW: Trust flag (benevole vérifié, association validée)
  last_login?: string;  // ✅ NEW: Activity tracking (ISO datetime or null)
  permissions: string[];
  created_at: string;
  updated_at: string;
}

export interface Animal {
  id: string;
  name: string;
  species: "Chat" | "Chien" | "Oiseau" | "Lapin" | "Hamster" | "Autre";
  age: string;
  sex: "Male" | "Female";
  size: "Petit" | "Moyen" | "Grand";
  location: string;
  city?: string;
  breed?: string;
  behavior?: string;
  description?: string;
  status: "Disponible" | "Adopté" | "En traitement";
  vaccinated: boolean;
  sterilized: boolean;
  health_status?: string;
  image_url?: string | null;
  photos_urls?: string[];
  organization_id: string;
  creator_id?: string;
  preferences_metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Signalement {
  id: string;
  species: "Chat" | "Chien";
  description: string;
  region: string;
  location_details: string;
  location?: string; // Pour la compatibilité rétroactive
  latitude?: string;
  longitude?: string;
  status: "Signalé" | "En attente" | "Assignée" | "Traitée" | "Fermée" | "EN_ATTENTE" | "ASSIGNE" | "EN_COURS" | "RESOLU";  // ✅ NEW: Support old + new statuses
  priority: "Basse" | "Normale" | "Haute" | "Critique";
  reporter_id: string;
  assigned_to_id?: string;  // ✅ NEW: Who is assigned (benevole/association)
  expires_at?: string;  // ✅ NEW: When assignment expires (15min timeout) - ISO datetime or null
  confirmed_at?: string;  // ✅ NEW: When presence was confirmed - ISO datetime or null
  images_urls?: string[];  // Liste des images (URLs ou base64) - Present when fetching detail
  images_count?: number;   // Count of images - Present when fetching list
  created_at: string;
  updated_at: string;
}

// Adoption Status Enum - Uses French API values
export enum AdoptionStatusEnum {
  PENDING = "En attente",
  APPROVED = "Approuvée",
  REJECTED = "Rejetée",
  COMPLETED = "Finalisée",
}

export interface Adoption {
  id: string;
  animal_id: string;
  requester_id: string;
  status: "En attente" | "Approuvée" | "Rejetée" | "Finalisée";
  compatibility_score?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Facture {
  id: string;
  organization_id: string;
  invoice_number: string;
  amount: number;
  tva_rate: number;
  total_amount?: number;
  description: string;
  status: "En attente" | "Payée" | "Annulée" | "EN_ATTENTE" | "PAYEE";
  paid_amount?: number;  // ✅ Amount already paid
  due_date: string;
  paid_date?: string;
  created_at: string;
  updated_at: string;
  remaining_amount?: number;
  is_fully_covered?: boolean;
  total_contributions?: number;
  total_contributed_amount?: number;
  contributions_by_status?: Record<string, number>;
}

export interface Contribution {
  id: string;
  facture_id: string;
  contributor_id: string;
  contributor_name: string;
  contributor_phone?: string;
  contributor_email: string;
  proposed_amount: number;
  description?: string;
  status: "En attente" | "Acceptée" | "Refusée" | "Annulée";
  response_message?: string;
  created_at: string;
  updated_at: string;
  responded_at?: string;
  notification_sent?: boolean;
}

export interface FactureWithContributions extends Facture {
  contributions: Contribution[];
  remaining_amount: number;
  is_fully_covered: boolean;
  total_contributions: number;
  total_contributed_amount: number;
  contributions_by_status: Record<string, number>;
}

export interface Reclamation {
  id: string;
  user_id: string;
  subject: string;
  description: string;
  category: "Service" | "Animal" | "Facture" | "Autre";
  priority: "Basse" | "Normale" | "Haute";
  status: "En attente" | "En cours" | "Résolue" | "Fermée";
  response?: string;
  resolution?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

export interface Veterinaire {
  id: number;
  name: string;
  ville: string;
  specialite: string;
  phone: string;
  adresse: string;
}

export interface Association {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city: string;
  website?: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export type NotificationType = 
  | "signalement" 
  | "facture" 
  | "match" 
  | "reclamation" 
  | "adoption"
  | "system"
  | "message"
  | "alert"
  | "geolocation";

export interface GeolocationData {
  latitude: number;
  longitude: number;
  distance_km?: number;
  city?: string;
  region?: string;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title?: string;
  message: string;
  text?: string; // Legacy compatibility
  read: boolean;
  created_at: string;
  updated_at?: string;
  related_id?: string;
  related_type?: string;
  user_id: string;
  icon?: string;
  priority?: "low" | "normal" | "high" | "critical";
  actionUrl?: string;
  sender_id?: string;
  sender_role?: UserRole;
  contact_info?: {
    name: string;
    phone?: string;
    email?: string;
  };
  geolocation?: GeolocationData;
  tags?: string[];
  is_grouped?: boolean;
  grouped_count?: number;
  metadata?: Record<string, any>;
}

export interface NotificationPreference {
  user_id: string;
  notification_type: NotificationType;
  enabled: boolean;
  quiet_hours_start?: string; // HH:MM
  quiet_hours_end?: string;   // HH:MM
  frequency?: "instant" | "daily" | "weekly";
  delivery_method?: "in_app" | "push" | "email" | "sms";
  created_at: string;
  updated_at: string;
}

export interface NotificationFilter {
  type?: NotificationType;
  read?: boolean;
  priority?: "low" | "normal" | "high" | "critical";
  sender_role?: UserRole;
  has_geolocation?: boolean;
  tags?: string[];
  date_from?: string;
  date_to?: string;
}
