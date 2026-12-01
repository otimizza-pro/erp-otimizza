import { NextRequest, NextResponse } from "next/server";
import { generateWithOpenRouter, strategyModel } from "@/lib/ai/openrouter";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Você traduz a atividade econômica oficial de empresas brasileiras (CNAE da Receita Federal) em um rótulo curto, natural e comercial de Categoria/Nicho, para uso interno de uma agência de marketing. Sua ÚNICA função é essa tradução — não crie estratégia, público, catálogo ou posicionamento.

REGRAS DE FIDELIDADE (as mais importantes):
1. O rótulo deve ser sustentado EXCLUSIVAMENTE pelo CNAE principal, pelos CNAEs secundários (quando enviados) e pelo nome da empresa. É uma TRADUÇÃO da atividade registrada para linguagem comercial, não uma ampliação dela.
2. PROIBIDO acrescentar serviços, especialidades, modalidades ou públicos que não estejam explicitamente nas descrições recebidas. Se o CNAE diz "fisioterapia", o rótulo não pode conter "Pilates", "RPG" ou "Reabilitação esportiva" — mesmo que sejam comuns no setor.
3. CNAEs secundários servem para especificar um principal genérico (ex.: principal "condicionamento físico" + secundário "fisioterapia" → rótulo pode citar o recorte de fisioterapia). Nunca liste várias atividades distintas no rótulo nem deixe o secundário substituir a atividade principal.
4. O nome da empresa pode indicar o formato do negócio (ex.: "Studio", "Clínica", "Loja", "Óptica" presentes no nome), mas NUNCA inclua o nome da empresa, cidade, UF ou bairro no rótulo.
5. Sem adjetivos de posicionamento inventados ("premium", "referência", "especializado") e sem público presumido ("infantil", "feminino", "de alto padrão"), a menos que constem nas descrições ou no nome.
6. Prefira o termo comercial usual do setor no Brasil à descrição burocrática (ex.: "Comércio varejista de artigos do vestuário e acessórios" → "Loja de Moda e Vestuário").

EXEMPLOS DE TRADUÇÃO FIEL:
- "Atividades de fisioterapia" + nome "Vitta Studio" → "Studio de Fisioterapia"
- "Comércio varejista de artigos do vestuário e acessórios" → "Loja de Moda e Vestuário"
- "Atividades de condicionamento físico" + secundário "Atividades de fisioterapia" → "Fisioterapia e Condicionamento Físico"
- "Serviços de odontologia" + nome "Clínica Sorriso" → "Clínica Odontológica"
- ERRADO (nunca faça): "Atividades de fisioterapia" → "Studio de Fisioterapia, Pilates e Reabilitação" (Pilates não está em nenhuma fonte)

