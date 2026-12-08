import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Alert,
} from "react-native";
import { useAuth } from "../../hooks/useAuth";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { validateEmail, validatePassword, validateName, getPasswordRequirements } from "../../utils/validators";
import { TUNISIAN_REGIONS } from "../../utils/constants";

type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

type Props = NativeStackScreenProps<AuthStackParamList, "Signup">;

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  region?: string;
}

export default function SignupScreen({ navigation }: Props) {
  const { signup, isLoading } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
    region: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [generalError, setGeneralError] = useState("");

  const handleChange = (key: string, value: string) => {
    setForm({ ...form, [key]: value });
    if (touched[key]) {
      validateField(key, value);
    }
  };

  const handleBlur = (key: string) => {
    setTouched({ ...touched, [key]: true });
    validateField(key, form[key as keyof typeof form]);
  };

  const validateField = (field: string, value: string) => {
    const newErrors = { ...errors };

    switch (field) {
      case "name":
        const nameCheck = validateName(value);
        if (!nameCheck.valid) {
          newErrors.name = nameCheck.message;
        } else {
          delete newErrors.name;
        }
        break;

      case "email":
        if (!value) {
          newErrors.email = "Email est obligatoire";
        } else if (!validateEmail(value)) {
          newErrors.email = "Email invalide";
        } else {
          delete newErrors.email;
        }
        break;

      case "password":
        const pwdCheck = validatePassword(value);
        if (!pwdCheck.valid) {
          newErrors.password = pwdCheck.message;
        } else {
          delete newErrors.password;
        }
        break;

      case "confirm":
        if (value !== form.password) {
          newErrors.confirm = "Les mots de passe ne correspondent pas";
        } else {
          delete newErrors.confirm;
        }
        break;

      case "region":
        if (!value.trim()) {
          newErrors.region = "La région est obligatoire";
        } else {
          delete newErrors.region;
        }
        break;
    }

    setErrors(newErrors);
  };

  const handleSignup = async () => {
    setGeneralError("");

    if (!form.name || !form.email || !form.password || !form.confirm) {
      setGeneralError("Tous les champs sont requis");
      return;
    }

    if (!form.region.trim()) {
      setGeneralError("La région est obligatoire");
      return;
    }

    const newErrors: FormErrors = {};
    
    const nameCheck = validateName(form.name);
    if (!nameCheck.valid) {
      newErrors.name = nameCheck.message;
    }

    if (!validateEmail(form.email)) {
      newErrors.email = "Email invalide";
    }

    const pwdCheck = validatePassword(form.password);
    if (!pwdCheck.valid) {
      newErrors.password = pwdCheck.message;
    }

    if (form.password !== form.confirm) {
      newErrors.confirm = "Les mots de passe ne correspondent pas";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setTouched({
        name: true,
        email: true,
        password: true,
        confirm: true,
        region: true,
      });
      return;
    }

    try {
      await signup(form.email, form.password, form.name, form.region);
    } catch (e: any) {
      const errorMsg = typeof e === "string" ? e : e?.message || "Erreur d'inscription";
      setGeneralError(errorMsg);
      Alert.alert("Erreur", errorMsg);
    }
  };

  const pwdRequirements = getPasswordRequirements(form.password);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Créer un compte</Text>
      
      <View style={styles.fieldContainer}>
        <TextInput
          style={[styles.input, touched.name && errors.name ? styles.inputError : null]}
          placeholder="Nom complet"
          value={form.name}
          onChangeText={(v) => handleChange("name", v)}
          onBlur={() => handleBlur("name")}
          editable={!isLoading}
        />
        {touched.name && errors.name ? (
          <Text style={styles.fieldError}>{errors.name}</Text>
        ) : null}
        {form.name && !errors.name ? (
          <Text style={styles.fieldHint}>✓ {form.name.length}/255 caractères</Text>
        ) : null}
      </View>

      <View style={styles.fieldContainer}>
        <TextInput
          style={[styles.input, touched.email && errors.email ? styles.inputError : null]}
          placeholder="Email"
          value={form.email}
          onChangeText={(v) => handleChange("email", v)}
          onBlur={() => handleBlur("email")}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!isLoading}
        />
        {touched.email && errors.email ? (
          <Text style={styles.fieldError}>{errors.email}</Text>
        ) : null}
      </View>

      <View style={styles.fieldContainer}>
        <TextInput
          style={[styles.input, touched.password && errors.password ? styles.inputError : null]}
          placeholder="Mot de passe"
          value={form.password}
          onChangeText={(v) => handleChange("password", v)}
          onBlur={() => handleBlur("password")}
          secureTextEntry
          editable={!isLoading}
        />
        {form.password ? (
          <View style={styles.requirementsList}>
            <Text style={[styles.requirement, pwdRequirements.minLength ? styles.requirementMet : null]}>
              {pwdRequirements.minLength ? "✓" : "✗"} Au moins 8 caractères
            </Text>
            <Text style={[styles.requirement, pwdRequirements.hasDigit ? styles.requirementMet : null]}>
              {pwdRequirements.hasDigit ? "✓" : "✗"} Au moins un chiffre
            </Text>
            <Text style={[styles.requirement, pwdRequirements.hasUppercase ? styles.requirementMet : null]}>
              {pwdRequirements.hasUppercase ? "✓" : "✗"} Au moins une majuscule
            </Text>
          </View>
        ) : null}
        {touched.password && errors.password ? (
          <Text style={styles.fieldError}>{errors.password}</Text>
        ) : null}
      </View>

      <View style={styles.fieldContainer}>
        <TextInput
          style={[styles.input, touched.confirm && errors.confirm ? styles.inputError : null]}
          placeholder="Confirmer le mot de passe"
          value={form.confirm}
          onChangeText={(v) => handleChange("confirm", v)}
          onBlur={() => handleBlur("confirm")}
          secureTextEntry
          editable={!isLoading}
        />
        {touched.confirm && errors.confirm ? (
          <Text style={styles.fieldError}>{errors.confirm}</Text>
        ) : null}
        {form.confirm && !errors.confirm && form.confirm === form.password ? (
          <Text style={styles.fieldHint}>✓ Les mots de passe correspondent</Text>
        ) : null}
      </View>

      <View style={styles.fieldContainer}>
        <Text style={styles.label}>Région *</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.regionScroll}
        >
          {TUNISIAN_REGIONS.map((region) => (
            <TouchableOpacity
              key={region}
              onPress={() => handleChange("region", region)}
              style={[
                styles.regionBtn,
                form.region === region && styles.regionBtnSelected,
              ]}
            >
              <Text
                style={[
                  styles.regionBtnText,
                  form.region === region && styles.regionBtnTextSelected,
                ]}
              >
                {region}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {touched.region && errors.region && (
          <Text style={styles.fieldError}>{errors.region}</Text>
        )}
      </View>

      {generalError ? (
        <Text style={styles.error}>{generalError}</Text>
      ) : null}

      <TouchableOpacity
        style={[styles.button, isLoading && styles.buttonDisabled]}
        onPress={handleSignup}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>S'inscrire</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => navigation.navigate("Login")}
        disabled={isLoading}
      >
        <Text style={styles.link}>Vous avez déjà un compte ?</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 24,
    textAlign: "center",
    marginTop: 20,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  inputError: {
    borderColor: "#ef4444",
    backgroundColor: "#fef2f2",
  },
  fieldError: {
    color: "#ef4444",
    fontSize: 12,
    marginTop: 6,
    fontWeight: "500",
  },
  fieldHint: {
    color: "#10b981",
    fontSize: 12,
    marginTop: 6,
    fontWeight: "500",
  },
  requirementsList: {
    marginTop: 8,
    paddingLeft: 8,
    borderLeftWidth: 2,
    borderLeftColor: "#fbbf24",
  },
  requirement: {
    fontSize: 12,
    color: "#ef4444",
    marginBottom: 4,
    fontWeight: "500",
  },
  requirementMet: {
    color: "#10b981",
  },
  button: {
    backgroundColor: "#10b981",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 16,
    marginBottom: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  link: {
    color: "#3b82f6",
    marginBottom: 24,
    textAlign: "center",
    fontWeight: "500",
  },
  error: {
    color: "#ef4444",
    marginBottom: 12,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "500",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    color: "#333",
  },
  regionScroll: {
    marginBottom: 12,
  },
  regionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 6,
    backgroundColor: "#f9fafb",
  },
  regionBtnSelected: {
    backgroundColor: "#dbeafe",
    borderColor: "#3b82f6",
  },
  regionBtnText: {
    color: "#666",
    fontSize: 12,
    fontWeight: "500",
  },
  regionBtnTextSelected: {
    color: "#3b82f6",
    fontWeight: "600",
  },
});
