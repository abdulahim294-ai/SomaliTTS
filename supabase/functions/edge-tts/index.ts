import { createSupabaseContext } from "npm:@supabase/server";
import { EdgeTTS } from "npm:node-edge-tts@1.2.12";

const allowedVoices: Record<string, string> = {
  "so-SO-MuuseNeural":"so-SO","so-SO-UbaxNeural":"so-SO",
  "ar-AE-FatimaNeural":"ar-AE","ar-AE-HamdanNeural":"ar-AE","ar-BH-LailaNeural":"ar-BH","ar-BH-AliNeural":"ar-BH",
  "ar-DZ-AminaNeural":"ar-DZ","ar-DZ-IsmaelNeural":"ar-DZ","ar-EG-SalmaNeural":"ar-EG","ar-EG-ShakirNeural":"ar-EG",
  "ar-IQ-RanaNeural":"ar-IQ","ar-IQ-BasselNeural":"ar-IQ","ar-JO-SanaNeural":"ar-JO","ar-JO-TaimNeural":"ar-JO",
  "ar-KW-NouraNeural":"ar-KW","ar-KW-FahedNeural":"ar-KW","ar-LB-LaylaNeural":"ar-LB","ar-LB-RamiNeural":"ar-LB",
  "ar-LY-ImanNeural":"ar-LY","ar-LY-OmarNeural":"ar-LY","ar-MA-MounaNeural":"ar-MA","ar-MA-JamalNeural":"ar-MA",
  "ar-OM-AyshaNeural":"ar-OM","ar-OM-AbdullahNeural":"ar-OM","ar-QA-AmalNeural":"ar-QA","ar-QA-MoazNeural":"ar-QA",
  "ar-SA-ZariyahNeural":"ar-SA","ar-SA-HamedNeural":"ar-SA","ar-SY-AmanyNeural":"ar-SY","ar-SY-LaithNeural":"ar-SY",
  "ar-TN-ReemNeural":"ar-TN","ar-TN-HediNeural":"ar-TN","ar-YE-MaryamNeural":"ar-YE","ar-YE-SalehNeural":"ar-YE",
  "en-US-GuyNeural":"en-US","en-US-AriaNeural":"en-US","en-GB-RyanNeural":"en-GB","en-GB-SoniaNeural":"en-GB",
  "sw-KE-RafikiNeural":"sw-KE","sw-KE-ZuriNeural":"sw-KE","fr-FR-HenriNeural":"fr-FR","fr-FR-DeniseNeural":"fr-FR",
  "tr-TR-AhmetNeural":"tr-TR","tr-TR-EmelNeural":"tr-TR","hi-IN-MadhurNeural":"hi-IN","hi-IN-SwaraNeural":"hi-IN",
  "ur-PK-AsadNeural":"ur-PK","ur-PK-UzmaNeural":"ur-PK","id-ID-ArdiNeural":"id-ID","id-ID-GadisNeural":"id-ID",
  "es-ES-AlvaroNeural":"es-ES","es-ES-ElviraNeural":"es-ES","de-DE-ConradNeural":"de-DE","de-DE-KatjaNeural":"de-DE",
  "pt-BR-AntonioNeural":"pt-BR","pt-BR-FranciscaNeural":"pt-BR","ja-JP-KeitaNeural":"ja-JP","ja-JP-NanamiNeural":"ja-JP",
  "ko-KR-InJoonNeural":"ko-KR","ko-KR-SunHiNeural":"ko-KR","zh-CN-YunxiNeural":"zh-CN","zh-CN-XiaoxiaoNeural":"zh-CN",
  "am-ET-AmehaNeural":"am-ET","am-ET-MekdesNeural":"am-ET"
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function splitText(text: string, limit = 3000): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    let cut = rest.lastIndexOf(" ", limit);
    if (cut < Math.floor(limit * 0.55)) cut = limit;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

async function synthesizeChunk(text: string, voice: string, lang: string, rate: number, pitch: number, volume: number): Promise<Uint8Array> {
  const tts = new EdgeTTS({
    voice,
    lang,\n    rate: rate === 0 ? "default" : `${rate > 0 ? "+" : ""}${rate}%`,\n    pitch: pitch === 0 ? "default" : `${pitch > 0 ? "+" : ""}${pitch}Hz`,\n    volume: volume === 0 ? "default" : `${volume > 0 ? "+" : ""}${volume}%`,
    outputFormat: "audio-24khz-96kbitrate-mono-mp3",
    timeout: 60000,
  });
  const audio: Uint8Array[] = [];
  for await (const part of tts.streamAudio(text)) {
    if (part instanceof Uint8Array) audio.push(new Uint8Array(part));
  }
  if (!audio.length) throw new Error("Microsoft Edge TTS لم يُرجع بيانات صوتية.");
  const size = audio.reduce((n, item) => n + item.length, 0);
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const item of audio) { merged.set(item, offset); offset += item.length; }
  return merged;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return Response.json({ error: { message: "Use POST." } }, { status: 405, headers: cors });

  const { data: ctx, error: authError } = await createSupabaseContext(req, { auth: "user" });
  if (authError || !ctx?.userClaims?.id) {
    return Response.json({ error: { message: "يلزم تسجيل الدخول إلى مكتبتك الخاصة." } }, { status: 401, headers: cors });
  }

  try {
    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const voice = typeof body.voice === "string" ? body.voice : "";\n    const lang = allowedVoices[voice];\n    const rate = Math.max(-40, Math.min(40, Number(body.rate) || 0));\n    const pitch = Math.max(-20, Math.min(20, Number(body.pitch) || 0));\n    const volume = Math.max(-50, Math.min(20, Number(body.volume) || 0));
    if (!text || text.length > 12000) throw new Error("النص يجب ألا يتجاوز 12,000 حرف.");
    if (!lang) throw new Error("معرّف الصوت غير مسموح.");

    const parts: Uint8Array[] = [];
    for (const chunk of splitText(text)) {
      parts.push(await synthesizeChunk(chunk, voice, lang, rate, pitch, volume));
    }
    const total = parts.reduce((n, part) => n + part.length, 0);
    const output = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) { output.set(part, offset); offset += part.length; }

    return new Response(output, {
      status: 200,
      headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("edge-tts synthesis failed", error);
    return Response.json({
      error: { message: error instanceof Error ? error.message : "تعذر توليد الصوت." },
    }, { status: 502, headers: cors });
  }
});
