import { UserRole } from "../types";

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  location: string;
  role: UserRole;
  joinDate: string;
  avatar?: string;
}

export const currentUser: UserProfile = {
  name: "Ahmed Ben Ali",
  email: "ahmed@example.com",
  phone: "+216 55 123 456",
  location: "Tunis, Tunisie",
  role: "benevole",
  joinDate: "Jan 2025",
};

export const roleLabels: Record<UserRole, string> = {
  visitor: "Visiteur",
  benevole: "Bénévole",
  association: "Association",
  admin: "Administrateur",
};

export const roleColors: Record<UserRole, string> = {
  visitor: "bg-blue-100 text-blue-700",
  benevole: "bg-green-100 text-green-700",
  association: "bg-purple-100 text-purple-700",
  admin: "bg-red-100 text-red-700",
};

export const roleStats: Record<UserRole, Array<{ label: string; value: string }>> = {
  visitor: [
    { label: "Signalements", value: "12" },
    { label: "Demandes", value: "3" },
  ],
  benevole: [
    { label: "Interventions", value: "4" },
    { label: "Terminées", value: "18" },
  ],
  association: [
    { label: "Animaux suivis", value: "27" },
    { label: "Factures", value: "14" },
  ],
  admin: [
    { label: "Signalements", value: "2,103" },
    { label: "Adoptions", value: "832" },
    { label: "Utilisateurs", value: "4,521" },
    { label: "Factures", value: "156" },
  ],
};
