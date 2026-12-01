# Guia Estratégico de Conteúdo — Otimizza ERP (Referência para Prompts)

> Este documento consolida a metodologia oficial de **Estratégia Editorial, Headlines, Estúdio Criativo e Conteúdo** do ERP da Otimizza, já alinhada às entidades e regras reais do sistema.

---

## 1. Camada Estratégica Transversal (Base da Marca)

Antes de gerar qualquer headline, roteiro, carrossel ou legenda, toda peça herda a identidade real do cliente no sistema (`client_identities`, `clients`, `client_audiences`, `client_catalog_items`):

- **Direção e Posicionamento:** `value_proposition` (proposta de valor), `core_promise` (promessa central), `cycle_objective` (objetivo do ciclo atual: alcance, autoridade, leads, venda direta ou retenção), `brand_defends` (bandeira que a marca defende) e `brand_criticizes` (práticas do mercado que ela critica).
- **Voz e Estilo (Encarnar, nunca descrever):**
  - `voice_matrix` (**É / Não É**): os itens **"É"** definem a postura; os **"Não É"** são fronteiras proibidas de estilo.
  - `tone_sliders` (réguas 1–5): `technicalVsAccessible`, `directVsNarrative`, `seriousVsHumorous`, `provocativeVsDiplomatic`.
  - Vocabulário: `mandatory_terms` (usar com naturalidade) e `forbidden_words` (proibição absoluta, inclusive variações).
- **Verdade e Regulação (Invioláveis):**
  - `regulatory_restrictions` registradas vencem qualquer regra criativa.
  - Na ausência de texto específico, vale o `business_sector`: `SAUDE` (sem promessa de cura/resultado garantido, sem diagnóstico à distância, sem antes/depois apelativo), `COMERCIO` (sem preço/garantia inventados), `SERVICOS` (sem prazo ou resultado não sustentado).
  - **Proibição de alucinação:** nunca inventar provas sociais, estatísticas, casos de clientes, preços, condições comerciais, garantias ou serviços fora do catálogo (`catalogItems`).
- **Perfil de Captação (`capture_profile` — Filtro de Viabilidade):**
  - Define o que o cliente realmente consegue produzir (`videoSources`, `videoStyles`, `photoAssets`, `archiveLevel`, `featuredPeople`, `recordingCadence`).
  - Se o cliente não grava vídeo (`SEM_VIDEO`) ou tem acervo visual baixo, a execução deve priorizar formatos realmente viáveis (carrosséis tipográficos e de opinião, prints/bastidores escritos, áudio + b-roll quando permitido, storytelling em texto) — nunca sugerir gravações impossíveis.

---

## 2. Árvore Editorial & Função do Conteúdo

A estratégia de pauta cruza **Para quê** (Pilar) + **Como** (Ângulo) + **Sobre o quê** (Macro/Micro) + **Onde** (Formato):

1. **Pilares de Função (`editorialPillars` + `weight_percent`):**
   - **Atração (`TOP` / `DISCOVERY`–`PROBLEM`):** alcance, mitos do mercado, erros silenciosos, verdades incômodas.
   - **Educação e Autoridade (`MIDDLE` / `PROBLEM`–`CONSIDERATION`):** análises, mecânica do problema, tutoriais, bastidores técnicos.
   - **Conexão e Marca (`MIDDLE`/`AFTER_SALE`):** bandeira da marca (`brand_defends`/`brand_criticizes`), rotina real, valores, histórias reais.
   - **Prova Social e Quebra de Objeção (`BOTTOM` / `CONSIDERATION`–`DECISION`):** respostas a objeções registradas, dúvidas frequentes, bastidores de entrega, provas reais existentes no contexto.
   - **Conversão e Oferta (`BOTTOM` / `DECISION`):** apresentação clara da oferta do catálogo, critérios de decisão, comparativos honestos e convite direto ao próximo passo (CTA).
2. **Assuntos Macro e Micro (`macroTopics` → `microTopics`):**
   - **Macro:** territórios temáticos ligados às ofertas do catálogo.
   - **Micro:** recortes específicos (dúvidas reais, objeções, situações concretas) com `description` e `journey_stage` próprio. Toda execução deve servir à promessa e ao estágio de jornada do recorte escolhido — nunca transformar descoberta em venda agressiva nem diluir conversão em curiosidade solta.
3. **Camada Sazonal (`hookType` / `hookLabel`):**
   - Datas comemorativas, notícias e tendências (`moment_openness`) entram apenas como **gancho** para cumprir um Pilar e um Ângulo existentes — nunca substituem a estratégia e nunca autorizam inventar promoção/participação não confirmada.

---

## 3. Mecanismos de Atenção e Ganchos no Feed

O cérebro no piloto automático ignora o que parece óbvio, genérico ou "copy de manual de marketing". Os ganchos de abertura (primeira frase, capa ou primeiros 3 segundos) atuam por **3 alavancas principais**, mapeadas no sistema via `COMMUNICATION_ATTENTION_MECHANISMS`:

