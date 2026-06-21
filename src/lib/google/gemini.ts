import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

export async function checkGeminiStatus(): Promise<boolean> {
  return !!genAI && apiKey !== "your-gemini-api-key";
}

/**
 * Chat helper for Horus AI Assistant
 */
export async function chatWithGemini(
  messages: { role: "user" | "assistant" | "system"; content: string }[],
  systemInstruction?: string
): Promise<string> {
  if (!genAI) {
    throw new Error("Google Gemini API key is not configured. Please add GEMINI_API_KEY to your .env.local file.");
  }

  // Get the most capable model
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash", // fast and capable
    ...(systemInstruction ? { systemInstruction } : {}),
  });

  // Map messages to Gemini's format: role is 'user' or 'model'
  // Note: Gemini API expects roles to be 'user' or 'model'. System is handled in systemInstruction.
  const geminiHistory = messages
    .filter((msg) => msg.role !== "system")
    .map((msg) => ({
      role: msg.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: msg.content }],
    }));

  const chat = model.startChat({
    history: geminiHistory.slice(0, -1), // everything except the last message
  });

  const lastMessage = geminiHistory[geminiHistory.length - 1];
  if (!lastMessage) {
    throw new Error("No messages provided for chat");
  }

  const result = await chat.sendMessage(lastMessage.parts[0].text);
  const response = await result.response;
  return response.text();
}

/**
 * Generate structured Brand Guidelines from questionnaire responses using Gemini
 */
export async function generateBrandGuidelines(
  brandName: string,
  questionnaireResponses: Record<string, any>
): Promise<any> {
  if (!genAI) {
    throw new Error("Google Gemini API key is not configured. Please add GEMINI_API_KEY to your .env.local file.");
  }

  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-pro", // Pro model for deep creative reasoning
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const prompt = `
You are an expert branding agency consultant. Analyze the following questionnaire answers for the brand "${brandName}" and generate a comprehensive Brand Guidelines document.

The JSON response MUST exactly follow this structure:
{
  "brand_identity": {
    "mission": "String detailing mission statement",
    "vision": "String detailing vision statement",
    "tagline": "Suggested tagline or USP statement",
    "core_values": ["Value 1", "Value 2", "Value 3", "Value 4"],
    "brand_personality": ["Adjective 1", "Adjective 2", "Adjective 3"]
  },
  "visual_identity": {
    "color_palette": [
      { "name": "Primary", "hex": "#HEXCODE", "usage": "Usage description" },
      { "name": "Secondary", "hex": "#HEXCODE", "usage": "Usage description" },
      { "name": "Accent", "hex": "#HEXCODE", "usage": "Usage description" }
    ],
    "typography": {
      "heading_font": "Suggested font for headings (e.g. Outfit, Montserrat)",
      "body_font": "Suggested font for body (e.g. Inter, Open Sans)",
      "font_pairing_rules": "Usage details for visual balance"
    },
    "imagery_style": "Guidelines on photo/illustration styles, e.g. warm, minimal, high-contrast"
  },
  "verbal_identity": {
    "tone_of_voice": "E.g. Casual, Professional, Playful, Authoritative",
    "voice_rules": {
      "do": ["Rule on what to say", "Another rule"],
      "dont": ["What to avoid saying", "Another thing to avoid"]
    },
    "writing_examples": [
      { "context": "Social post", "example": "A short sample caption matching the tone" },
      { "context": "Customer support", "example": "A sample greeting or message" }
    ]
  },
  "content_strategy": {
    "channels": ["Platform 1", "Platform 2"],
    "content_pillars": [
      { "title": "Pillar 1", "description": "What to post under this category" },
      { "title": "Pillar 2", "description": "What to post under this category" }
    ],
    "posting_frequency": "E.g., 3 times/week on LinkedIn, daily on Instagram Stories"
  }
}

Here are the questionnaire answers provided by the brand:
${JSON.stringify(questionnaireResponses, null, 2)}

Return ONLY valid JSON matching the schema. No markdown formatting outside of JSON.
`;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const jsonText = response.text();
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    console.error("Failed to parse brand guidelines JSON:", jsonText);
    throw new Error("Failed to generate valid JSON guidelines from Gemini. Please try again.");
  }
}

/**
 * Generate a social media post with AI based on Brand Guidelines and Topic/Prompt
 */
export async function generateSocialMediaContent(
  brandName: string,
  guidelines: any,
  topic: string,
  platform: string
): Promise<{ body: string; hashtags: string[] }> {
  if (!genAI) {
    throw new Error("Google Gemini API key is not configured. Please add GEMINI_API_KEY to your .env.local file.");
  }

  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-flash",
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const prompt = `
You are an expert social media manager for the brand "${brandName}".
Generate a professional, highly engaging post for "${platform}" about the following topic: "${topic}".

Take into account the brand's voice and guidelines:
${JSON.stringify(guidelines, null, 2)}

Requirements for ${platform}:
- Tone: Match the brand's tone of voice.
- Length: Appropriate for ${platform} (e.g. detailed for LinkedIn, punchy/visual-oriented for Instagram).
- Include formatting like line breaks or emojis where appropriate.
- Do NOT include hashtags directly in the post body text.

The JSON response MUST follow this structure:
{
  "body": "The text content of the post",
  "hashtags": ["hashtag1", "hashtag2", "hashtag3"]
}

Return ONLY valid JSON.
`;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const jsonText = response.text();
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    console.error("Failed to parse content generation JSON:", jsonText);
    return {
      body: jsonText,
      hashtags: [],
    };
  }
}
