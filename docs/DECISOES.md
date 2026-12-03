# Decisões técnicas

Registro curto das decisões que afetam a arquitetura. Novas decisões entram no fim.

## D1 — React + Vite (SPA) em vez de Next.js
App pessoal atrás de login, sem necessidade de SEO ou renderização no servidor. SPA é mais simples de manter e hospedar.

## D2 — Supabase como backend
PostgreSQL relacional (essencial para conexões entre áreas), autenticação, armazenamento de arquivos, Realtime e RLS. Open source, sem aprisionamento. Conexão real adiada para uma etapa guiada.

## D3 — Modelo híbrido de dados
Entidades centrais compartilhadas (`tasks` com `area`, `events`, `habits`…) + tabelas específicas quando cada página for especificada. Evita duplicação (uma tabela por página) e evita perda de integridade (tabela genérica única).

## D4 — “Atrasado” é derivado
Calculado a partir do prazo. Impede estados contraditórios e dispensa rotinas noturnas.

## D5 — Adaptador de dados com modo local temporário
A interface fala com um contrato (`DataAdapter`). Enquanto o Supabase não é conectado, um adaptador local permite desenvolver e testar. Não é solução definitiva: há aviso permanente na interface e os exemplos de demonstração nunca vão para a nuvem.

## D6 — Online-first, sem edição offline
Definido pela usuária. O service worker guarda só a estrutura do app; dados vêm sempre do servidor.

## D7 — Aparência por tokens em camadas
Padrão → global → página → rascunho. Camadas guardam apenas diferenças. Alterações globais nunca apagam exceções sem confirmação.

## D8 — Cores de pilares independentes da paleta
Grupo próprio de tokens; paletas prontas não os incluem.

## D9 — Pilar e status em formas visuais diferentes
Pilar: faixa/ponto/contorno. Status: selo preenchido com ícone e texto (Atrasado sólido).

## D10 — Somente tema claro
Definido pela usuária na aprovação visual. A estrutura de tokens permite paletas alternativas no futuro.

## D11 — Cinco pilares
Profissional foi removido na aprovação visual: Finanças, Estudos, Espiritualidade, Saúde, Beleza.

## D12 — Fontes hospedadas no app
Via Fontsource, carregadas sob demanda. Sem dependência de serviços externos.

## D13 — Cofre com criptografia no dispositivo (futuro)
Senha-mestra → derivação de chave (Argon2id/PBKDF2) → AES-GCM via WebCrypto. Servidor guarda só conteúdo cifrado. Nenhuma senha é aceita antes disso.

## D14 — Rotas geradas a partir do menu
`config/navigation.ts` é a fonte única; páginas provisórias são geradas automaticamente e substituídas quando especificadas.
