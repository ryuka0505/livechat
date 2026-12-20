import OpenAI from 'openai';
import { env } from '../config/env.js';

let openai = null;
if (env.openai.apiKey) {
  openai = new OpenAI({ apiKey: env.openai.apiKey });
}

export async function classifyIntent(message, intents) {
  if (!openai || !intents.length) return null;

  const intentList = intents
    .map((i) => `- ${i.tag}: ${i.keywords.join(', ')}`)
    .join('\n');

  const prompt = `Klasifikasikan pesan customer ke salah satu intent berikut.
Jawab HANYA dengan nama tag intent, atau "unknown" jika tidak ada yang cocok.

Daftar intent:
${intentList}

Pesan: "${message}"
Jawaban:`;

  try {
    const res = await openai.chat.completions.create({
      model: env.openai.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      max_tokens: 20,
    });
    const answer = res.choices[0].message.content.trim().toLowerCase();
    if (answer === 'unknown') return null;
    return intents.find((i) => i.tag.toLowerCase() === answer) || null;
  } catch (err) {
    console.error('[classifyIntent]', err.message);
    return null;
  }
}

export async function generalResponse(message, history = [], tenant = null) {
  if (!openai) return null;

  // Menggunakan aiSystemPrompt dari database jika ada, 
  // jika kosong pakai default yang netral (CS Umum).
  const defaultPrompt = `Kamu adalah customer service untuk "${tenant?.name || 'toko online'}".
Bersikap ramah, sopan, dan profesional.
Gunakan bahasa Indonesia yang baik dan benar.
Panggil customer dengan sebutan "Kak" atau nama mereka.
Jawab dengan singkat, jelas, dan informatif.
JANGAN mengarang informasi spesifik (harga, stok, alamat) jika tidak yakin.
Jika tidak yakin atau pertanyaan di luar pengetahuanmu, balas HANYA dengan: __HANDOVER__`;

  const systemPrompt = tenant?.aiSystemPrompt || defaultPrompt;

  try {
    const res = await openai.chat.completions.create({
      model: tenant?.aiModel || env.openai.model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.slice(-5).map((m) => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.content,
        })),
        { role: 'user', content: message },
      ],
      // Gunakan settingan dari tenant jika ada
      temperature: tenant?.aiTemperature ?? 0.3,
      max_tokens: tenant?.aiMaxTokens ?? 200,
    });

    const reply = res.choices[0].message.content.trim();
    if (reply === '__HANDOVER__' || reply.includes('__HANDOVER__')) return null;
    return reply;
  } catch (err) {
    console.error('[generalResponse]', err.message);
    return null;
  }
}