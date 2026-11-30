---
name: erp-editorial-strategy
description: >-
  Método oficial do ERP para estruturar ou revisar a Linha Editorial completa de um cliente
  (Direção, Captação, 5 Pilares Editoriais, Ângulos Psicológicos do Catálogo e Árvore Temática Macro -> Micro).
  Acione sempre que criar, expandir ou auditar a linha editorial, árvore de assuntos ou estratégia de conteúdo de um cliente.
---

# Criação de Linha Editorial Estratégica (SistemaERP)

Esta skill padroniza a construção de Linhas Editoriais de alta conversão no ERP, garantindo alinhamento entre **psicologia de atenção**, **realidade operacional de captação** e **arquitetura do Estúdio Criativo**.

## 1. Fontes Obrigatórias do Sistema
Antes de propor qualquer texto, pilar ou tema:
1. **DNA & Catálogo do Cliente:** ler `client_identities`, `client_audiences` e `client_catalog_items` (`src/lib/ai/client-context.ts`).
2. **Catálogo de Pilares & 61 Ângulos Psicológicos:** consultar `DEFAULT_EDITORIAL_PILLARS` e `EDITORIAL_ANGLES_CATALOG` em `src/modules/clients/editorial-angles-catalog.ts`.
3. **Mecanismos de Atenção (Captura & Sustentação):** consultar `COMMUNICATION_ATTENTION_MECHANISMS` e `VISUAL_ATTENTION_MECHANISMS` em `src/modules/headlines/attention-mechanisms.ts`.

## 2. Regras Inegociáveis de Veracidade e Captação
- **Zero invenção factual:** nunca inventar anos de mercado, garantias em números não informados, prazos fechados em dias, preços ou materiais/serviços que o cliente não executa.
- **Respeitar `capture_profile`:**
  - Se `videoSources` incluir `SEM_VIDEO` ou não houver porta-voz gravando, priorizar formatos `Carrossel` e `Post estático` (ou B-roll mudo sem apresentador), nunca roteiros dependentes de pessoa falando para a câmera.
  - Se `archiveLevel === "BAIXO"`, habilitar/prever apoio de aprimoramento visual ou `allowAiImages: true` quando autorizado pelo gestor.

## 3. Estrutura dos 5 Pilares Editoriais e Ângulos do Catálogo (NÃO misturar com tema do cliente)
Utilizar os **5 Pilares Editoriais** (`30% / 30% / 20% / 10% / 10%`). Dentro de `client_editorial_lines`, **nunca escrever temas específicos do negócio no campo `theme`**. O campo `theme` deve ser exatamente o `angle.name` puro do `EDITORIAL_ANGLES_CATALOG`, com `catalog_angle_key = angle.key`, `objective = angle.description`, `journey_stage = angle.journeyStage` e formatos filtrados por `getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile)`:
1. **Atração (`ATRACAO` · `TOP` · 30%):** ex. `Mito vs. Verdade`, `O Erro Silencioso`, `Expectativa vs. Realidade`, `Sinais de Alerta (Red Flags)`, `O Custo de Não Agir`, `Jeito Comum × Jeito Estratégico` (`at_*`).
2. **Educação e Autoridade (`AUTORIDADE` · `MIDDLE` · 30%):** ex. `Passo a Passo / Tutorial`, `Checklist / Guia de Bolso`, `Comparativo de Opções (A vs. B)`, `Critérios para Escolher Bem`, `Anatomia de uma Entrega` (`au_*`).
3. **Conexão e Marca (`CONEXAO` · `MIDDLE` · 20%):** ex. `Bastidor Real / Diário de Rotina`, `Manifesto / Princípios da Marca` (`co_*`).
4. **Prova Social e Quebra de Objeção (`PROVA_SOCIAL` · `BOTTOM` · 10%):** ex. `FAQ Real do Atendimento`, `Para Quem NÃO É (Filtro Honesto)` (`ps_*`, evitando `ps_depoimento_video` se `SEM_VIDEO`).
5. **Conversão e Oferta (`CONVERSAO` · `BOTTOM` · 10%):** ex. `Vitrine Direta (Dor → Solução → CTA)`, `Convite para Diagnóstico / Avaliação`, `Último Empurrão para Indecisos` (`cv_*`).

> Os **temas reais da empresa** (ambientes, produtos, diferenciais locais) ficam exclusivamente na **Árvore Temática (`client_macro_topics` -> `client_micro_topics`)**. Na hora de criar pautas, o Estúdio cruza `Pilar + Ângulo do Catálogo + Macro/Micro Assunto`.

## 4. Árvore Temática (Assuntos Macro -> Micro Assuntos)
- **Cobertura completa de ofertas e ambientes:** nunca deixar um Macro Assunto vago com apenas 2 ou 3 exemplos genéricos quando o cliente atende múltiplos ambientes, especialidades ou segmentos (ex.: residencial completo -> cozinha, quarto/closet, banheiro/lavabo, sala/painel, área gourmet, lavanderia, home office; comercial -> escritório, consultório/clínica, loja/expositores, recepção).
- **Psicologia em cada Micro Assunto:** cada `client_micro_topics` deve estar ligado a um `target_audience_id`, a um `journey_stage` (`DISCOVERY`, `PROBLEM`, `CONSIDERATION`, `DECISION`, `RETENTION`) e explicitar na descrição qual **alavanca psicológica** trabalha (medo de prejuízo/atraso, desejo de resultado, atrito de escolha, comparativo de valor ou prova prática).

## 5. Critérios de Conclusão
1. DNA, Públicos e Catálogo consistentes com `client_identities` e `client_audience_catalog_items`.
2. Pilares somando 100%, linhas editoriais com `catalog_angle_key` válido e formatos compatíveis com `capture_profile`.
3. Árvore Macro -> Micro cobrindo todos os ambientes/serviços reais com jornada e psicologia definidas.
