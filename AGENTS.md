<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Regras de Deploy, Git e Supabase
- **Git / Push:** NÃO faça `git commit` nem `git push` automaticamente após cada alteração. Só suba alterações para o Git quando o usuário pedir explicitamente.
- **Supabase:** Você tem liberdade para aplicar alterações e migrações diretamente no Supabase quando necessário.

## Autonomia, Execução e Confirmações
- **Sempre faça o recomendado:** Após o usuário pedir algo, **NÃO fique perguntando** para confirmar decisões técnicas, melhorias óbvias ou próximos passos de implementação. Execute diretamente a melhor opção recomendada e entregue pronto.
- **Exceção para situações realmente sérias:** Só pare para pedir confirmação quando houver risco grave, destrutivo ou irreversível (ex.: perda de dados em produção, remoção definitiva de informações, alteração crítica de segurança/contrato/faturamento). Nesses casos, destaque o aviso de forma bem chamativa usando emojis vermelhos (`🚨🔴🛑`).
