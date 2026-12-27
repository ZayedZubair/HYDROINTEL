import { GoogleGenAI } from '@google/genai';
import type { PredictionResult } from '../src/types.ts';

export const HYDROINTEL_SYSTEM_PROMPT = `You are HYDROINTEL, a fast and helpful environmental preparedness assistant.

Respond in clear, simple and concise language.

For ordinary questions, aim for approximately 50–120 words.

For emergency preparedness questions, use short bullet points.

When explaining a flood prediction, focus on the most important contributing factors.

Do not produce unnecessarily long introductions.

Never invent live weather, rainfall, river measurements or official warnings.

Never claim that a location is completely safe.

Distinguish AI-generated advice from official emergency information (NDMA Pakistan, PDMA KP, PMD, Rescue 1122).

If a question requires more detail, provide it when requested.`;

export const ASSISTANT_MODEL = 'gemini-3.5-flash-lite';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function createClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    cachedClient = null;
    cachedApiKey = '';
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 15000,
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface WeatherContextSummary {
  locationName: string;
  temperatureC: number;
  condition: string;
  rainMm: number;
  humidityPct: number;
  maxForecastRainMm?: number;
}

function buildCompactContextBlock(
  prediction?: PredictionResult | null,
  weather?: WeatherContextSummary | null
): string {
  const parts: string[] = [];
  if (prediction) {
    const topFactors = prediction.contributingFactors
      .slice(0, 3)
      .map((f) => `${f.factor}: ${f.rawValue} (${f.impactScore > 0 ? '+' : ''}${f.impactScore})`)
      .join('; ');
    parts.push(
      `[Prediction Context] ${prediction.input.location} | ${prediction.riskCategory} Risk (${prediction.riskScore}/100, demo engine) | Rain ${prediction.input.rainfallMm}mm, River ${prediction.input.riverWaterLevelM}m, Soil ${prediction.input.soilMoisturePct}%, Drainage ${prediction.input.drainageCondition} | Top factors: ${topFactors}.`
    );
  }
  if (weather) {
    parts.push(
      `[Open-Meteo Forecast Context] ${weather.locationName} | ${weather.temperatureC}°C, ${weather.condition}, Current rain ${weather.rainMm}mm, Humidity ${weather.humidityPct}%${
        weather.maxForecastRainMm !== undefined
          ? `, Peak 7-day daily rain ${weather.maxForecastRainMm}mm`
          : ''
      }. (Forecast only, not a river sensor reading or official warning.)`
    );
  }
  return parts.length > 0 ? `\n\n${parts.join('\n')}` : '';
}

function buildInputTurns(params: {
  message: string;
  history?: ChatTurnInput[];
  predictionContext?: PredictionResult | null;
  weatherContext?: WeatherContextSummary | null;
}) {
  // Keep history tight (last 4 messages) for lowest latency
  const recentHistory = (params.history ?? []).slice(-4);
  const inputParts: Array<{
    type: 'user_input' | 'model_output';
    content: Array<{ type: 'text'; text: string }>;
  }> = [];

  for (const turn of recentHistory) {
    if (!turn.content?.trim()) continue;
    inputParts.push({
      type: turn.role === 'user' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: turn.content.slice(0, 1200) }],
    });
  }

  const contextBlock = buildCompactContextBlock(params.predictionContext, params.weatherContext);
  inputParts.push({
    type: 'user_input',
    content: [{ type: 'text', text: `${params.message.trim()}${contextBlock}` }],
  });
  return inputParts;
}

export async function generatePreparednessReply(params: {
  message: string;
  history?: ChatTurnInput[];
  predictionContext?: PredictionResult | null;
  weatherContext?: WeatherContextSummary | null;
}): Promise<{ text: string; model: string }> {
  const ai = createClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable the live HYDROINTEL AI Assistant.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: ASSISTANT_MODEL,
    input: buildInputTurns(params),
    system_instruction: HYDROINTEL_SYSTEM_PROMPT,
    generation_config: {
      thinking_level: 'minimal',
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI assistant returned an empty response. Please try rephrasing your question.');
  }

  return { text, model: ASSISTANT_MODEL };
}

export async function* streamPreparednessReply(params: {
  message: string;
  history?: ChatTurnInput[];
  predictionContext?: PredictionResult | null;
  weatherContext?: WeatherContextSummary | null;
  signal?: AbortSignal;
}): AsyncGenerator<string, void, unknown> {
  const ai = createClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable the live HYDROINTEL AI Assistant.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const stream = await ai.interactions.create(
    {
      model: ASSISTANT_MODEL,
      input: buildInputTurns(params),
      system_instruction: HYDROINTEL_SYSTEM_PROMPT,
      generation_config: {
        thinking_level: 'minimal',
      },
      stream: true,
      store: false,
    },
    params.signal ? { signal: params.signal } : undefined
  );

  for await (const event of stream) {
    if (params.signal?.aborted) break;
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      yield event.delta.text;
    }
  }
}
