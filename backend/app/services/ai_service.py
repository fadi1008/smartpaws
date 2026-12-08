"""AI Service - Handles AI model predictions and chat responses"""

import os
import json
import numpy as np
from pathlib import Path
from typing import Dict, List, Optional
from fastapi import UploadFile
from sqlalchemy.orm import Session
import logging
import io
from PIL import Image

logger = logging.getLogger(__name__)

# Try to import Groq (optional, falls back to mock)
try:
    from groq import Groq
    GROQ_AVAILABLE = True
except ImportError:
    GROQ_AVAILABLE = False
    logger.warning("Groq not installed. Install with: pip install groq")

# AI-related dictionaries for disease information
DISEASE_DESCRIPTIONS = {
    "Dermatitis": "Inflammation of the skin, often caused by allergies, irritants, or infections. Can cause itching, redness, and scaling.",
    "Fungal_infections": "Skin infections caused by fungi like Candida or Malassezia. Results in itching, flaking, and discoloration.",
    "Healthy": "Skin appears healthy with no signs of disease or infection.",
    "Hypersensitivity": "Allergic reaction causing skin inflammation. May be due to food, environmental allergens, or contact dermatitis.",
    "demodicosis": "Mite infestation causing hair loss, itching, and skin lesions. Can be localized or generalized.",
    "ringworm": "Fungal infection (Dermatophyte) causing circular lesions, hair loss, and scaling."
}

DISEASE_RECOMMENDATIONS = {
    "Dermatitis": [
        "Consult a veterinarian for proper diagnosis",
        "Avoid irritants and allergens",
        "Use gentle, hypoallergenic shampoo",
        "Maintain proper skin hygiene",
        "Consider anti-inflammatory medications if prescribed"
    ],
    "Fungal_infections": [
        "Visit a veterinarian immediately",
        "Use antifungal medications as prescribed",
        "Improve ventilation in living areas",
        "Clean and disinfect bedding regularly",
        "Avoid contact with other animals"
    ],
    "Healthy": [
        "Continue regular grooming",
        "Maintain a balanced diet",
        "Ensure regular exercise",
        "Keep vaccinations up to date",
        "Schedule routine veterinary checkups"
    ],
    "Hypersensitivity": [
        "Identify and eliminate allergens",
        "Use hypoallergenic diet",
        "Apply soothing creams or lotions",
        "Consider antihistamines if recommended",
        "Consult veterinarian for allergy testing"
    ],
    "demodicosis": [
        "Seek veterinary care immediately",
        "Use prescribed mite-killing medications",
        "Maintain excellent hygiene",
        "Boost immune system with proper nutrition",
        "Regular monitoring and follow-up visits"
    ],
    "ringworm": [
        "Isolate affected animal to prevent spread",
        "Apply antifungal treatment as prescribed",
        "Disinfect all contact surfaces",
        "Wash hands thoroughly after contact",
        "Consult veterinarian immediately"
    ]
}
DISEASE_DESCRIPTIONS = {
    "Dermatitis": "Inflammation of the skin, often caused by allergies, irritants, or infections. Can cause itching, redness, and scaling.",
    "Fungal_infections": "Skin infections caused by fungi like Candida or Malassezia. Results in itching, flaking, and discoloration.",
    "Healthy": "Skin appears healthy with no signs of disease or infection.",
    "Hypersensitivity": "Allergic reaction causing skin inflammation. May be due to food, environmental allergens, or contact dermatitis.",
    "demodicosis": "Mite infestation causing hair loss, itching, and skin lesions. Can be localized or generalized.",
    "ringworm": "Fungal infection (Dermatophyte) causing circular lesions, hair loss, and scaling."
}

