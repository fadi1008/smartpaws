// Export tous les services
export * from "./services/mockData";
export * from "./services/roles";
export * from "./services/api";
export { StorageService } from "./services/storage";

// Export tous les hooks
export { useToast } from "./hooks/useToast";
export { useIsMobile } from "./hooks/useMobile";
export * from "./hooks/useApi";

// Export tous les utilitaires
export { cn } from "./utils/utils";
export { validators, validateForm } from "./utils/validators";
export * from "./utils/constants";

// Export les types
export type { User, Animal, Signalement, Facture, Reclamation, Veterinaire, Association, Notification } from "./types/index";
