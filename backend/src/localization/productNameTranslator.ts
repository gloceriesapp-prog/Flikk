// Claude translates English product titles to Kannada, a batch per request.
// Runs only in the worker (never per customer request) and only when
// ANTHROPIC_API_KEY is set; without it products keep their English title.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';

// How a Kannada shopper in Udupi reads the pack. The examples are reviewed-
// style drafts from packages/localization/drafts/kn-product-names.json.
const SYSTEM = `You translate grocery product titles for a delivery app in Udupi, Karnataka, into Kannada.
Rules:
- Brand and product-line names: write them in Kannada script as they sound (Nandini -> ನಂದಿನಿ, Dark Fantasy -> ಡಾರ್ಕ್ ಫ್ಯಾಂಟಸಿ). Keep short all-caps acronyms in Latin (MTR, UNO).
- Common grocery words: use everyday Kannada (milk ಹಾಲು, rice ಅಕ್ಕಿ, coconut ತೆಂಗಿನಕಾಯಿ, cumin ಜೀರಿಗೆ, powder ಪುಡಿ, red chilli ಕೆಂಪು ಮೆಣಸಿನಕಾಯಿ). Where people normally say the English word, write it in Kannada script (ಸಾಸ್, ಬಿಸ್ಕೆಟ್, ಚಾಕೊಲೇಟ್, ಸೋಪ್).
- Keep every number and unit exactly as written, in Latin digits (500 ml, 1 kg, 2 x 100 g).
- Keep every detail of the title. Do not add words, explanations or quotes.
Examples:
MTR Jeera Powder => MTR ಜೀರಿಗೆ ಪುಡಿ
Nandini Vanilla Ice Cream, 500 ml => ನಂದಿನಿ ವೆನಿಲ್ಲಾ ಐಸ್ ಕ್ರೀಮ್, 500 ml
Coconut (Tengina kai) => ತೆಂಗಿನಕಾಯಿ
Ching's Secret Green Chilli Sauce => ಚಿಂಗ್ಸ್ ಸೀಕ್ರೆಟ್ ಹಸಿ ಮೆಣಸಿನ ಸಾಸ್
Medimix Classic Ayurvedic Soap => ಮೆಡಿಮಿಕ್ಸ್ ಕ್ಲಾಸಿಕ್ ಆಯುರ್ವೇದಿಕ್ ಸೋಪ್
Return one item per input title, in the same order, with the English title copied exactly.`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { english: { type: 'string' }, kannada: { type: 'string' } },
        required: ['english', 'kannada'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
};

export function translatorConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY?.trim();
}

let client: Anthropic | undefined;

// English title -> Kannada, for whatever Claude returned. Callers validate each
// pair (productNameRules.validKannadaName) before saving anything.
export async function translateProductNames(names: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!names.length || !translatorConfigured()) return out;
  client ??= new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    // A safety-classifier decline is retried on a fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: JSON.stringify({ titles: names }) }],
  });
  if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return out;
  const text = response.content.flatMap(block => (block.type === 'text' ? [block.text] : [])).join('');
  let items: { english?: unknown; kannada?: unknown }[] = [];
  try {
    items = (JSON.parse(text) as { items?: typeof items }).items ?? [];
  } catch {
    return out;
  }
  items.forEach((item, index) => {
    // Trust the echoed title; fall back to position when it was altered.
    const english = typeof item.english === 'string' && names.includes(item.english) ? item.english : names[index];
    if (english && typeof item.kannada === 'string') out.set(english, item.kannada.trim());
  });
  return out;
}