1. **Quebra de Expectativa / Quebra de Padrão / Contraste:**
   - Contraria um conselho repetido no mercado ou apresenta um ângulo técnico inesperado (`"Ué, achei que era o contrário..."`).
   - Ideal para **Atração** e **Opinião/Bandeira**. Nunca deve ser polêmica vazia ou contrariar o que a marca defende.
2. **Dor Específica / Identificação:**
   - Sai do rótulo genérico (`"Você sofre com dor?"`) e descreve a cena exata vivida no cotidiano (`"Aquela fisgada no joelho na hora de descer a escada..."`).
   - Ideal para **Prova, Quebra de Objeção** e **Conversão**. Usa literalmente a linguagem registrada em `pain_points`, `objections` e `customerLanguage`.
3. **Curiosidade Aberta (`Open Loop`) / Antecipação:**
   - Cria uma lacuna concreta de informação (um erro invisível, um critério, um bastidor real) sem entregar toda a resposta no título e sem fazer clickbait vazio.
   - **Regra obrigatória:** todo open loop aberto na headline/gancho precisa ser **honestamente resolvido** no desenvolvimento do conteúdo.

**Regras de combinação:**
- Não amontoar todos os gatilhos na mesma frase: 1 mecanismo dominante bem executado (ou no máximo 2 combinados, ex.: Dor Específica + Open Loop) gera muito mais retenção.
- Para peças visuais (**Capa de Reels, Carrossel, Estático, Anúncio**), o gancho verbal se alinha aos `VISUAL_ATTENTION_MECHANISMS` (hierarquia tipográfica, contraste cromático, espaço negativo, direcionamento).

---

## 4. Do Briefing (7 Perguntas) para a Execução (3 Blocos)

No ERP, o **Briefing da Peça** (`headline_brief` / `editorial_brief`) fecha as **7 definições estratégicas** antes de escrever uma linha da peça final:
1. **Para quem?** (`audience`, `speaker`, `voice`, `awareness`, `pain`, `desire`, `objection`)
2. **Para quê?** (`funnel`, `journey`, `goal`)
3. **Sobre o quê?** (`bigIdea`, `offer`, `macroTopic`, `microTopic`)
4. **Como?** (`angle`, `structures`, `triggers`, `tone`, `voice_matrix`, `tone_sliders`)
5. **Onde e em qual formato?** (`channel`, `placement`, `format`, `capture_profile`)
6. **Qual o recorte / limites?** (`maxCharacters`, `length`, `mandatory_terms`, `forbidden_words`, `regulatory_restrictions`, `evidence`)
7. **E depois?** (`cta`, `destination`)

Na **Etapa de Execução** (Headlines, Roteiros de Vídeo, Carrosséis, Posts Estáticos, Stories e Legendas), a peça se organiza sempre em **3 blocos fluidos**:
1. **Gancho (Capa / Primeira Frase / 0–3s):** nasce do recorte + mecanismo de atenção escolhido; no vídeo, precisa passar no **teste da leitura em voz alta** (naturalidade, fôlego real, sem cara de texto lido de teleprompter).
2. **Desenvolvimento (Corpo / Lâminas / Cenas / Legenda):** entrega a promessa do micro/bigIdea na linguagem exata do público, cumprindo o objetivo da etapa do funil sem pular passos lógicos nem usar listas secas artificiais. **Em REELS/Vídeo, o Desenvolvimento se especializa em duas partes com anatomia de 4 blocos (`Gancho 0–3s → Ponte 3–8s → Desenvolvimento → Fechamento + CTA`), onde a Ponte valida o gancho e contextualiza por que aquilo importa agora antes da entrega — e a produção ocorre em 2 etapas separadas por aprovação humana (Texto/Guia Corrido Puro → Decupagem Técnica).**
3. **Fechamento (CTA):** executa exatamente o `cta` e o `destination` definidos para a etapa da jornada (conversa/DM/salvamento no topo-meio; avaliação/orçamento/agendamento no fundo).

---

## 5. Divisão de Papéis entre os Prompts de Criação

Para evitar prompts inchados e vazamento de regras entre etapas:
1. **Gerar Headlines (`headlines/service`):** gera exclusivamente **4 candidatas de `headline` + `subheadline`** (respeitando `maxCharacters`, formato, estrutura/ângulo/gatilho e histórico de estilo/rejeições) — **não** escreve roteiro, lâminas nem legenda.
2. **Gerar Conteúdo Final (`ai/content/generate`):** a partir da headline escolhida + briefing fechado + `capture_profile`, escreve o material executável completo do formato (Roteiro de Reels, Lâminas de Carrossel, Texto da Arte Estática/Stories + Legenda).
3. **Direção Visual (`headlines/visual-prompt`):** traduz headline + formato + `visual_guidelines` + `VISUAL_ATTENTION_MECHANISMS` em direção de arte / prompt visual, sem reescrever a estratégia.
