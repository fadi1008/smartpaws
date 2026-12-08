// Constantes de configuration
export const APP_CONFIG = {
  NAME: "SmartPaws",
  VERSION: "1.0.0",
  API_BASE_URL: "https://api.smartpaws.com (à remplacer)",
  TIMEOUT: 10000,
};

// Constantes pour les espèces animales
export const ANIMAL_SPECIES = ["Chat", "Chien"];

// Constantes pour les états des animaux
export const ANIMAL_STATES = ["Blessé", "Abandonné", "Affamé", "En danger"];

// Constantes pour les statuts de signalement
export const SIGNALEMENT_STATUSES = ["Signalé", "Assigné", "En cours", "Clôturé"];

// Constantes pour les urgences
export const URGENCY_LEVELS = ["normal", "urgent", "critique"];

// Constantes pour les types de réclamations
export const COMPLAINT_TYPES = ["Maltraitance", "Signalement incorrect", "Problème adoption", "Autre"];

// Constantes pour les types de soins/factures
export const CARE_TYPES = ["Consultation", "Vaccination", "Chirurgie", "Soins intensifs", "Stérilisation"];

// Constantes pour les régions de la Tunisie
export const TUNISIAN_REGIONS = [
  "Tunis",
  "Ariana",
  "Ben Arous",
  "La Manouba",
  "Zaghouan",
  "Nabeul",
  "Sousse",
  "Monastir",
  "Mahdia",
  "Sfax",
  "Gafsa",
  "Tozeur",
  "Kebili",
  "Tataouine",
  "Médenine",
  "Djerba",
  "Kairouan",
  "Kasserine",
  "Sidi Bouzid",
  "Jendouba",
  "Le Kef",
  "Siliana",
  "Béja",
  "Bizerte",
];

// Constantes pour les villes principales
export const CITIES = ["Tunis", "Sousse", "Sfax", "Bizerte", "Nabeul", "Ben Arous"];

// Constantes pour les filtres
export const FILTERS = {
  ANIMALS: ["Tous", "Chat", "Chien"],
  VETS: ["Toutes", "Chirurgie", "Dermatologie", "Urgences", "Vaccination"],
};

// Messages d'erreur
export const ERROR_MESSAGES = {
  NETWORK_ERROR: "Erreur de connexion réseau. Vérifiez votre connexion.",
  SERVER_ERROR: "Une erreur serveur s'est produite. Veuillez réessayer.",
  INVALID_CREDENTIALS: "Email ou mot de passe incorrect.",
  REQUIRED_FIELD: "Ce champ est obligatoire.",
  INVALID_EMAIL: "Adresse email invalide.",
  INVALID_PHONE: "Numéro de téléphone invalide.",
};

// Messages de succès
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: "Connexion réussie!",
  LOGOUT_SUCCESS: "Déconnexion réussie!",
  SAVE_SUCCESS: "Sauvegardé avec succès!",
  DELETE_SUCCESS: "Supprimé avec succès!",
  CREATE_SUCCESS: "Créé avec succès!",
};
