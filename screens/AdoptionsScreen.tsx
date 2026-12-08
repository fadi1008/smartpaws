import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  ActivityIndicator,
  FlatList,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/core";
import {
  Search,
  X,
  Heart,
  MapPin,
  Calendar,
  User,
  Filter as FilterIcon,
  ChevronDown,
  FileText,
  ArrowLeft,
  Mail,
  Phone,
  CheckCircle,
  Trash2,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import { adoptionService, animalService, userService } from "../services/api";
import { Animal, User as UserType } from "../types";
import { useTheme, useToast } from "../hooks";
import { useAuth } from "../hooks/useAuth";

// 🌍 Tunisian Regions (24 gouvernorats)
const TUNISIAN_REGIONS = [
  "Ariana",
  "Béja",
  "Ben Arous",
  "Bizerte",
  "Djerba",
  "Gabès",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kebili",
  "Kef",
  "Mahdia",
  "Manouba",
  "Médenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
];

interface FilterState {
  name?: string;
  species?: string;
  city?: string;
  size?: string;
  age?: string;
  breed?: string;
  behavior?: string;
  vaccinated?: boolean;
  sterilized?: boolean;
}

export default function AdoptionsScreen({ route }: any) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const safeTopSpacing = Math.max(insets.top, 16);
  const navigation = useNavigation<any>();
  const { toasts, addToast, removeToast } = useToast(1);

  // State
  const [allAnimals, setAllAnimals] = useState<Animal[]>([]);
  const [myCreatedAnimals, setMyCreatedAnimals] = useState<Animal[]>([]);
  const [allAdoptions, setAllAdoptions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMyCreatedAnimals, setShowMyCreatedAnimals] = useState(false);
  const [showDetail, setShowDetail] = useState<string | null>(null);
  const [currentAnimal, setCurrentAnimal] = useState<Animal | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [showAddAnimalModal, setShowAddAnimalModal] = useState(false);
  const [showContactCreator, setShowContactCreator] = useState(false);
  const [currentCreator, setCurrentCreator] = useState<UserType | null>(null);
  const [isLoadingCreator, setIsLoadingCreator] = useState(false);
  const [isSubmittingAnimal, setIsSubmittingAnimal] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null);
  const [isEditingAnimal, setIsEditingAnimal] = useState(false);
  const [selectedAnimalPhotos, setSelectedAnimalPhotos] = useState<string[]>([]);
  const [animalPhotoPreviews, setAnimalPhotoPreviews] = useState<string[]>([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showRegionPicker, setShowRegionPicker] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [animalToDelete, setAnimalToDelete] = useState<Animal | null>(null);
  const [isDeletingAnimal, setIsDeletingAnimal] = useState(false);
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    species: "Chat",
    age: "",
    sex: "Male",
    size: "Moyen",
    location: "",
    city: "",
    description: "",
    breed: "",
    behavior: "",
    health_status: "",
    vaccinated: false,
    sterilized: false,
    status: "Disponible",
    image_url: "",
    photos_urls: [] as string[],
  });

  // Filter state
  const [filters, setFilters] = useState<FilterState>({});
  const [searchText, setSearchText] = useState("");
  const [activeSpecies, setActiveSpecies] = useState<string | null>(null);

  const species = ["Chat", "Chien"];
  const sizes = ["Petit", "Moyen", "Grand"];
  const animalStatuses = ["Disponible", "Adopté", "En traitement"] as const;

  const getAnimalStatusLabel = (status?: string | null) => {
    switch (status) {
      case "Disponible":
        return "Encore non adopté";
      case "Adopté":
        return "Adopté";
      case "En traitement":
        return "En traitement";
      default:
        return "Statut inconnu";
    }
  };

  const getAnimalStatusColors = (status?: string | null) => {
    switch (status) {
      case "Disponible":
        return {
          backgroundColor: colors.primary + "15",
          borderColor: colors.primary + "40",
          textColor: colors.primary,
        };
      case "Adopté":
        return {
          backgroundColor: colors.green + "15",
          borderColor: colors.green + "40",
          textColor: colors.green,
        };
      case "En traitement":
        return {
          backgroundColor: colors.yellow + "15",
          borderColor: colors.yellow + "40",
          textColor: colors.yellow,
        };
      default:
        return {
          backgroundColor: colors.border,
          borderColor: colors.border,
          textColor: colors.textSecondary,
        };
    }
  };

  const getAnimalPhotos = (animal: Animal | null) => {
    if (!animal) {
      return [] as string[];
    }

    const photos = Array.isArray(animal.photos_urls) ? animal.photos_urls : [];
    const fallback = animal.image_url ? [animal.image_url] : [];

    return [...photos, ...fallback].filter((photo, index, list) => Boolean(photo) && list.indexOf(photo) === index);
  };

  // Load data
  useEffect(() => {
    loadData();
  }, [user]);

  // Synchronize currentAnimal with updated data
  useEffect(() => {
    if (currentAnimal?.id) {
      const updatedAnimal = allAnimals.find((a) => a.id === currentAnimal.id) || 
                           myCreatedAnimals.find((a) => a.id === currentAnimal.id);
      if (updatedAnimal) {
        setCurrentAnimal(updatedAnimal);
      }
    }
  }, [allAnimals, myCreatedAnimals]);

  useEffect(() => {
    setCurrentPhotoIndex(0);
  }, [currentAnimal?.id]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Load animals with pagination (first 50 to avoid huge payload)
      let allAnimalsData: any = [];
      try {
        const allAnimalsResponse: any = await animalService.getAll({ skip: 0, limit: 100 });

        // Handle both array and { total, items } response formats
        if (Array.isArray(allAnimalsResponse)) {
          allAnimalsData = allAnimalsResponse;
        } else if (allAnimalsResponse?.items) {
          allAnimalsData = allAnimalsResponse.items;
        } else {
          allAnimalsData = [];
        }
      } catch (err) {
        // Fallback to getAvailable() if getAll fails
        try {
          const availableAnimals = await animalService.getAvailable();
          allAnimalsData = availableAnimals;
        } catch (err2) {
          console.error("Failed to load animals:", err2);
          allAnimalsData = [];
        }
      }

      // Ensure we have an array
      const fullAnimals = Array.isArray(allAnimalsData) ? allAnimalsData : [];
      
      setAllAnimals(fullAnimals);

      // Load user's created animals (for benevole, association, admin)
      if (user?.id && (user.role === "benevole" || user.role === "association" || user.role === "admin")) {
        const createdAnimals = fullAnimals.filter(
          (animal: any) => animal.creator_id === user.id
        );
        setMyCreatedAnimals(createdAnimals);
      }

      // Load all adoptions if admin (with pagination)
      if (user?.id && user.role === "admin") {
        const adoptions = await adoptionService.getAll({ skip: 0, limit: 100 });
        setAllAdoptions(Array.isArray(adoptions) ? adoptions : []);
      }
    } catch (err) {
      console.error("Error loading data:", err);
      setError("Impossible de charger les données");
    } finally {
      setIsLoading(false);
    }
  };

  // Open gallery picker directly
  const selectAnimalPhoto = async () => {
    try {
      setIsUploadingPhoto(true);

      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        setError(
          "Permission d'acces a la galerie requise pour ajouter des photos"
        );
        return;
      }

      const remainingSlots = Math.max(0, 5 - selectedAnimalPhotos.length);
      if (remainingSlots === 0) {
        setError("Maximum 5 photos autorise");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        allowsMultiple: true,
      } as any);

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const photoUris = result.assets.slice(0, remainingSlots).map((a) => a.uri);
      await handlePhotosSelected(photoUris);
    } catch (err) {
      console.error("Erreur lors de la selection de photo:", err);
      setError("Impossible de selectionner les photos");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Handle photos selected from gallery
  const handlePhotosSelected = async (photoUris: string[]) => {
    try {
      if (photoUris.length === 0) {
        return;
      }

      const newPreviews: string[] = [];
      const newPhotos: string[] = [];
      let invalidCount = 0;

      // Process each selected photo URI
      for (const uri of photoUris) {
        // Stop if we've reached the max of 5 total photos
        if (selectedAnimalPhotos.length + newPhotos.length >= 5) {
          invalidCount += photoUris.length - newPhotos.length;
          break;
        }

        // For media library URIs, we need to get base64 via FileSystem
        try {
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
          });

          const mimeType = "image/jpeg"; // Media library returns JPEGs by default
          const imageData = `data:${mimeType};base64,${base64}`;

          newPreviews.push(uri);
          newPhotos.push(imageData);
        } catch (err) {
          console.error("Error converting photo:", err);
          invalidCount++;
        }
      }

      if (newPhotos.length === 0) {
        setError(invalidCount > 0 ? "Erreur lors du traitement des images" : "Aucune image sélectionnée");
        return;
      }

      setAnimalPhotoPreviews((prev) => [...prev, ...newPreviews].slice(0, 5));
      setSelectedAnimalPhotos((prev) => {
        const updated = [...prev, ...newPhotos].slice(0, 5);
        setFormData((current) => ({
          ...current,
          image_url: updated[0] || "",
          photos_urls: updated,
        }));
        return updated;
      });

      if (invalidCount > 0) {
        setError(`${newPhotos.length} photo(s) ajoutée(s). ${invalidCount} image(s) ignorée(s)`);
        setTimeout(() => setError(null), 3000);
      } else {
        setError(null);
      }
    } catch (err) {
      console.error("Erreur lors du traitement des photos:", err);
      setError("Impossible de traiter les photos");
    }
  };

  // Remove one selected photo by index
  const removeAnimalPhoto = (index: number) => {
    setAnimalPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
    setSelectedAnimalPhotos((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      setFormData((current) => ({
        ...current,
        image_url: updated[0] || "",
        photos_urls: updated,
      }));
      return updated;
    });
  };

  // Create or update an animal
  const createAnimal = async () => {
    try {
      // Validate required fields
      if (!formData.name.trim()) {
        setError("Le nom de l'animal est obligatoire");
        return;
      }
      if (!formData.location.trim()) {
        setError("La localisation est obligatoire");
        return;
      }
      if (!formData.age.trim()) {
        setError("L'âge est obligatoire");
        return;
      }

      setIsSubmittingAnimal(true);
      setError(null);

      const animalData = {
        name: formData.name.trim(),
        species: formData.species as "Chat" | "Chien" | "Oiseau" | "Lapin" | "Hamster" | "Autre",
        age: formData.age.trim(),
        sex: formData.sex as "Male" | "Female",
        size: formData.size as "Petit" | "Moyen" | "Grand",
        location: formData.location.trim(),
        city: formData.city.trim() || undefined,
        description: formData.description.trim() || undefined,
        breed: formData.breed.trim() || undefined,
        behavior: formData.behavior.trim() || undefined,
        health_status: formData.health_status.trim() || undefined,
        vaccinated: formData.vaccinated,
        sterilized: formData.sterilized,
        status: formData.status as "Disponible" | "Adopté" | "En traitement",
        image_url: formData.image_url || null,
        photos_urls: selectedAnimalPhotos,
      };

      let result: Animal | undefined;
      if (editingAnimal) {
        // Update existing animal
        result = await animalService.update(editingAnimal.id, animalData);
        if (result) {
          const updatedAnimal = result;
          // Update in animals list
          setAllAnimals((prev) =>
            prev.map((a) => (a.id === editingAnimal.id ? updatedAnimal : a))
          );
          // Update in my created animals
          setMyCreatedAnimals((prev) =>
            prev.map((a) => (a.id === editingAnimal.id ? updatedAnimal : a))
          );
          setError("Animal mis à jour avec succès!");
          setEditingAnimal(null);
          setIsEditingAnimal(false);
        }
      } else {
        // Create new animal
        result = await animalService.create(animalData);
        if (result) {
          const newAnimal = result;
          // Add to animals list
          setAllAnimals((prev) => [...prev, newAnimal]);
          // Add to my created animals
          setMyCreatedAnimals((prev) => [...prev, newAnimal]);
          setError("Animal ajouté avec succès!");
        }
      }

      // Reset form
      setFormData({
        id: "",
        name: "",
        species: "Chat",
        age: "",
        sex: "Male",
        size: "Moyen",
        location: "",
        city: "",
        description: "",
        breed: "",
        behavior: "",
        health_status: "",
        vaccinated: false,
        sterilized: false,
        status: "Disponible",
        image_url: "",
        photos_urls: [],
      });
      setSelectedAnimalPhotos([]);
      setAnimalPhotoPreviews([]);

      // Close modal
      setShowAddAnimalModal(false);

      // Clear message after 2 seconds
      setTimeout(() => setError(null), 2000);
    } catch (err: any) {
      console.error("Erreur lors de l'enregistrement:", err);
      setError(err.response?.data?.detail || err.message || "Erreur lors de l'enregistrement de l'animal");
    } finally {
      setIsSubmittingAnimal(false);
    }
  };

  // Start editing an animal
  const startEditingAnimal = (animal: Animal) => {
    setEditingAnimal(animal);
    setIsEditingAnimal(true);
    setFormData({
      id: animal.id,
      name: animal.name,
      species: animal.species,
      age: animal.age,
      sex: animal.sex,
      size: animal.size,
      location: animal.location,
      city: animal.city || "",
      description: animal.description || "",
      breed: animal.breed || "",
      behavior: animal.behavior || "",
      health_status: animal.health_status || "",
      vaccinated: animal.vaccinated,
      sterilized: animal.sterilized,
      status: animal.status || "Disponible",
      image_url: animal.image_url || "",
      photos_urls: animal.photos_urls || (animal.image_url ? [animal.image_url] : []),
    });

    const existingPhotos = animal.photos_urls?.length
      ? animal.photos_urls
      : animal.image_url
      ? [animal.image_url]
      : [];
    setSelectedAnimalPhotos(existingPhotos);
    setAnimalPhotoPreviews(existingPhotos);

    setShowAddAnimalModal(true);
  };

  // Delete an animal
  const deleteAnimal = async (animal: Animal) => {
    // Open confirmation modal
    setAnimalToDelete(animal);
    setShowDeleteConfirmation(true);
  };

  // Confirm and execute deletion
  const confirmDeleteAnimal = async () => {
    if (!animalToDelete) return;

    try {
      setIsDeletingAnimal(true);
      await animalService.delete(animalToDelete.id);

      // Remove from animals list
      setAllAnimals((prev) => prev.filter((a) => a.id !== animalToDelete.id));
      // Remove from my created animals
      setMyCreatedAnimals((prev) => prev.filter((a) => a.id !== animalToDelete.id));

      // Close confirmation modal
      setShowDeleteConfirmation(false);
      setAnimalToDelete(null);

      // Show success toast
      const toastId = String(Date.now());
      addToast({
        id: toastId,
        type: "success",
        message: `✅ Suppression réussie : ${animalToDelete.name} a été retiré avec succès.`,
      });

      // Auto-remove toast after 4 seconds
      setTimeout(() => {
        removeToast(toastId);
      }, 4000);
    } catch (err: any) {
      console.error("Erreur lors de la suppression:", err);
      
      // Show error toast
      const errorToastId = String(Date.now());
      addToast({
        id: errorToastId,
        type: "error",
        message: "❌ Erreur : Impossible de supprimer l'animal.",
      });

      // Auto-remove error toast after 4 seconds
      setTimeout(() => {
        removeToast(errorToastId);
      }, 4000);
    } finally {
      setIsDeletingAnimal(false);
    }
  };

  // Cancel deletion
  const cancelDeleteAnimal = () => {
    setShowDeleteConfirmation(false);
    setAnimalToDelete(null);
  };

  // Filter animals based on current filters
  const getFilteredAnimals = () => {
    let filtered = allAnimals;

    // Multi-property search (searches all fields, not just name)
    if (searchText) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter((a) => {
        // Search in all string properties
        return (
          a.name?.toLowerCase().includes(searchLower) ||
          a.species?.toLowerCase().includes(searchLower) ||
          a.city?.toLowerCase().includes(searchLower) ||
          a.location?.toLowerCase().includes(searchLower) ||
          a.breed?.toLowerCase().includes(searchLower) ||
          a.behavior?.toLowerCase().includes(searchLower) ||
          a.age?.toLowerCase().includes(searchLower) ||
          a.size?.toLowerCase().includes(searchLower) ||
          a.description?.toLowerCase().includes(searchLower) ||
          a.health_status?.toLowerCase().includes(searchLower)
        );
      });
    }

    // Advanced filters for Admin only
    if (user?.role === "admin") {
      // Simple species filter using activeSpecies (same as volunteers)
      if (activeSpecies) {
        filtered = filtered.filter((a) => a.species === activeSpecies);
      }
      if (filters.species && filters.species !== "Tous") {
        filtered = filtered.filter((a) => a.species === filters.species);
      }
      if (filters.city) {
        filtered = filtered.filter(
          (a) =>
            a.city?.toLowerCase().includes(filters.city!.toLowerCase()) ||
            a.location?.toLowerCase().includes(filters.city!.toLowerCase())
        );
      }
      if (filters.size) {
        filtered = filtered.filter((a) => a.size === filters.size);
      }
      if (filters.breed) {
        filtered = filtered.filter((a) =>
          a.breed?.toLowerCase().includes(filters.breed!.toLowerCase())
        );
      }
      if (filters.age) {
        filtered = filtered.filter((a) =>
          a.age?.toLowerCase().includes(filters.age!.toLowerCase())
        );
      }
      if (filters.behavior) {
        filtered = filtered.filter((a) =>
          a.behavior?.toLowerCase().includes(filters.behavior!.toLowerCase())
        );
      }
      if (filters.vaccinated !== undefined) {
        filtered = filtered.filter((a) => a.vaccinated === filters.vaccinated);
      }
      if (filters.sterilized !== undefined) {
        filtered = filtered.filter((a) => a.sterilized === filters.sterilized);
      }
    } else if (user?.role === "benevole" || user?.role === "association") {
      // Simple species filter for volunteers and associations
      if (activeSpecies) {
        filtered = filtered.filter((a) => a.species === activeSpecies);
      }
    }

    return filtered;
  };

  const displayedAnimals = getFilteredAnimals();

  const closeAnimalModal = () => {
    setShowAddAnimalModal(false);
    setEditingAnimal(null);
    setIsEditingAnimal(false);
    setSelectedAnimalPhotos([]);
    setAnimalPhotoPreviews([]);
    setFormData({
      id: "",
      name: "",
      species: "Chat",
      age: "",
      sex: "Male",
      size: "Moyen",
      location: "",
      city: "",
      description: "",
      breed: "",
      behavior: "",
      health_status: "",
      vaccinated: false,
      sterilized: false,
      status: "Disponible",
      image_url: "",
      photos_urls: [],
    });
  };

  const requestAdoption = async (animal: Animal) => {
    if (!user?.id) {
      setError("Veuillez vous connecter pour demander une adoption");
      return;
    }

    try {
      setIsLoading(true);
      // Make adoption request
      await adoptionService.requestAdoption(animal.id);
      
      // Close modal and show success message
      setShowDetail(null);
      setCurrentAnimal(null);
      setError(null);
      
      // Reload data to update adopted animals list
      await loadData();
      
      // Show success toast
      const toastId = String(Date.now());
      addToast({
        id: toastId,
        type: "success",
        message: "Demande d'adoption envoyée avec succès",
      });

      // Auto-remove toast after 3 seconds
      setTimeout(() => {
        removeToast(toastId);
      }, 3000);
    } catch (err) {
      console.error("Erreur lors de la demande d'adoption:", err);
      setError("Impossible de soumettre la demande d'adoption");
    } finally {
      setIsLoading(false);
    }
  };

  const loadCreatorInfo = async (creatorId: string | number) => {
    try {
      setIsLoadingCreator(true);
      console.log("Chargement du créateur avec ID:", creatorId, "Type:", typeof creatorId);
      
      if (!creatorId) {
        throw new Error("ID du créateur manquant");
      }
      
      console.log("Appel à userService.getUserById avec:", creatorId);
      const creator = await userService.getUserById(creatorId);
      console.log("Créateur chargé:", creator);
      
      if (!creator) {
        throw new Error("Créateur non trouvé");
      }
      
      setCurrentCreator(creator);
      setShowContactCreator(true);
    } catch (err: any) {
      console.error("Erreur lors du chargement du créateur:", err);
      console.error("Message d'erreur:", err?.message || String(err));
      
      const toastId = String(Date.now());
      addToast({
        id: toastId,
        type: "success",
        message: "Erreur: " + (err?.message || "Impossible de charger le créateur"),
      });
      setTimeout(() => removeToast(toastId), 3000);
    } finally {
      setIsLoadingCreator(false);
    }
  };

  // Check if current user can adopt this animal
  const canRequestAdoption = (animal: Animal) => {
    return animal.creator_id !== user?.id && animal.status === "Disponible";
  };

  const updateAnimalStatus = async (animal: Animal, status: "Disponible" | "Adopté" | "En traitement") => {
    try {
      setIsSubmittingAnimal(true);

      const updatedAnimal = await animalService.update(animal.id, { status });
      if (!updatedAnimal) {
        throw new Error("Impossible de mettre à jour le statut");
      }

      setAllAnimals((prev) => prev.map((item) => (item.id === animal.id ? updatedAnimal : item)));
      setMyCreatedAnimals((prev) => prev.map((item) => (item.id === animal.id ? updatedAnimal : item)));
      setCurrentAnimal(updatedAnimal);

      const toastId = String(Date.now());
      addToast({
        id: toastId,
        type: "success",
        message: `Statut mis à jour: ${getAnimalStatusLabel(status)}`,
      });
      setTimeout(() => removeToast(toastId), 2500);
    } catch (err: any) {
      console.error("Erreur lors de la mise à jour du statut:", err);
      const toastId = String(Date.now());
      addToast({
        id: toastId,
        type: "error",
        message: err?.message || "Impossible de modifier le statut",
      });
      setTimeout(() => removeToast(toastId), 3000);
    } finally {
      setIsSubmittingAnimal(false);
    }
  };

  // Handle contact creator or request adoption
  const handleAnimalAction = (animal: Animal) => {
    if (animal.creator_id !== user?.id) {
      // Open contact modal for other users' animals
      loadCreatorInfo(animal.creator_id || "");
    } else {
      // Open details for own animals
      setShowDetail(animal.id);
      setCurrentAnimal(animal);
    }
  };

  // Render animal card with improved design
  const renderAnimalCard = (animal: Animal) => {
    const isMyAnimal = animal.creator_id === user?.id;
    const isAdoptable = animal.status === "Disponible";

    return (
      <TouchableOpacity
        key={animal.id}
        onPress={() => {
          setShowDetail(animal.id);
          setCurrentAnimal(animal);
        }}
        style={{
          backgroundColor: colors.surface,
          borderRadius: 16,
          overflow: "hidden",
          marginBottom: 12,
          elevation: 3,
          borderWidth: isMyAnimal ? 2 : 1,
          borderColor: isMyAnimal ? colors.primary : colors.border,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 4,
        }}
      >
        <View style={{ padding: 14 }}>
          {/* Header Section: Photo + Quick Info */}
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
            {/* Photo - Circular 120x120px */}
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: colors.border,
                justifyContent: "center",
                alignItems: "center",
                overflow: "hidden",
                borderWidth: isMyAnimal ? 3 : 2,
                borderColor: isMyAnimal ? colors.primary : colors.primary,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 4,
                elevation: 3,
                flexShrink: 0,
              }}
            >
              {animal.image_url ? (
                <Image
                  source={{ uri: animal.image_url }}
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 60,
                  }}
                />
              ) : (
                <Text style={{ fontSize: 48 }}>🐾</Text>
              )}
            </View>

            {/* Primary Info Section */}
            <View
              style={{
                flex: 1,
                justifyContent: "space-between",
              }}
            >
              {/* Name + Owner Badge */}
              <View style={{ marginBottom: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "800",
                      color: colors.text,
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {animal.name}
                  </Text>
                  {/* "Votre animal" Badge - Enhanced */}
                  {isMyAnimal && (
                    <View
                      style={{
                        backgroundColor: colors.primary,
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        flexShrink: 0,
                        shadowColor: colors.primary,
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.15,
                        shadowRadius: 3,
                        elevation: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "800",
                          color: "white",
                        }}
                      >
                        👤 Votre animal
                      </Text>
                    </View>
                  )}
                </View>

                {/* Species, Age, Size */}
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.textSecondary,
                    fontWeight: "600",
                  }}
                  numberOfLines={1}
                >
                  {animal.species} • {animal.age} • {animal.size}
                </Text>
              </View>

              {/* Status + Health Indicators */}
              <View style={{ gap: 5 }}>
                <View
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: getAnimalStatusColors(animal.status).backgroundColor,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderWidth: 1,
                    borderColor: getAnimalStatusColors(animal.status).borderColor,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: getAnimalStatusColors(animal.status).textColor,
                    }}
                  >
                    {getAnimalStatusLabel(animal.status)}
                  </Text>
                </View>

                {/* Health Indicators - Inline */}
                <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
                  {animal.vaccinated && (
                    <View
                      style={{
                        backgroundColor: colors.green + "15",
                        borderRadius: 5,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderWidth: 1,
                        borderColor: colors.green + "40",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9,
                          fontWeight: "700",
                          color: colors.green,
                        }}
                      >
                        💉 Vacciné
                      </Text>
                    </View>
                  )}
                  {animal.sterilized && (
                    <View
                      style={{
                        backgroundColor: colors.blue + "15",
                        borderRadius: 5,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderWidth: 1,
                        borderColor: colors.blue + "40",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 9,
                          fontWeight: "700",
                          color: colors.blue,
                        }}
                      >
                        ✂️ Stérilisé
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Location */}
              {animal.location && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 6,
                  }}
                >
                  <MapPin size={11} color={colors.primary} />
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.textSecondary,
                      fontWeight: "500",
                    }}
                    numberOfLines={1}
                  >
                    {animal.location}
                    {animal.city && `, ${animal.city}`}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Description Section */}
          {animal.description && (
            <View style={{ marginBottom: 12, paddingHorizontal: 4 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontSize: 12,
                  color: colors.textSecondary,
                  lineHeight: 18,
                }}
              >
                {animal.description}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {/* Primary Button - Details */}
            <TouchableOpacity
              onPress={() => {
                setShowDetail(animal.id);
                setCurrentAnimal(animal);
              }}
              style={{
                flex: 1,
                backgroundColor: colors.primary,
                borderRadius: 10,
                paddingVertical: 11,
                alignItems: "center",
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 3,
                elevation: 2,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: "white",
                }}
              >
                Voir détails
              </Text>
            </TouchableOpacity>

            {/* Secondary Action - Contact Creator */}
            {!isMyAnimal && isAdoptable && (
              <TouchableOpacity
                onPress={() => handleAnimalAction(animal)}
                style={{
                  flex: 1,
                  backgroundColor: colors.primary + "15",
                  borderRadius: 10,
                  paddingVertical: 11,
                  alignItems: "center",
                  borderWidth: 1.5,
                  borderColor: colors.primary,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: colors.primary,
                  }}
                >
                  Contacter
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Render function for adoption card (admin view)
  const renderAdoptionCard = (adoption: any) => {
    const statusColor = {
      "En attente": colors.yellow,
      "Approuvée": colors.green,
      "Rejetée": colors.red,
      "Finalisée": colors.primary
    };

    const statusBg = {
      "En attente": colors.yellow + "15",
      "Approuvée": colors.green + "15",
      "Rejetée": colors.red + "15",
      "Finalisée": colors.primary + "15"
    };

    return (
      <TouchableOpacity
        key={adoption.id}
        style={{
          backgroundColor: colors.surface,
          borderRadius: 16,
          overflow: "hidden",
          marginBottom: 12,
          elevation: 3,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 4,
          padding: 16,
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 4 }}>
              Demande #{adoption.id.slice(-6).toUpperCase()}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 2 }}>
              Animal: {adoption.animal_id.slice(-6).toUpperCase()}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Demandeur: {adoption.requester_id.slice(-6).toUpperCase()}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: statusBg[adoption.status as keyof typeof statusBg] || colors.surface,
              borderRadius: 8,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderWidth: 1,
              borderColor: statusColor[adoption.status as keyof typeof statusColor] || colors.border,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "600",
                color: statusColor[adoption.status as keyof typeof statusColor] || colors.text,
              }}
            >
              {adoption.status}
            </Text>
          </View>
        </View>

        {adoption.compatibility_score !== null && (
          <View style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "500" }}>
                Score de compatibilité
              </Text>
              <View style={{ flex: 1, height: 6, backgroundColor: colors.border, borderRadius: 3 }}>
                <View
                  style={{
                    height: "100%",
                    width: `${adoption.compatibility_score}%`,
                    backgroundColor: colors.primary,
                    borderRadius: 3,
                  }}
                />
              </View>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>
                {adoption.compatibility_score}%
              </Text>
            </View>
          </View>
        )}

        {adoption.notes && (
          <View style={{ marginBottom: 8 }}>
            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
              <Text style={{ fontWeight: "600" }}>Notes:</Text> {adoption.notes}
            </Text>
          </View>
        )}

        <Text style={{ fontSize: 10, color: colors.textSecondary }}>
          📅 {new Date(adoption.created_at).toLocaleDateString('fr-FR')}
        </Text>
      </TouchableOpacity>
    );
  };

  // Render card for animals created by current user
  const renderMyCreatedAnimalCard = (animal: Animal) => (
    <View
      key={animal.id}
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        overflow: "hidden",
        marginBottom: 12,
        elevation: 3,
        borderWidth: 2,
        borderColor: colors.primary,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
      }}
    >
      <View style={{ padding: 14 }}>
        {/* Header Section: Photo + Quick Info */}
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
          {/* Photo - Circular 120x120px with Primary Border */}
          <View
            style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: colors.border,
              justifyContent: "center",
              alignItems: "center",
              overflow: "hidden",
              borderWidth: 3,
              borderColor: colors.primary,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 3,
              flexShrink: 0,
            }}
          >
            {animal.image_url ? (
              <Image
                source={{ uri: animal.image_url }}
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 60,
                }}
              />
            ) : (
              <Text style={{ fontSize: 48 }}>🐾</Text>
            )}
          </View>

          {/* Primary Info Section */}
          <View
            style={{
              flex: 1,
              justifyContent: "space-between",
            }}
          >
            {/* Name + Owner Badge */}
            <View style={{ marginBottom: 6 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: colors.text,
                    flex: 1,
                  }}
                  numberOfLines={1}
                >
                  {animal.name}
                </Text>
                {/* "Votre animal" Badge - Enhanced */}
                <View
                  style={{
                    backgroundColor: colors.primary,
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    flexShrink: 0,
                    shadowColor: colors.primary,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.15,
                    shadowRadius: 3,
                    elevation: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "800",
                      color: "white",
                    }}
                  >
                    👤 Votre animal
                  </Text>
                </View>
              </View>

              {/* Species, Age, Size */}
              <Text
                style={{
                  fontSize: 13,
                  color: colors.textSecondary,
                  fontWeight: "600",
                }}
                numberOfLines={1}
              >
                {animal.species} • {animal.age} • {animal.size}
              </Text>
            </View>

            {/* Status + Health Indicators */}
            <View style={{ gap: 5 }}>
              {/* Status Badge */}
              {animal.status === "Adopté" && (
                <View
                  style={{
                    backgroundColor: colors.green + "20",
                    borderRadius: 6,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderLeftWidth: 3,
                    borderLeftColor: colors.green,
                    alignSelf: "flex-start",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: colors.green,
                    }}
                  >
                    ✓ Adopté
                  </Text>
                </View>
              )}

              {/* Health Indicators - Inline */}
              <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
                {animal.vaccinated && (
                  <View
                    style={{
                      backgroundColor: colors.green + "15",
                      borderRadius: 5,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderWidth: 1,
                      borderColor: colors.green + "40",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: "700",
                        color: colors.green,
                      }}
                    >
                      💉 Vacciné
                    </Text>
                  </View>
                )}
                {animal.sterilized && (
                  <View
                    style={{
                      backgroundColor: colors.blue + "15",
                      borderRadius: 5,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderWidth: 1,
                      borderColor: colors.blue + "40",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: "700",
                        color: colors.blue,
                      }}
                    >
                      ✂️ Stérilisé
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Location */}
            {animal.location && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  marginTop: 6,
                }}
              >
                <MapPin size={11} color={colors.primary} />
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.textSecondary,
                    fontWeight: "500",
                  }}
                  numberOfLines={1}
                >
                  {animal.location}
                  {animal.city && `, ${animal.city}`}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Description Section */}
        {animal.description && (
          <View style={{ marginBottom: 12, paddingHorizontal: 4 }}>
            <Text
              numberOfLines={2}
              style={{
                fontSize: 12,
                color: colors.textSecondary,
                lineHeight: 18,
              }}
            >
              {animal.description}
            </Text>
          </View>
        )}

        {/* Action Buttons - Enhanced */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity
            onPress={() => startEditingAnimal(animal)}
            style={{
              flex: 1,
              backgroundColor: colors.primary,
              borderRadius: 10,
              paddingVertical: 11,
              alignItems: "center",
              shadowColor: colors.primary,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.15,
              shadowRadius: 3,
              elevation: 2,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: "white",
              }}
            >
              Modifier
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => deleteAnimal(animal)}
            style={{
              flex: 1,
              backgroundColor: colors.red + "15",
              borderRadius: 10,
              paddingVertical: 11,
              alignItems: "center",
              borderWidth: 1.5,
              borderColor: colors.red,
              flexDirection: "row",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Trash2 size={14} color={colors.red} />
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: colors.red,
              }}
            >
              Supprimer
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // Loading state
  if (isLoading && allAnimals.length === 0) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Determine which tabs to show based on user role
  const showTabs = {
    browse: true,
    myAnimals: user?.role === "benevole" || user?.role === "association" || user?.role === "admin",
  };

  const getTabs = (): Array<{ id: string; label: string; count?: number }> => {
    const tabs: Array<{ id: string; label: string; count?: number }> = [
      { id: "browse", label: "Tous les animaux" }
    ];
    
    if (showTabs.myAnimals) {
      tabs.push({
        id: "myAnimals",
        label: "Mes animaux",
        count: myCreatedAnimals.length,
      });
    }
    
    return tabs;
  };

  const tabs = getTabs();
  const currentTab = showMyCreatedAnimals ? "myAnimals" : "browse";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: safeTopSpacing }}
      >
        {/* ===== HEADER SECTION ===== */}
        <View style={{ paddingHorizontal: 16, paddingVertical: 16, paddingTop: 8 }}>
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 16,
              paddingVertical: 4,
            }}
          >
            <ArrowLeft size={20} color={colors.primary} />
            <Text style={{ fontSize: 14, color: colors.primary, marginLeft: 8, fontWeight: "600" }}>
              Retour
            </Text>
          </TouchableOpacity>

          {/* Page Title */}
          <View style={{ marginBottom: 12 }}>
            <Text
              style={{
                fontSize: 28,
                fontWeight: "800",
                color: colors.text,
                marginBottom: 6,
              }}
            >
              🐾 Adoptions
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18 }}>
              {currentTab === "myAnimals"
                ? "Gérez vos animaux à adopter"
                : "Trouvez votre compagnon idéal"}
            </Text>
          </View>

          {/* Tab Navigation */}
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              backgroundColor: colors.surface,
              borderRadius: 12,
              padding: 6,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            {tabs.map((tab) => (
              <TouchableOpacity
                key={tab.id}
                onPress={() => {
                  setShowMyCreatedAnimals(tab.id === "myAnimals");
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: 8,
                  backgroundColor:
                    currentTab === tab.id ? colors.primary : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color:
                      currentTab === tab.id
                        ? "white"
                        : colors.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
                {tab.count !== undefined && tab.count > 0 && (
                  <View
                    style={{
                      backgroundColor:
                        currentTab === tab.id ? "rgba(255, 255, 255, 0.3)" : colors.primary + "30",
                      borderRadius: 10,
                      minWidth: 20,
                      height: 20,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "700",
                        color:
                          currentTab === tab.id ? "white" : colors.primary,
                      }}
                    >
                      {tab.count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ===== SEARCH & FILTERS SECTION ===== */}
        {!showMyCreatedAnimals && (
          <View style={{ paddingHorizontal: 16, marginBottom: 20 }}>
            {/* Search Bar */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colors.surface,
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 12,
                borderWidth: 1,
                borderColor: colors.border,
                marginBottom: 12,
              }}
            >
              <Search size={18} color={colors.primary} />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Rechercher par nom, race, lieu..."
                style={{
                  flex: 1,
                  marginLeft: 10,
                  fontSize: 13,
                  color: colors.text,
                }}
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            {/* Species Filter for Volunteers and Associations */}
            {(user?.role === "benevole" || user?.role === "association") && (
              <View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: colors.textSecondary,
                    marginBottom: 8,
                  }}
                >
                  Filtrer par type
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  <TouchableOpacity
                    onPress={() => setActiveSpecies(null)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor:
                        activeSpecies === null ? colors.primary : colors.surface,
                      borderWidth: 1,
                      borderColor:
                        activeSpecies === null ? colors.primary : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color:
                          activeSpecies === null ? "white" : colors.text,
                      }}
                    >
                      Tous
                    </Text>
                  </TouchableOpacity>
                  {species.map((sp) => (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setActiveSpecies(sp)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor:
                          activeSpecies === sp ? colors.primary : colors.surface,
                        borderWidth: 1,
                        borderColor:
                          activeSpecies === sp ? colors.primary : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: activeSpecies === sp ? "white" : colors.text,
                        }}
                      >
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Species Filter for Admin - Same as Volunteers and Associations */}
            {user?.role === "admin" && (
              <View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: colors.textSecondary,
                    marginBottom: 8,
                  }}
                >
                  Filtrer par type
                </Text>
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  <TouchableOpacity
                    onPress={() => setActiveSpecies(null)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor:
                        activeSpecies === null ? colors.primary : colors.surface,
                      borderWidth: 1,
                      borderColor:
                        activeSpecies === null ? colors.primary : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color:
                          activeSpecies === null ? "white" : colors.text,
                      }}
                    >
                      Tous
                    </Text>
                  </TouchableOpacity>
                  {species.map((sp) => (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setActiveSpecies(sp)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor:
                          activeSpecies === sp ? colors.primary : colors.surface,
                        borderWidth: 1,
                        borderColor:
                          activeSpecies === sp ? colors.primary : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: activeSpecies === sp ? "white" : colors.text,
                        }}
                      >
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* ===== ANIMALS LIST SECTION ===== */}
        <View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          {showMyCreatedAnimals ? (
            // User viewing their created animals
            <>
              {myCreatedAnimals.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <TouchableOpacity
                    onPress={() => setShowAddAnimalModal(true)}
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 12,
                      paddingVertical: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      shadowColor: colors.primary,
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.25,
                      shadowRadius: 8,
                      elevation: 5,
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: "white" }}>
                      + Ajouter un animal
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {myCreatedAnimals.length > 0 ? (
                <View>
                  {myCreatedAnimals.map((animal) => renderMyCreatedAnimalCard(animal))}
                </View>
              ) : (
                <View style={{ paddingVertical: 48, alignItems: "center" }}>
                  <View
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: 40,
                      backgroundColor: colors.primary + "15",
                      justifyContent: "center",
                      alignItems: "center",
                      marginBottom: 16,
                    }}
                  >
                    <FileText size={40} color={colors.primary} />
                  </View>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: colors.text,
                      marginBottom: 6,
                      textAlign: "center",
                    }}
                  >
                    Aucun animal ajouté
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: colors.textSecondary,
                      marginBottom: 20,
                      textAlign: "center",
                    }}
                  >
                    Commencez par ajouter votre premier animal
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowAddAnimalModal(true)}
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 10,
                      paddingVertical: 10,
                      paddingHorizontal: 24,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "600", color: "white" }}>
                      + Ajouter un animal
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          ) : (
            // Available Animals
            displayedAnimals.length > 0 ? (
              displayedAnimals.map((animal) => renderAnimalCard(animal))
            ) : (
              <View style={{ paddingVertical: 48, alignItems: "center" }}>
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 40,
                    backgroundColor: colors.primary + "15",
                    justifyContent: "center",
                    alignItems: "center",
                    marginBottom: 16,
                  }}
                >
                  <Search size={40} color={colors.primary} />
                </View>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "600",
                    color: colors.text,
                    textAlign: "center",
                  }}
                >
                  Aucun animal trouvé
                </Text>
              </View>
            )
          )}
        </View>
      </ScrollView>

      {/* Add Animal Modal */}
      <Modal visible={showAddAnimalModal} animationType="slide" statusBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16, paddingTop: safeTopSpacing }}>
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>
                {isEditingAnimal ? "Modifier l'animal" : "Ajouter un animal"}
              </Text>
              <TouchableOpacity onPress={closeAnimalModal}>
                <X size={26} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Form */}
            <View style={{ paddingHorizontal: 16, paddingVertical: 16, gap: 14 }}>
              {/* Success/Error Message */}
              {error && (
                <View
                  style={{
                    backgroundColor: error.includes("succès") ? colors.green + "15" : colors.red + "15",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: error.includes("succès") ? colors.green + "40" : colors.red + "40",
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      color: error.includes("succès") ? colors.green : colors.red,
                      fontWeight: "500",
                    }}
                  >
                    {error}
                  </Text>
                </View>
              )}

              {/* Photo Upload */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Photos de l'animal ({animalPhotoPreviews.length}/5)
                </Text>
                
                {animalPhotoPreviews.length > 0 ? (
                  <View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                      {animalPhotoPreviews.map((photoUri, index) => (
                        <View
                          key={`${photoUri}-${index}`}
                          style={{
                            width: 86,
                            height: 86,
                            borderRadius: 10,
                            overflow: "hidden",
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            position: "relative",
                          }}
                        >
                          <Image
                            source={{ uri: photoUri }}
                            style={{ width: 86, height: 86 }}
                            resizeMode="cover"
                          />
                          <TouchableOpacity
                            onPress={() => removeAnimalPhoto(index)}
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: "rgba(0,0,0,0.65)",
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Text style={{ color: "white", fontSize: 12, fontWeight: "700" }}>X</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                    
                    {/* Buttons */}
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        onPress={selectAnimalPhoto}
                        disabled={animalPhotoPreviews.length >= 5}
                        style={{
                          flex: 1,
                          backgroundColor: animalPhotoPreviews.length >= 5 ? colors.border : colors.primary,
                          borderRadius: 10,
                          paddingVertical: 11,
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "600", color: "white" }}>
                          {animalPhotoPreviews.length >= 5 ? "Maximum atteint" : "Ajouter une photo"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedAnimalPhotos([]);
                          setAnimalPhotoPreviews([]);
                          setFormData((prev) => ({ ...prev, image_url: "", photos_urls: [] }));
                        }}
                        style={{
                          flex: 1,
                          backgroundColor: colors.red,
                          borderRadius: 10,
                          paddingVertical: 11,
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "600", color: "white" }}>
                          Tout supprimer
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={selectAnimalPhoto}
                    style={{
                      backgroundColor: colors.primaryLight,
                      borderRadius: 10,
                      paddingVertical: 20,
                      alignItems: "center",
                      borderWidth: 2,
                      borderStyle: "dashed",
                      borderColor: colors.primary,
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary, marginBottom: 4 }}>
                      📷 Sélectionner des photos
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                      JPEG ou PNG • Jusqu'a 5 photos
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Name */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Nom de l'animal *
                </Text>
                <TextInput
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                  placeholder="Ex: Medor, Fluffy"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Species */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Type d'animal *
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {species.map((sp) => (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setFormData({ ...formData, species: sp as any })}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 10,
                        backgroundColor:
                          formData.species === sp ? colors.primary : colors.surface,
                        borderWidth: 1,
                        borderColor:
                          formData.species === sp ? colors.primary : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: formData.species === sp ? "white" : colors.text,
                        }}
                      >
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Age */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Âge *
                </Text>
                <TextInput
                  value={formData.age}
                  onChangeText={(text) => setFormData({ ...formData, age: text })}
                  placeholder="Ex: 3 ans, 6 mois"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Sex */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Sexe *
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {["Male", "Female"].map((s) => (
                    <TouchableOpacity
                      key={s}
                      onPress={() => setFormData({ ...formData, sex: s as any })}
                      style={{
                        flex: 1,
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        borderRadius: 10,
                        backgroundColor:
                          formData.sex === s ? colors.primary : colors.surface,
                        borderWidth: 1,
                        borderColor:
                          formData.sex === s ? colors.primary : colors.border,
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: formData.sex === s ? "white" : colors.text,
                        }}
                      >
                        {s === "Male" ? "Mâle" : "Femelle"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Size */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Taille *
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {sizes.map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      onPress={() => setFormData({ ...formData, size: sz as any })}
                      style={{
                        flex: 1,
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        borderRadius: 10,
                        backgroundColor:
                          formData.size === sz ? colors.primary : colors.surface,
                        borderWidth: 1,
                        borderColor:
                          formData.size === sz ? colors.primary : colors.border,
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: formData.size === sz ? "white" : colors.text,
                        }}
                      >
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Region */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Région *
                </Text>
                <TouchableOpacity
                  onPress={() => setShowRegionPicker(true)}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    borderWidth: 1,
                    borderColor: colors.border,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      color: formData.location ? colors.text : colors.textSecondary,
                    }}
                  >
                    {formData.location || "Sélectionner une région"}
                  </Text>
                  <ChevronDown size={16} color={colors.text} />
                </TouchableOpacity>
              </View>

              {/* Region Picker Modal */}
              <Modal visible={showRegionPicker} animationType="slide" transparent statusBarTranslucent>
                <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>
                      Sélectionner une région
                    </Text>
                    <TouchableOpacity onPress={() => setShowRegionPicker(false)}>
                      <X size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                  <FlatList
                    data={TUNISIAN_REGIONS}
                    keyExtractor={(item) => item}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        onPress={() => {
                          setFormData({ ...formData, location: item });
                          setShowRegionPicker(false);
                        }}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 14,
                          borderBottomWidth: 1,
                          borderBottomColor: colors.border,
                          backgroundColor: formData.location === item ? colors.surface : colors.background,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            color: formData.location === item ? colors.primary : colors.text,
                            fontWeight: formData.location === item ? "600" : "400",
                          }}
                        >
                          {item}
                        </Text>
                      </TouchableOpacity>
                    )}
                  />
                </SafeAreaView>
              </Modal>

              {/* City */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Ville (optionnel)
                </Text>
                <TextInput
                  value={formData.city}
                  onChangeText={(text) => setFormData({ ...formData, city: text })}
                  placeholder="Ex: Marsa"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Breed */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Race (optionnel)
                </Text>
                <TextInput
                  value={formData.breed}
                  onChangeText={(text) => setFormData({ ...formData, breed: text })}
                  placeholder="Ex: Labrador, Siamois"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Behavior */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Comportement (optionnel)
                </Text>
                <TextInput
                  value={formData.behavior}
                  onChangeText={(text) => setFormData({ ...formData, behavior: text })}
                  placeholder="Ex: Joueur, Calme, Sociable"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Health Status */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  État de santé (optionnel)
                </Text>
                <TextInput
                  value={formData.health_status}
                  onChangeText={(text) => setFormData({ ...formData, health_status: text })}
                  placeholder="Ex: En bonne santé, Allergies"
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Description */}
              <View>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                  Description (optionnel)
                </Text>
                <TextInput
                  value={formData.description}
                  onChangeText={(text) => setFormData({ ...formData, description: text })}
                  placeholder="Décrivez les caractéristiques de l'animal..."
                  multiline={true}
                  numberOfLines={4}
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    fontSize: 13,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.border,
                    textAlignVertical: "top",
                  }}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              {/* Vaccinated Checkbox */}
              <TouchableOpacity
                onPress={() => setFormData({ ...formData, vaccinated: !formData.vaccinated })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  borderRadius: 10,
                  backgroundColor:
                    formData.vaccinated ? colors.green + "15" : colors.surface,
                  borderWidth: 1,
                  borderColor:
                    formData.vaccinated ? colors.green + "40" : colors.border,
                }}
              >
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 5,
                    backgroundColor:
                      formData.vaccinated ? colors.green : colors.border,
                    marginRight: 10,
                  }}
                />
                <Text style={{ fontSize: 13, color: colors.text, fontWeight: "500" }}>
                  Vacciné
                </Text>
              </TouchableOpacity>

              {/* Sterilized Checkbox */}
              <TouchableOpacity
                onPress={() => setFormData({ ...formData, sterilized: !formData.sterilized })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  borderRadius: 10,
                  backgroundColor:
                    formData.sterilized ? colors.green + "15" : colors.surface,
                  borderWidth: 1,
                  borderColor:
                    formData.sterilized ? colors.green + "40" : colors.border,
                }}
              >
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 5,
                    backgroundColor:
                      formData.sterilized ? colors.green : colors.border,
                    marginRight: 10,
                  }}
                />
                <Text style={{ fontSize: 13, color: colors.text, fontWeight: "500" }}>
                  Stérilisé
                </Text>
              </TouchableOpacity>

              {/* Action Buttons */}
              <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                {/* Cancel Button */}
                <TouchableOpacity
                  onPress={closeAnimalModal}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color: colors.text,
                    }}
                  >
                    Annuler
                  </Text>
                </TouchableOpacity>

                {/* Submit Button */}
                <TouchableOpacity
                  onPress={createAnimal}
                  disabled={isSubmittingAnimal}
                  style={{
                    flex: 1,
                    backgroundColor: isSubmittingAnimal ? colors.border : colors.primary,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color: "white",
                    }}
                  >
                    {isSubmittingAnimal
                      ? isEditingAnimal
                        ? "Mise à jour..."
                        : "Ajout en cours..."
                      : isEditingAnimal
                      ? "Mettre à jour"
                      : "Ajouter"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={!!showDetail && !!currentAnimal} animationType="slide" statusBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16, paddingTop: safeTopSpacing }}>
            {/* Header */}
            <View
              style={{
                paddingHorizontal: 16,
                paddingVertical: 14,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: "700",
                  color: colors.text,
                }}
              >
                Profil de l'animal
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowDetail(null);
                  setCurrentAnimal(null);
                }}
              >
                <X size={26} color={colors.text} />
              </TouchableOpacity>
            </View>

            {currentAnimal && (
              <View style={{ paddingHorizontal: 16, paddingVertical: 20 }}>
                {/* Animal Photos */}
                {(() => {
                  const currentAnimalPhotos = getAnimalPhotos(currentAnimal);
                  const currentPhoto = currentAnimalPhotos[currentPhotoIndex] || currentAnimalPhotos[0];
                  const hasMultiplePhotos = currentAnimalPhotos.length > 1;

                  return (
                    <View style={{ marginBottom: 20 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 12,
                          marginBottom: 10,
                        }}
                      >
                        <TouchableOpacity
                          onPress={() => setCurrentPhotoIndex((prev) => Math.max(0, prev - 1))}
                          disabled={!hasMultiplePhotos || currentPhotoIndex === 0}
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor:
                              !hasMultiplePhotos || currentPhotoIndex === 0
                                ? colors.border
                                : colors.primary + "18",
                            borderWidth: 1,
                            borderColor:
                              !hasMultiplePhotos || currentPhotoIndex === 0
                                ? colors.border
                                : colors.primary,
                          }}
                        >
                          <ArrowLeft
                            size={18}
                            color={!hasMultiplePhotos || currentPhotoIndex === 0 ? colors.textSecondary : colors.primary}
                          />
                        </TouchableOpacity>

                        <View
                          style={{
                            width: 200,
                            height: 200,
                            borderRadius: 100,
                            overflow: "hidden",
                            backgroundColor: colors.border,
                            borderWidth: 2,
                            borderColor: colors.primary,
                            shadowColor: "#000",
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: 0.08,
                            shadowRadius: 4,
                            elevation: 3,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          {currentPhoto ? (
                            <Image
                              source={{ uri: currentPhoto }}
                              style={{
                                width: 200,
                                height: 200,
                                borderRadius: 100,
                              }}
                            />
                          ) : (
                            <Text style={{ fontSize: 80 }}>🐾</Text>
                          )}
                        </View>

                        <TouchableOpacity
                          onPress={() =>
                            setCurrentPhotoIndex((prev) =>
                              Math.min(currentAnimalPhotos.length - 1, prev + 1)
                            )
                          }
                          disabled={!hasMultiplePhotos || currentPhotoIndex >= currentAnimalPhotos.length - 1}
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor:
                              !hasMultiplePhotos || currentPhotoIndex >= currentAnimalPhotos.length - 1
                                ? colors.border
                                : colors.primary + "18",
                            borderWidth: 1,
                            borderColor:
                              !hasMultiplePhotos || currentPhotoIndex >= currentAnimalPhotos.length - 1
                                ? colors.border
                                : colors.primary,
                          }}
                        >
                          <ArrowLeft
                            size={18}
                            color={!hasMultiplePhotos || currentPhotoIndex >= currentAnimalPhotos.length - 1 ? colors.textSecondary : colors.primary}
                            style={{ transform: [{ rotate: "180deg" }] }}
                          />
                        </TouchableOpacity>
                      </View>

                      {hasMultiplePhotos && (
                        <View style={{ alignItems: "center", marginBottom: 8 }}>
                          <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "600" }}>
                            Photo {currentPhotoIndex + 1} / {currentAnimalPhotos.length}
                          </Text>
                          <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
                            {currentAnimalPhotos.map((_, index) => (
                              <TouchableOpacity
                                key={`${currentAnimal.id}-photo-${index}`}
                                onPress={() => setCurrentPhotoIndex(index)}
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 4,
                                  backgroundColor: index === currentPhotoIndex ? colors.primary : colors.border,
                                }}
                              />
                            ))}
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })()}

                {/* Name Section with Badge */}
                <View style={{ marginBottom: 18 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
                    <Text
                      style={{
                        fontSize: 28,
                        fontWeight: "800",
                        color: colors.text,
                      }}
                    >
                      {currentAnimal.name}
                    </Text>
                    {currentAnimal.creator_id === user?.id && (
                      <View
                        style={{
                          backgroundColor: colors.primary,
                          borderRadius: 6,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "700",
                            color: "white",
                          }}
                        >
                          Votre animal
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.textSecondary,
                      fontWeight: "500",
                    }}
                  >
                    {currentAnimal.species} • {currentAnimal.age}
                  </Text>
                </View>

                {/* Key Info Stats */}
                <View
                  style={{
                    backgroundColor: colors.primary + "10",
                    borderRadius: 14,
                    padding: 16,
                    marginBottom: 20,
                    borderWidth: 1,
                    borderColor: colors.primary + "30",
                    flexDirection: "row",
                    justifyContent: "space-around",
                  }}
                >
                  <View style={{ alignItems: "center", flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.textSecondary,
                        marginBottom: 6,
                        fontWeight: "500",
                      }}
                    >
                      Sexe
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                      }}
                    >
                      {currentAnimal.sex === "Male" ? "🐾 Mâle" : "🐾 Femelle"}
                    </Text>
                  </View>
                  <View style={{ alignItems: "center", flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.textSecondary,
                        marginBottom: 6,
                        fontWeight: "500",
                      }}
                    >
                      Taille
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                      }}
                    >
                      {currentAnimal.size}
                    </Text>
                  </View>
                  <View style={{ alignItems: "center", flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.textSecondary,
                        marginBottom: 6,
                        fontWeight: "500",
                      }}
                    >
                      Statut
                    </Text>
                    <View
                      style={{
                        marginTop: 4,
                        backgroundColor: getAnimalStatusColors(currentAnimal.status).backgroundColor,
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderWidth: 1,
                        borderColor: getAnimalStatusColors(currentAnimal.status).borderColor,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "700",
                          color: getAnimalStatusColors(currentAnimal.status).textColor,
                          textAlign: "center",
                        }}
                      >
                        {getAnimalStatusLabel(currentAnimal.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                {currentAnimal.creator_id === user?.id && (
                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert(
                        "Modifier le statut",
                        "Choisissez le nouveau statut de l'animal",
                        [
                          {
                            text: "Encore non adopté",
                            onPress: () => updateAnimalStatus(currentAnimal, "Disponible"),
                          },
                          {
                            text: "Adopté",
                            onPress: () => updateAnimalStatus(currentAnimal, "Adopté"),
                          },
                          {
                            text: "En traitement",
                            onPress: () => updateAnimalStatus(currentAnimal, "En traitement"),
                          },
                          { text: "Annuler", style: "cancel" },
                        ]
                      );
                    }}
                    disabled={isSubmittingAnimal}
                    style={{
                      marginBottom: 20,
                      backgroundColor: colors.primary + "10",
                      borderRadius: 12,
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      borderWidth: 1,
                      borderColor: colors.primary + "30",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>
                      Modifier le statut
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Description */}
                {currentAnimal.description && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                        marginBottom: 10,
                      }}
                    >
                      À propos
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        color: colors.textSecondary,
                        lineHeight: 20,
                      }}
                    >
                      {currentAnimal.description}
                    </Text>
                  </View>
                )}

                {/* Health Status Section */}
                <View style={{ marginBottom: 20 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "700",
                      color: colors.text,
                      marginBottom: 10,
                    }}
                  >
                    État de santé
                  </Text>
                  <View style={{ gap: 10 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        backgroundColor: currentAnimal.vaccinated
                          ? colors.green + "15"
                          : colors.red + "15",
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: currentAnimal.vaccinated
                          ? colors.green + "40"
                          : colors.red + "40",
                      }}
                    >
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: currentAnimal.vaccinated
                            ? colors.green
                            : colors.red,
                          marginRight: 10,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          color: currentAnimal.vaccinated
                            ? colors.green
                            : colors.red,
                          fontWeight: "600",
                        }}
                      >
                        {currentAnimal.vaccinated ? "✓ Vacciné" : "✕ Non vacciné"}
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 12,
                        paddingVertical: 11,
                        backgroundColor: currentAnimal.sterilized
                          ? colors.green + "15"
                          : colors.red + "15",
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: currentAnimal.sterilized
                          ? colors.green + "40"
                          : colors.red + "40",
                      }}
                    >
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: currentAnimal.sterilized
                            ? colors.green
                            : colors.red,
                          marginRight: 10,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          color: currentAnimal.sterilized
                            ? colors.green
                            : colors.red,
                          fontWeight: "600",
                        }}
                      >
                        {currentAnimal.sterilized ? "✓ Stérilisé" : "✕ Non stérilisé"}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Other Info Sections */}
                {currentAnimal.behavior && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                        marginBottom: 8,
                      }}
                    >
                      Tempérament
                    </Text>
                    <View
                      style={{
                        backgroundColor: colors.surface,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.text,
                          fontWeight: "500",
                        }}
                      >
                        {currentAnimal.behavior}
                      </Text>
                    </View>
                  </View>
                )}

                {currentAnimal.health_status && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                        marginBottom: 8,
                      }}
                    >
                      Santé
                    </Text>
                    <View
                      style={{
                        backgroundColor: colors.surface,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.text,
                          fontWeight: "500",
                        }}
                      >
                        {currentAnimal.health_status}
                      </Text>
                    </View>
                  </View>
                )}

                {currentAnimal.breed && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                        marginBottom: 8,
                      }}
                    >
                      Race
                    </Text>
                    <View
                      style={{
                        backgroundColor: colors.surface,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.text,
                          fontWeight: "500",
                        }}
                      >
                        {currentAnimal.breed}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Location */}
                {currentAnimal.location && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "700",
                        color: colors.text,
                        marginBottom: 8,
                      }}
                    >
                      Localisation
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        backgroundColor: colors.surface,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <MapPin size={18} color={colors.primary} />
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.text,
                          fontWeight: "500",
                        }}
                      >
                        {currentAnimal.location}
                        {currentAnimal.city && `, ${currentAnimal.city}`}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Action Button - CTA */}
                {currentAnimal.status === "Disponible" && currentAnimal.creator_id !== user?.id && (
                  <View style={{ marginBottom: 24 }}>
                    <TouchableOpacity
                      onPress={() => {
                        console.log("Bouton 'Contacter le responsable' cliqué. Creator ID:", currentAnimal.creator_id);
                        
                        // Show toast to confirm button press
                        const toastId = String(Date.now());
                        addToast({
                          id: toastId,
                          type: "success",
                          message: "Chargement des informations...",
                        });
                        setTimeout(() => removeToast(toastId), 2000);
                        
                        if (currentAnimal.creator_id) {
                          loadCreatorInfo(currentAnimal.creator_id);
                        } else {
                          console.log("Creator ID est vide ou undefined");
                          const errorToastId = String(Date.now() + 1);
                          addToast({
                            id: errorToastId,
                            type: "success",
                            message: "Aucune information de responsable disponible",
                          });
                          setTimeout(() => removeToast(errorToastId), 3000);
                        }
                      }}
                      style={{
                        backgroundColor: colors.primary,
                        borderRadius: 12,
                        paddingVertical: 14,
                        alignItems: "center",
                        shadowColor: colors.primary,
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.25,
                        shadowRadius: 8,
                        elevation: 5,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: "700",
                          color: "white",
                        }}
                      >
                        📧 Contacter le responsable
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={showDeleteConfirmation} transparent={true} animationType="fade">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 24,
              paddingBottom: Math.max(24, insets.bottom),
              shadowColor: "#000",
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.15,
              shadowRadius: 8,
              elevation: 10,
            }}
          >
            {/* Icon */}
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: colors.red + "15",
                justifyContent: "center",
                alignItems: "center",
                alignSelf: "center",
                marginBottom: 16,
              }}
            >
              <Trash2 size={32} color={colors.red} />
            </View>

            {/* Title */}
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: colors.text,
                textAlign: "center",
                marginBottom: 10,
              }}
            >
              Supprimer l'animal ?
            </Text>

            {/* Description with animal name */}
            {animalToDelete && (
              <Text
                style={{
                  fontSize: 14,
                  color: colors.textSecondary,
                  textAlign: "center",
                  marginBottom: 24,
                  lineHeight: 20,
                }}
              >
                Êtes-vous sûr ? Cette action est irréversible.{"\n"}
                <Text style={{ fontWeight: "700", color: colors.text }}>
                  "{animalToDelete.name}"
                </Text>
                {" "}sera retiré de votre liste.
              </Text>
            )}

            {/* Warning Box */}
            <View
              style={{
                backgroundColor: colors.red + "10",
                borderRadius: 10,
                borderLeftWidth: 4,
                borderLeftColor: colors.red,
                padding: 12,
                marginBottom: 24,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  color: colors.red,
                  fontWeight: "500",
                }}
              >
                ⚠️ Cette action ne peut pas être annulée
              </Text>
            </View>

            {/* Buttons */}
            <View style={{ flexDirection: "row", gap: 10 }}>
              {/* Cancel Button */}
              <TouchableOpacity
                onPress={cancelDeleteAnimal}
                disabled={isDeletingAnimal}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  borderWidth: 1.5,
                  borderColor: colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: colors.text,
                  }}
                >
                  Annuler
                </Text>
              </TouchableOpacity>

              {/* Delete Button */}
              <TouchableOpacity
                onPress={confirmDeleteAnimal}
                disabled={isDeletingAnimal}
                style={{
                  flex: 1,
                  backgroundColor: isDeletingAnimal ? colors.red + "60" : colors.red,
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 6,
                  shadowColor: colors.red,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDeletingAnimal ? 0 : 0.15,
                  shadowRadius: 3,
                  elevation: isDeletingAnimal ? 0 : 2,
                }}
              >
                {isDeletingAnimal ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Trash2 size={14} color="white" />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: "white",
                      }}
                    >
                      Supprimer
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Contact Creator Modal */}
      <Modal
        visible={showContactCreator}
        transparent={true}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          setShowContactCreator(false);
          setCurrentCreator(null);
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 16, paddingTop: safeTopSpacing }}>
            <View style={{ padding: 16, paddingTop: 20 }}>
              {/* Header */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 24,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    setShowContactCreator(false);
                    setCurrentCreator(null);
                  }}
                  style={{ padding: 8 }}
                >
                  <ArrowLeft size={24} color={colors.primary} />
                </TouchableOpacity>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "700",
                    color: colors.text,
                    marginLeft: 16,
                  }}
                >
                  Responsable de l'animal
                </Text>
              </View>

              {isLoadingCreator ? (
                <View style={{ justifyContent: "center", alignItems: "center", paddingVertical: 40 }}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              ) : currentCreator ? (
                <View>
                  {/* Creator Profile Card */}
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: 16,
                      padding: 20,
                      marginBottom: 24,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.1,
                      shadowRadius: 8,
                      elevation: 3,
                    }}
                  >
                    {/* Name */}
                    <View style={{ marginBottom: 24 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "500",
                          color: colors.textSecondary,
                          marginBottom: 8,
                        }}
                      >
                        Nom
                      </Text>
                      <Text
                        style={{
                          fontSize: 18,
                          fontWeight: "700",
                          color: colors.text,
                        }}
                      >
                        {currentCreator.name}
                      </Text>
                    </View>

                    {/* Email */}
                    {currentCreator.email && (
                      <View style={{ marginBottom: 24 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          <Mail size={18} color={colors.primary} />
                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: "500",
                              color: colors.textSecondary,
                              marginLeft: 8,
                            }}
                          >
                            Email
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            // Open email handler
                            const url = `mailto:${currentCreator.email}`;
                            // In real app, would use Linking.openURL(url)
                          }}
                          style={{
                            backgroundColor: colors.primaryLight,
                            borderRadius: 12,
                            padding: 12,
                            marginLeft: 26,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 14,
                              color: colors.primary,
                              fontWeight: "600",
                            }}
                          >
                            {currentCreator.email}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Phone */}
                    {currentCreator.phone && (
                      <View style={{ marginBottom: 24 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          <Phone size={18} color={colors.primary} />
                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: "500",
                              color: colors.textSecondary,
                              marginLeft: 8,
                            }}
                          >
                            Téléphone
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            // Open phone handler
                            const url = `tel:${currentCreator.phone}`;
                            // In real app, would use Linking.openURL(url)
                          }}
                          style={{
                            backgroundColor: colors.primaryLight,
                            borderRadius: 12,
                            padding: 12,
                            marginLeft: 26,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 14,
                              color: colors.primary,
                              fontWeight: "600",
                            }}
                          >
                            {currentCreator.phone}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Location */}
                    {currentCreator.location && (
                      <View>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            marginBottom: 8,
                          }}
                        >
                          <MapPin size={18} color={colors.primary} />
                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: "500",
                              color: colors.textSecondary,
                              marginLeft: 8,
                            }}
                          >
                            Localisation
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 14,
                            color: colors.text,
                            marginLeft: 26,
                            backgroundColor: colors.primaryLight,
                            borderRadius: 12,
                            padding: 12,
                          }}
                        >
                          {currentCreator.location}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Info Box */}
                  <View
                    style={{
                      backgroundColor: colors.primary + "15",
                      borderLeftWidth: 4,
                      borderLeftColor: colors.primary,
                      borderRadius: 8,
                      padding: 16,
                      marginBottom: 24,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "flex-start",
                      }}
                    >
                      <CheckCircle size={18} color={colors.primary} style={{ marginRight: 12, marginTop: 2 }} />
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.text,
                          fontWeight: "500",
                          flex: 1,
                        }}
                      >
                        Veuillez contacter le responsable directement pour en savoir plus sur l'animal.
                      </Text>
                    </View>
                  </View>

                  {/* Call to Action Button */}
                  <TouchableOpacity
                    onPress={() => {
                      setShowContactCreator(false);
                      setCurrentCreator(null);
                    }}
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 12,
                      paddingVertical: 14,
                      alignItems: "center",
                      marginBottom: 24,
                      shadowColor: colors.primary,
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.25,
                      shadowRadius: 8,
                      elevation: 5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: "700",
                        color: "white",
                      }}
                    >
                      Revenir à l'animal
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ padding: 20 }}>
                  <Text style={{ color: colors.red, fontSize: 14 }}>
                    Impossible de charger les informations du responsable
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Toast Notifications */}
      {toasts.map((toast) => (
        <View
          key={toast.id}
          style={{
            position: "absolute",
            bottom: 20 + insets.bottom,
            left: 16,
            right: 16,
            backgroundColor: toast.type === "error" ? colors.red : colors.green,
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.15,
            shadowRadius: 8,
            elevation: 6,
            zIndex: 1000,
            borderLeftWidth: 4,
            borderLeftColor: toast.type === "error" ? colors.red : colors.green,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "700" }}>
            {toast.type === "success" || toast.type === "info" ? "✓" : "✕"}
          </Text>
          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: "white",
              flex: 1,
              lineHeight: 18,
            }}
          >
            {toast.message}
          </Text>
        </View>
      ))}
    </SafeAreaView>
  );
}
