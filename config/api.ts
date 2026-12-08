/**
 * API Configuration
 * 
 * Change cette valeur selon votre environnement:
 * - Développement: http://votre-ip-locale:8000
 * - Production: https://votre-domaine.com
 */

// Pour le développement, remplacer par votre IP locale
// IP actuelle: 192.168.1.24

export const API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://api.smartpaws.com"
    : "http://192.168.1.24:8000";

// Configuration de développement pour appareil mobile
// Décommentez et remplacez par votre IP locale
// export const API_BASE_URL = "http://192.168.1.100:8000";

export const API_ENDPOINTS = {
  AI: {
    CHAT: "/api/v1/ai/chat",
    DIAGNOSE_SKIN: "/api/v1/ai/diagnose-skin",
  },
  AUTH: {
    LOGIN: "/api/v1/auth/login",
    SIGNUP: "/api/v1/auth/signup",
  },
  USERS: {
    PROFILE: "/api/v1/users/profile",
    UPDATE: "/api/v1/users/profile",
  },
};