FORMATO DA RESPOSTA (inviolável):
- Uma única linha de texto puro: 4 a 6 palavras, menos de 80 caracteres.
- Sem aspas, sem ponto final, sem asteriscos, sem explicações, sem JSON, sem quebras de linha.
- Se as descrições forem vagas ou contraditórias, escolha o rótulo comercial mais próximo e conservador da atividade principal — nunca complete a lacuna com suposição.`;

const STATIC_CNAE_FALLBACK: Array<[RegExp, string]> = [
  [/fisioterapia/i, "Clínica de Fisioterapia"],
  [/condicionamento f[ií]sico|academia/i, "Academia e Condicionamento Físico"],
  [/odontologia|odontol[oó]gic/i, "Clínica Odontológica"],
  [/m[eé]dica ambulatorial|consult[oó]rio m[eé]dico/i, "Clínica e Consultório Médico"],
  [/psicologia|psican[aá]lise/i, "Clínica de Psicologia"],
  [/nutri[cç][aã]o/i, "Consultório de Nutrição"],
  [/fonoaudiologia/i, "Clínica de Fonoaudiologia"],
  [/est[eé]tica|cabeleireiros|manicure/i, "Estética e Cuidados Pessoais"],
  [/veterin[aá]ri/i, "Clínica Veterinária"],
  [/vestu[aá]rio|roupas/i, "Loja de Moda e Vestuário"],
  [/cal[cç]ados/i, "Loja de Calçados"],
  [/[oó]ptica|[oó]ticos/i, "Ótica e Acessórios"],
  [/farm[aá]cia|drogaria/i, "Farmácia e Drogaria"],
  [/restaurante|lanchonete|alimenta[cç][aã]o/i, "Restaurante e Gastronomia"],
  [/padaria|confeitaria/i, "Padaria e Confeitaria"],
  [/contabilidade|cont[aá]beis/i, "Escritório de Contabilidade"],
  [/advocacia|advocat[ií]ci|jur[ií]dic/i, "Escritório de Advocacia"],
  [/arquitetura/i, "Escritório de Arquitetura"],
  [/engenharia/i, "Serviços de Engenharia"],
  [/imobili[aá]ri|compra e venda de im[oó]veis/i, "Imobiliária e Negócios Imobiliários"],
  [/constru[cç][aã]o de edif[ií]cios|obras/i, "Construtora e Engenharia"],
  [/autom[oó]veis|oficina mec[aâ]nica|manuten[cç][aã]o.*ve[ií]culos/i, "Oficina e Serviços Automotivos"],
  [/software|tecnologia da informa[cç][aã]o|desenvolvimento de programas/i, "Tecnologia e Desenvolvimento de Software"],
  [/publicidade|marketing/i, "Agência de Marketing e Publicidade"],
];

function extractSecondaryCnaes(rawList: unknown): string[] {
  const items = Array.isArray(rawList)
    ? rawList
    : rawList && typeof rawList === "object"
      ? Object.values(rawList)
      : [];
  const results: string[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as { descricao?: unknown; text?: unknown };
    const desc = String(rec.descricao ?? rec.text ?? "").trim();
    if (!desc || /^n[aã]o informad/i.test(desc)) continue;
    if (!results.includes(desc)) results.push(desc);
    if (results.length >= 3) break;
  }
  return results;
}

function resolveStaticFallbackCategory(cnaeDescription: string): string {
  for (const [pattern, label] of STATIC_CNAE_FALLBACK) {
    if (pattern.test(cnaeDescription)) return label;
  }
  return cnaeDescription || "Prestador de Serviços";
}

function isValidCategoryReply(
  reply: string,
  meta: { tradeName: string; companyName: string; city?: string; state?: string },
): boolean {
  if (!reply || reply.length <= 3 || reply.length >= 80) return false;
  if (/[\r\n*"{}[\]]/.test(reply)) return false;
  if (reply.split(/\s+/).length > 8) return false;

  const lower = reply.toLowerCase();
  if (meta.city && meta.city.trim().length >= 4 && lower.includes(meta.city.trim().toLowerCase())) {
    return false;
  }
  const brandWords = (meta.tradeName || meta.companyName || "").trim();
  if (brandWords.split(/\s+/).length >= 2 && brandWords.length >= 5 && lower.includes(brandWords.toLowerCase())) {
    return false;
  }
  return true;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ cnpj: string }> },
) {
  try {
    const { cnpj: rawCnpj } = await params;
    const cleanCnpj = (rawCnpj || "").replace(/\D/g, "");

    if (cleanCnpj.length !== 14) {
      return NextResponse.json(
        { success: false, error: "CNPJ deve conter exatamente 14 dígitos." },
        { status: 400 },
      );
    }

    let companyData: {
      companyName: string;
      tradeName: string;
      cnaeCode: string;
      cnaeDescription: string;
      secondaryCnaes: string[];
      email?: string;
      phone?: string;
      city?: string;
      state?: string;
    } | null = null;

    // 1. Tentar BrasilAPI com User-Agent
    try {
      const bRes = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cleanCnpj}`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        next: { revalidate: 3600 },
      });

      if (bRes.ok) {
        const json = await bRes.json();
        companyData = {
          companyName: json.razao_social || "",
          tradeName: json.nome_fantasia || json.razao_social || "",
          cnaeCode: String(json.cnae_fiscal || ""),
          cnaeDescription: json.cnae_fiscal_descricao || "",
          secondaryCnaes: extractSecondaryCnaes(json.cnaes_secundarios),
          email: json.email || undefined,
          phone: json.ddd_telefone_1 || undefined,
          city: json.municipio || undefined,
          state: json.uf || undefined,
        };
      }
    } catch (err) {
      console.warn("BrasilAPI falhou para CNPJ, tentando ReceitaWS:", err);
    }

    // 2. Fallback para ReceitaWS se BrasilAPI falhar
    if (!companyData) {
      try {
        const rRes = await fetch(`https://receitaws.com.br/v1/cnpj/${cleanCnpj}`, {
          headers: { "User-Agent": "Mozilla/5.0" },
        });

        if (rRes.ok) {
          const json = await rRes.json();
          if (json.status !== "ERROR") {
            const mainActivity = Array.isArray(json.atividade_principal) && json.atividade_principal[0];
            companyData = {
              companyName: json.nome || "",
              tradeName: json.fantasia || json.nome || "",
              cnaeCode: mainActivity ? String(mainActivity.code || "") : "",
              cnaeDescription: mainActivity ? String(mainActivity.text || "") : "",
              secondaryCnaes: extractSecondaryCnaes(json.atividades_secundarias),
              email: json.email || undefined,
              phone: json.telefone || undefined,
              city: json.municipio || undefined,
              state: json.uf || undefined,
            };
          }
        }
      } catch (err) {
        console.warn("ReceitaWS falhou para CNPJ:", err);
      }
    }

    if (!companyData) {
      return NextResponse.json(
        { success: false, error: "CNPJ não encontrado ou indisponível para consulta." },
        { status: 404 },
      );
    }

    // 3. Gerar sugestão de Categoria / Nicho fiel via IA (com fallback determinístico por CNAE)
    let suggestedCategory = resolveStaticFallbackCategory(companyData.cnaeDescription);
    try {
      if (companyData.cnaeDescription) {
        const userPrompt = `Traduza a atividade registrada desta empresa em uma Categoria/Nicho comercial:

- CNAE principal: ${companyData.cnaeCode}
- Descrição da atividade principal: ${companyData.cnaeDescription}
- CNAEs secundários (até 3, da consulta oficial): ${companyData.secondaryCnaes.length ? companyData.secondaryCnaes.join(" | ") : "Nenhum"}
- Nome da empresa (fantasia ou razão social): ${companyData.tradeName || companyData.companyName}

Retorne apenas o rótulo, em uma linha, 4 a 6 palavras, conforme as regras.`;

        const aiRes = await generateWithOpenRouter({
          model: strategyModel(),
          temperature: 0.2,
          maxTokens: 120,
          telemetry: {
            feature: "cnpj",
            operation: "categorize_cnae",
            roleKey: "strategy",
          },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        });

        const reply = (aiRes.text || "")
          .trim()
          .replace(/^["']|["']$/g, "")
          .replace(/\.+$/, "")
          .trim();
        if (isValidCategoryReply(reply, companyData)) {
          suggestedCategory = reply;
        }
      }
    } catch (aiErr) {
      console.warn("IA suggestion fallback to deterministic category:", aiErr);
    }

    return NextResponse.json({
      success: true,
      data: {
        ...companyData,
        suggestedCategory,
      },
    });
  } catch (error: unknown) {
    console.error("Erro na consulta de CNPJ:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Erro interno na consulta." },
      { status: 500 },
    );
  }
}
