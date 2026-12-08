import { useState, useCallback } from "react";
import { API_BASE_URL, API_ENDPOINTS } from "../config/api";

interface ChatMessage {
  question: string;
  answer: string;
  context: string;
  status: string;
}

interface DiagnosisResult {
  primary_diagnosis: {
    disease: string;
    confidence: number;
    description: string;
    recommendations: string[];
  };
  all_predictions: Record<string, number>;
  message: string;
  status: string;
}

export function useAIAssistant() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(
    async (question: string, context: string = "general"): Promise<ChatMessage | null> => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.AI.CHAT}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question,
            context,
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: ChatMessage = await response.json();
        return data;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        setError(errorMessage);
        console.error("Chat error:", err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const diagnoseSkinImage = useCallback(
    async (imageUri: string): Promise<DiagnosisResult | null> => {
      setLoading(true);
      setError(null);

      try {
        // Create FormData for multipart upload
        const formData = new FormData();
        
        // Add image file
        formData.append("file", {
          uri: imageUri,
          type: "image/jpeg",
          name: "skin_diagnosis.jpg",
        } as any);

        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.AI.DIAGNOSE_SKIN}`, {
          method: "POST",
          body: formData,
          headers: {
            // Don't set Content-Type, let React Native handle it
          },
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: DiagnosisResult = await response.json();
        return data;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        setError(errorMessage);
        console.error("Diagnosis error:", err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return {
    loading,
    error,
    sendMessage,
    diagnoseSkinImage,
  };
}