DISEASE_RECOMMENDATIONS = {
    "Dermatitis": [
        "Consult a veterinarian for proper diagnosis",
        "Avoid irritants and allergens",
        "Use gentle, hypoallergenic shampoo",
        "Maintain proper skin hygiene",
        "Consider anti-inflammatory medications if prescribed"
    ],
    "Fungal_infections": [
        "Visit a veterinarian immediately",
        "Use antifungal medications as prescribed",
        "Improve ventilation in living areas",
        "Clean and disinfect bedding regularly",
        "Avoid contact with other animals"
    ],
    "Healthy": [
        "Continue regular grooming",
        "Maintain a balanced diet",
        "Ensure regular exercise",
        "Keep vaccinations up to date",
        "Schedule routine veterinary checkups"
    ],
    "Hypersensitivity": [
        "Identify and eliminate allergens",
        "Use hypoallergenic diet",
        "Apply soothing creams or lotions",
        "Consider antihistamines if recommended",
        "Consult veterinarian for allergy testing"
    ],
    "demodicosis": [
        "Seek veterinary care immediately",
        "Use prescribed mite-killing medications",
        "Maintain excellent hygiene",
        "Boost immune system with proper nutrition",
        "Regular monitoring and follow-up visits"
    ],
    "ringworm": [
        "Isolate affected animal to prevent spread",
        "Apply antifungal treatment as prescribed",
        "Disinfect all contact surfaces",
        "Wash hands thoroughly after contact",
        "Consult veterinarian immediately"
    ]
}


