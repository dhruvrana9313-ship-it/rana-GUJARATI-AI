import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.warn("GEMINI_API_KEY is missing. Translation features will not work.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY || "" });

export interface TranslationResult {
  translatedText: string;
  detectedLanguage: string;
  confidence?: number;
}

export async function translateToGujarati(text: string): Promise<TranslationResult> {
  if (!text.trim()) throw new Error("Input text is empty");

  const prompt = `
    You are a professional translator and transcriber specializing in Gujarati.
    Translate the following text into natural-sounding, grammatically correct Gujarati.
    Maintain the original meaning, tone, and context. Handle slang or informal language gracefully.
    Ensure the output uses the standard Gujarati script properly.
    
    If the text is already in Gujarati, return it as is but ensure it is properly formatted and cleaned up.
    
    Return ONLY a JSON object with the following structure:
    {
      "translatedText": "The refined Gujarati translation/transcription",
      "detectedLanguage": "The name of the source language (e.g., English, Hindi, Spanish, etc.)"
    }
    
    Input: "${text}"
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text || "{}");
    return {
      translatedText: result.translatedText || "",
      detectedLanguage: result.detectedLanguage || "Unknown",
    };
  } catch (error) {
    console.error("Translation error:", error);
    throw new Error("Failed to translate text. Please try again.");
  }
}
