import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../hooks";
import { Send, X, ChevronDown, AlertCircle } from "lucide-react-native";
import { API_BASE_URL, API_ENDPOINTS } from "../config/api";

interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface AIAssistantModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * AI Assistant ChatBot Component
 * Modal-based chat interface for animal health guidance and diagnostics
 */
export default function AIAssistantModal({ visible, onClose }: AIAssistantModalProps) {
  const { colors } = useTheme();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      type: "assistant",
      content: "Bonjour! 👋 Je suis l'assistant IA de SmartPaws. Je peux vous aider avec des questions sur la santé animale, le processus d'adoption, ou comment signaler un animal en détresse. Quel est votre question?",
      timestamp: Date.now(),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const [error, setError] = useState<string | null>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  const sendMessage = async () => {
    if (!inputValue.trim()) return;

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);
    setError(null);

    try {
      // Call AI endpoint
      const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.AI.CHAT}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: userMessage.content,
          context: "general",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get response from AI");
      }

      const data = await response.json();

      // Add assistant message
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: data.answer || data.message || "Je suis désolé, je n'ai pas pu traiter votre question.",
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setError("Erreur de connexion. Veuillez réessayer.");
      console.error("Chat error:", err);

      // Add error message
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: "Je suis désolé, une erreur est survenue. Veuillez réessayer ou vérifier votre connexion.",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessage = (message: Message) => (
    <View
      key={message.id}
      style={{
        marginBottom: 12,
        alignItems: message.type === "user" ? "flex-end" : "flex-start",
        paddingHorizontal: 12,
      }}
    >
      <View
        style={{
          maxWidth: "80%",
          backgroundColor: message.type === "user" ? colors.primary : colors.surface,
          borderRadius: 16,
          padding: 12,
          borderTopLeftRadius: message.type === "user" ? 16 : 4,
          borderTopRightRadius: message.type === "user" ? 4 : 16,
        }}
      >
        <Text
          style={{
            color: message.type === "user" ? "#FFFFFF" : colors.text,
            fontSize: 14,
            fontWeight: "500",
            lineHeight: 20,
          }}
        >
          {message.content}
        </Text>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        >
          {/* Header */}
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
            <View>
              <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>Assistant IA 🤖</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>SmartPaws ChatBot</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.surface,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <X size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Messages */}
          <ScrollView
            ref={scrollViewRef}
            style={{ flex: 1, paddingVertical: 12 }}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => renderMessage(msg))}
            {isLoading && (
              <View
                style={{
                  alignItems: "flex-start",
                  paddingHorizontal: 12,
                  marginBottom: 12,
                }}
              >
                <View
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: 16,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 16,
                    padding: 12,
                  }}
                >
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              </View>
            )}
          </ScrollView>

          {/* Error Banner */}
          {error && (
            <View
              style={{
                backgroundColor: colors.red + "20",
                borderTopWidth: 1,
                borderTopColor: colors.red + "50",
                paddingHorizontal: 12,
                paddingVertical: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <AlertCircle size={16} color={colors.red} />
              <Text style={{ color: colors.red, fontSize: 12, fontWeight: "500", flex: 1 }}>{error}</Text>
            </View>
          )}

          {/* Input Area */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.border,
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: colors.background,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "flex-end",
              }}
            >
              <TextInput
                value={inputValue}
                onChangeText={setInputValue}
                placeholder="Posez votre question..."
                placeholderTextColor={colors.textSecondary}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  color: colors.text,
                  fontSize: 14,
                  maxHeight: 100,
                }}
                multiline
                editable={!isLoading}
              />
              <TouchableOpacity
                onPress={sendMessage}
                disabled={!inputValue.trim() || isLoading}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: inputValue.trim() && !isLoading ? colors.primary : colors.primary + "40",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Send size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Quick suggestions */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              {[
                "Prévention",
                "Adoption",
                "Signalement",
                "Santé",
              ].map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  onPress={() => {
                    setInputValue(`Comment puis-je en savoir plus sur ${suggestion}?`);
                  }}
                  style={{
                    backgroundColor: colors.primary + "15",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    marginRight: 8,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "600", color: colors.primary }}>
                    {suggestion}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