class AIService:
    def __init__(self, db: Session):
        self.db = db
        self.model = None
        self.class_names = None
        self.groq_client = None
        self._load_model()
        self._init_groq()
    
    def _init_groq(self):
        """Initialize Groq client for real chatbot"""
        if GROQ_AVAILABLE:
            api_key = os.getenv("GROQ_API_KEY")
            if api_key:
                self.groq_client = Groq(api_key=api_key)
                logger.info("✅ Groq client initialized")
            else:
                logger.warning("⚠️ GROQ_API_KEY not found in .env")
        else:
            logger.info("ℹ️ Groq not available, using fallback responses")
    
    def _load_model(self):
        """Load the Keras model and class names"""
        try:
            # Try to import TensorFlow - if not available, use mock
            try:
                import tensorflow as tf
                self.tensorflow_available = True
            except ImportError:
                logger.warning("TensorFlow not installed. Using mock predictions.")
                self.tensorflow_available = False
            
            if self.tensorflow_available:
                model_path = Path(__file__).parent.parent.parent.parent.parent / "model ia" / "best_final.keras"
                if model_path.exists():
                    self.model = tf.keras.models.load_model(str(model_path))
                    logger.info(f"Model loaded successfully from {model_path}")
                else:
                    logger.warning(f"Model not found at {model_path}")
                    self.tensorflow_available = False
            
            # Load class names
            class_names_path = Path(__file__).parent.parent.parent.parent.parent / "model ia" / "class_names.json"
            if class_names_path.exists():
                with open(class_names_path, 'r') as f:
                    self.class_names = json.load(f)
                logger.info(f"Class names loaded: {self.class_names}")
            else:
                self.class_names = ["Dermatitis", "Fungal_infections", "Healthy", "Hypersensitivity", "demodicosis", "ringworm"]
        
        except Exception as e:
            logger.error(f"Error loading model: {str(e)}")
            self.tensorflow_available = False
    
    async def diagnose_skin_from_upload(self, file: UploadFile) -> Dict:
        """
        Diagnose skin disease from uploaded image
        """
        try:
            # Read image
            content = await file.read()
            image = Image.open(io.BytesIO(content))
            
            # Preprocess image
            image = image.convert('RGB')
            image = image.resize((224, 224))
            image_array = np.array(image) / 255.0
            image_array = np.expand_dims(image_array, axis=0)
            
            # Get prediction
            if self.tensorflow_available and self.model:
                predictions = self.model.predict(image_array)
                confidence_scores = predictions[0]
            else:
                # Mock prediction for testing
                logger.warning("Using mock prediction")
                confidence_scores = self._get_mock_prediction()
            
            # Process results
            result_dict = {
                self.class_names[i]: float(confidence_scores[i])
                for i in range(len(self.class_names))
            }
            
            # Get primary diagnosis
            max_idx = np.argmax(confidence_scores)
            primary_disease = self.class_names[max_idx]
            primary_confidence = float(confidence_scores[max_idx])
            
            return {
                "primary_diagnosis": {
                    "disease": primary_disease,
                    "confidence": primary_confidence,
                    "description": DISEASE_DESCRIPTIONS.get(primary_disease, ""),
                    "recommendations": DISEASE_RECOMMENDATIONS.get(primary_disease, [])
                },
                "all_predictions": result_dict,
                "message": f"Analysis complete. Primary diagnosis: {primary_disease} ({primary_confidence:.1%} confidence)",
                "status": "success"
            }
        
        except Exception as e:
            logger.error(f"Error in skin diagnosis: {str(e)}")
            raise
    
    def _get_mock_prediction(self) -> np.ndarray:
        """Return mock prediction for testing"""
        predictions = np.random.dirichlet(np.ones(len(self.class_names)))
        return predictions
    
    async def get_ai_response(self, question: str, context: str = "general") -> str:
        """
        Get AI response to user question using Groq API (with fallback)
        """
        try:
            # Try Groq first (real AI)
            if self.groq_client:
                logger.info(f"📡 Using Groq API for question: {question}")
                return await self._get_groq_response(question, context)
            else:
                # Fallback to keyword-based responses
                logger.info("⚠️ Groq not available, using fallback responses")
                return self._get_fallback_response(question)
        
        except Exception as e:
            logger.error(f"Error getting AI response: {str(e)}")
            return "Je suis désolé, je n'ai pas pu traiter votre question. Veuillez réessayer ou contacter notre équipe d'assistance."
    
    async def _get_groq_response(self, question: str, context: str) -> str:
        """
        Get response from Groq AI API
        """
        try:
            system_prompt = f"""You are SmartPaws Assistant, a helpful AI chatbot for animal protection and health.
You help users with:
- Animal health and wellness
- Adoption processes
- Animal distress reporting
- Disease prevention
- General animal care advice

Respond in French (or the user's language). Be concise but helpful.
Context: {context}"""

            # Call Groq API
            chat_completion = self.groq_client.chat.completions.create(
                messages=[
                    {
                        "role": "system",
                        "content": system_prompt,
                    },
                    {
                        "role": "user",
                        "content": question,
                    }
                ],
                model="mixtral-8x7b-32768",  # Free model available
                temperature=0.7,
                max_tokens=1000,
            )
            
            response = chat_completion.choices[0].message.content
            logger.info(f"✅ Groq response received: {len(response)} chars")
            return response
        
        except Exception as e:
            logger.error(f"❌ Groq API error: {str(e)}")
            # Fallback to keyword responses
            return self._get_fallback_response(question)
    
    def _get_fallback_response(self, question: str) -> str:
        """
        Fallback response logic based on keywords (when Groq is not available)
        """
        question_lower = question.lower()
        
        # Health-related responses
        if any(word in question_lower for word in ["skin", "dermatitis", "fungal", "ringworm", "itching", "rash"]):
            return self._get_skin_health_response(question)
        
        elif any(word in question_lower for word in ["prevention", "prevent", "avoid"]):
            if "disease" in question_lower or "infection" in question_lower:
                return self._get_prevention_response()
            else:
                return self._get_general_prevention()
        
        elif any(word in question_lower for word in ["adoption", "adopt", "adopter", "adoption process"]):
            return self._get_adoption_response()
        
        elif any(word in question_lower for word in ["report", "signalement", "distress", "animal in danger"]):
            return self._get_reporting_response()
        
        elif any(word in question_lower for word in ["emergency", "urgent", "help", "danger"]):
            return self._get_emergency_response()
        
        else:
            return self._get_general_response(question)
    
    def _get_skin_health_response(self, question: str) -> str:
        return """
        Concernant la santé de la peau :

        **Signes à surveiller :**
        - Démangeaisons excessives
        - Rougeurs ou inflammation
        - Perte de poils
        - Odeur anormale
        - Croûtes ou écailles

        **Conseils :**
        1. Consultez un vétérinaire si les symptômes persistent
        2. Maintenez une hygiène régulière
        3. Utilisez des produits hypoallergéniques
        4. Assurez une alimentation équilibrée riche en oméga-3

        Vous pouvez utiliser notre outil de diagnostic pour analyser une image de la zone affectée. 🔍
        """
    
    def _get_prevention_response(self) -> str:
        return """
        **Prévention des maladies animales :**

        1. **Vaccinations régulières**
           - Respectez le calendrier de vaccination

        2. **Hygiène**
           - Bains réguliers avec produits doux
           - Nettoyage des zones de vie

        3. **Alimentation**
           - Nourriture équilibrée et de qualité
           - Eau fraîche en permanence

        4. **Exercice et bien-être**
           - Activité physique quotidienne
           - Interactions sociales

        5. **Visites vétérinaires**
           - Checkups réguliers au moins une fois par an
        """
    
    def _get_general_prevention(self) -> str:
        return """
        **Pour une prévention optimale :**
        - Gardez votre environnement propre et sain
        - Fournissez une alimentation nutritive
        - Assurez l'exercice régulier
        - Maintenez les vaccinations à jour
        - Consultez régulièrement votre vétérinaire
        """
    
    def _get_adoption_response(self) -> str:
        return """
        **Processus d'adoption sur SmartPaws :**

        1. **Parcourir les animaux disponibles**
           - Consultez notre section Adoptions
           - Filtrez par espèce, région, etc.

        2. **Soumettre une candidature**
           - Remplissez le formulaire d'adoption
           - Fournissez les informations requises

        3. **Entretien**
           - Nous vous contactons pour discuter
           - Visite de préadoption possible

        4. **Finalisation**
           - Signature des documents
           - Accueil de votre nouveau compagnon

        Besoin d'aide ? Contactez directement les associations partenaires. 🐾
        """
    
    def _get_reporting_response(self) -> str:
        return """
        **Comment signaler un animal en détresse :**

        1. **Accédez à la section Signalements**
           - Cliquez sur "Faire un signalement"

        2. **Fournissez les détails**
           - Espèce et description
           - Localisation précise
           - Gravité de la situation

        3. **Ajoutez des photos/vidéos**
           - Aidez les intervenants à comprendre
           - Plusieurs images supportées

        4. **Soumettez**
           - Les bénévoles et associations locales seront notifiés
           - Suivi en temps réel

        Merci de votre vigilance ! 🐾
        """
    
    def _get_emergency_response(self) -> str:
        return """
        **⚠️ SITUATION D'URGENCE**

        Si un animal est en danger immédiat :

        1. **Appelez les services d'urgence locaux**
           - Police locale
           - Pompiers
           - Services de protection animale

        2. **Utilisez SmartPaws immédiatement**
           - Marquez comme "Critique" ou "Urgent"
           - Fournissez localisation précise
           - Notifiez les bénévoles locaux

        3. **Assurez la sécurité**
           - Ne mettez pas en danger
           - Restez à proximité si possible
           - Documentez la situation

        Les intervenants de votre région seront alertés. 🚨
        """
    
    def _get_general_response(self, question: str) -> str:
        return f"""
        Merci pour votre question : "{question}"

        Je suis l'assistant IA de SmartPaws. Je peux vous aider avec :
        - ❤️ Questions sur la santé animale
        - 🐾 Processus d'adoption
        - 📢 Signalement d'animaux en détresse
        - 🏥 Prévention des maladies
        - 📋 Procédures et fonctionnalités de l'app

        **Posez votre question en détail** pour une meilleure réponse !
        """
