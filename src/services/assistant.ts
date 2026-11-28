import { localExtract } from './ai';

/**
 * Client side of the farmer assistant.
 *
 * Online path: POST to the server proxy (VITE_AI_PROXY_URL, e.g. /api/ai) with
 * the last few messages plus a DATA block built from the farmer's own request
 * and quotes. The server validates the reply (no invented prices).
 *
 * Offline path: deterministic rules. The UI labels which path answered, and the
 * rules never state a price, vendor or booking status that is not in DATA.
 */

export type OperationId =
  | 'tillage' | 'sowing' | 'harvest' | 'spray' | 'thresh' | 'transport' | 'baling' | 'irrigation';

export interface AssistantTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantReply {
  reply: string;
  operation?: OperationId;
  acres?: number;
  requiredDate?: string;
  source: 'ai' | 'basic';
}

const PROXY_URL = import.meta.env.VITE_AI_PROXY_URL as string | undefined;

export const assistantOnline = () => Boolean(PROXY_URL);

const CATEGORY_TO_OPERATION: Record<string, OperationId> = {
  tractor: 'tillage', rotavator: 'tillage', cultivator: 'tillage', power_tiller: 'tillage',
  super_seeder: 'sowing', happy_seeder: 'sowing',
  combine_harvester: 'harvest', sprayer: 'spray', thresher: 'thresh',
};

const WORD_TO_OPERATION: [RegExp, OperationId][] = [
  [/jut|jot|जुत|जोत|plough|plow|till/i, 'tillage'],
  [/buw|bowa|बुव|बीज|sow|seed/i, 'sowing'],
  [/katai|kataai|कटाई|harvest|combine/i, 'harvest'],
  [/spray|chhidk|छिड़क|dawa|दवा/i, 'spray'],
  [/thresh|थ्रेश|dana nikal|दाना/i, 'thresh'],
  [/dhulai|ढुलाई|transport|trolley|ट्रॉली/i, 'transport'],
  [/parali|पराली|bale|baling|गांठ/i, 'baling'],
  [/sinchai|सिंचाई|pani|पानी|irrigat/i, 'irrigation'],
];

/** Local rule-based answer. Never mentions prices, vendors or status. */
export function basicReply(message: string): AssistantReply {
  const ex = localExtract(message).fields;
  let operation: OperationId | undefined = ex.categoryHint
    ? CATEGORY_TO_OPERATION[ex.categoryHint]
    : undefined;
  if (!operation) operation = WORD_TO_OPERATION.find(([re]) => re.test(message))?.[1];

  if (/status|booking.*(kya|kaha|kahan)|बुकिंग.*(स्थिति|कहां)/i.test(message)) {
    return {
      source: 'basic',
      reply: 'बुकिंग की स्थिति देखने के लिए "दाम देखें" वाले पेज पर जाएं। वहां आपकी रिक्वेस्ट और आए हुए दाम दिखते हैं।',
    };
  }
  if (operation && ex.landArea) {
    return {
      source: 'basic',
      operation,
      acres: ex.landArea,
      requiredDate: ex.requiredDate,
      reply: `ठीक है, ${ex.landArea} एकड़ का काम। नीचे बटन दबाकर आगे बढ़ें।`,
    };
  }
  if (operation) {
    return { source: 'basic', operation, reply: 'कितने एकड़ का काम है?' };
  }
  return {
    source: 'basic',
    reply: 'कौन सा काम करवाना है? जैसे: जुताई, बुवाई, कटाई, छिड़काव।',
  };
}

export async function askAssistant(turns: AssistantTurn[], context: string): Promise<AssistantReply> {
  const last = [...turns].reverse().find((t) => t.role === 'user')?.content ?? '';
  if (!PROXY_URL) return basicReply(last);

  try {
    const res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'chat', messages: turns.slice(-8), context }),
    });
    if (!res.ok) throw new Error(`proxy ${res.status}`);
    const data = (await res.json()) as Partial<AssistantReply>;
    if (typeof data.reply !== 'string' || !data.reply) throw new Error('empty');
    return {
      source: 'ai',
      reply: data.reply,
      operation: data.operation,
      acres: data.acres,
      requiredDate: data.requiredDate,
    };
  } catch {
    return basicReply(last);
  }
}
