# Prompt — Gestor de Negócios para Loja de Celulares e Notebooks (Micro SaaS)

> Copie tudo abaixo da linha e cole no Claude Code, Lovable, Bolt, Cursor ou na ferramenta que você usar para gerar o sistema.
> Dica: peça uma fase por vez (Fase 1, depois Fase 2...) para o resultado sair mais limpo.

---

## CONTEXTO

Você é um engenheiro de software sênior e designer de produto. Crie do zero um **micro SaaS multiempresa (multi-tenant)** chamado **"GestorPro"** (nome provisório) para lojas que compram e vendem **celulares, tablets e notebooks novos e seminovos** (ex.: iPhone, Samsung, MacBook).

O sistema começa sendo usado pela minha loja, mas desde o primeiro dia deve estar pronto para eu vender para outros lojistas cobrando **mensalidade**. Cada loja vê **somente os seus dados**.

Princípios: **simples, rápido, profissional, mobile-first** (o lojista usa muito pelo celular no balcão), em **português do Brasil**, moeda **R$**, datas **DD/MM/AAAA**.

---

## STACK TÉCNICA

- **Frontend/Backend:** Next.js 15 (App Router) + TypeScript
- **UI:** Tailwind CSS + shadcn/ui + ícones lucide-react; tema claro/escuro
- **Banco e autenticação:** Supabase (PostgreSQL + Auth + Storage), com **Row Level Security (RLS)** isolando os dados por `loja_id`
- **Validação:** Zod + React Hook Form
- **PDF:** @react-pdf/renderer (recibos, termos e relatórios)
- **Pagamentos da mensalidade:** Asaas ou Mercado Pago (Pix, boleto e cartão recorrente); deixar a integração isolada em um módulo para trocar depois por Stripe
- **Backup:** Google Drive API (OAuth) + exportação local
- **Deploy:** Vercel + Supabase
- Código organizado, tipado, com seeds de exemplo e README explicando como rodar e publicar.

---

## MÓDULOS

### 1. Autenticação e lojas (multi-tenant)
- Cadastro de loja: nome fantasia, razão social, CNPJ/CPF, endereço, telefone/WhatsApp, e-mail, **logo** (aparece nos recibos).
- Login por e-mail/senha e "esqueci minha senha".
- Usuários por loja com perfis: **Dono** (acesso total), **Vendedor** (não vê custos/lucro nem configurações).
- Toda tabela tem `loja_id`; RLS obrigatório.

### 2. Clientes
Campos: nome completo, CPF (com validação de dígito e máscara), RG, data de nascimento, telefone/WhatsApp, e-mail, endereço com **busca automática por CEP (ViaCEP)**, observações, foto do documento (opcional, upload).
- Busca rápida por nome, CPF ou telefone.
- Ficha do cliente mostra **histórico completo**: tudo que ele vendeu para a loja e tudo que comprou, com recibos.
- Impedir CPF duplicado na mesma loja.
- Consentimento LGPD (checkbox registrado com data).

### 3. Entrada de mercadoria (compra / troca / consignação)
Formulário rápido, no layout abaixo:

```
ENTRADA DE MERCADORIA 📱💻
Tipo do aparelho: Celular | Tablet | Notebook | Outro
MODELO / GB / COR:   (ex.: iPhone 13 Pro / 256GB / Grafite)
BATERIA (%):
Nº DE SÉRIE:
IMEI 1:              (validação de 15 dígitos com algoritmo de Luhn)
IMEI 2:              (opcional, para dual chip)
GRADE:               A+ | A | B | C (com legenda do que cada uma significa)
GARANTIA:            (ex.: 90 dias / Apple até DD/MM/AAAA / sem garantia)
ACESSÓRIOS:          caixa, cabo, fonte, capa...

CLIENTE 👤 (fornecedor)
NOME COMPLETO:       (buscar cliente existente ou cadastrar na hora)
CPF:

DATA:                (padrão = hoje)
VALOR PAGO (custo):
PREÇO DE VENDA SUGERIDO:
FORMA DE PAGAMENTO:  Pix | Dinheiro | Transferência | Abatido em troca
ORIGEM:              Compra | Troca | Consignação
OBS:
FOTOS:               até 6 fotos do aparelho (frente, verso, tela ligada, defeitos)
```

Regras:
- Bloquear entrada com **IMEI ou número de série já em estoque**; se o IMEI já passou pela loja antes, mostrar o histórico.
- Checklist rápido de verificação: iCloud/Conta Google desvinculada, Face ID/Touch ID, câmeras, tela, som, carregamento, sinal. Salvo junto com a entrada.
- Campo "Consulta de restrição feita?" (sim/não + data) com link para consulta pública de IMEI bloqueado (Anatel / Celular Seguro).
- Gerar automaticamente o PDF **"Termo de Compra e Declaração de Procedência"**: o vendedor declara que é o legítimo dono, que o aparelho não tem origem ilícita e autoriza a venda. Inclui dados do cliente, do aparelho, valor, data, local, e campos de assinatura. **Isso protege a loja juridicamente.**
- Gerar um código interno (ex.: `EST-000123`) e uma **etiqueta com QR Code** para imprimir e colar no aparelho.

### 4. Estoque
- Lista com filtros: status (**Em estoque, Reservado, Em manutenção, Vendido, Devolvido**), tipo, modelo, grade, faixa de preço, dias parado em estoque.
- Mostrar custo, preço de venda e **margem** (somente para Dono).
- Alerta de aparelhos parados há mais de X dias (configurável).
- Busca instantânea por modelo, IMEI, série ou código.

### 5. Saída / venda
```
SAÍDA / VENDA 🧾
Aparelho:            (buscar por IMEI, série, código ou modelo — só itens em estoque)
Cliente comprador:   (buscar ou cadastrar na hora)
DATA:
VALOR DE VENDA:
DESCONTO:
FORMA DE PAGAMENTO:  Pix | Dinheiro | Débito | Crédito (nº de parcelas) | Misto
APARELHO NA TROCA:   (opcional — abre uma entrada de mercadoria vinculada e abate o valor)
GARANTIA DA LOJA:    (padrão configurável, ex.: 90 dias) → calcula data de vencimento
OBS:
```
- Ao confirmar: aparelho muda para **Vendido**, registra lucro da venda e gera o **Recibo em PDF** automaticamente.
- Botões: **Baixar PDF**, **Imprimir**, **Enviar no WhatsApp** (link `wa.me` com mensagem e link do recibo) e **Enviar por e-mail**.
- Permitir cancelar/estornar venda (com motivo), voltando o aparelho ao estoque. Nada é apagado, tudo fica no histórico.

### 6. Recibo de venda em PDF (A4 e versão para impressora térmica 80mm)
Conteúdo:
- Cabeçalho com **logo, nome, CNPJ, endereço e contato da loja**
- Número do recibo sequencial por loja (ex.: `REC-2026-00045`) e data/hora
- **Dados do cliente:** nome completo, CPF, telefone, endereço
- **Dados do aparelho:** modelo, capacidade, cor, **número de série**, **IMEI**, grade, saúde da bateria, acessórios
- Valor, desconto, forma de pagamento, parcelas, aparelho recebido na troca (se houver)
- **Termo de garantia:** prazo, data de vencimento e o que a garantia cobre/não cobre (texto editável nas configurações)
- Campos de assinatura do cliente e da loja
- **QR Code de autenticidade** que abre uma página pública mostrando que o recibo é verdadeiro (sem expor dados sensíveis)
- Rodapé: "Documento gerado por GestorPro"

### 7. Garantias e pós-venda
- Lista de garantias ativas e vencendo nos próximos 7/30 dias.
- Abrir **chamado de garantia/assistência** vinculado ao recibo: defeito relatado, status (Aberto, Em análise, Em reparo, Resolvido, Trocado, Devolvido), custo do reparo.

### 8. Financeiro simples
- Dashboard: vendas do dia/semana/mês, faturamento, **lucro bruto**, ticket médio, quantidade em estoque e **valor investido em estoque**, aparelhos mais vendidos, gráfico mensal.
- Lançamento de despesas (aluguel, peças, marketing) para ver lucro líquido do mês.
- Relatórios em PDF e CSV/Excel por período.

### 9. Backup e arquivo de longo prazo (muito importante)
- **Backup automático diário** no **Google Drive** da loja (conectar via OAuth nas configurações), numa pasta `GestorPro/Backups/AAAA-MM`.
- **Exportação manual** a qualquer momento: botão "Baixar backup completo" gerando um `.zip` com:
  - `dados.json` (completo, para restaurar no sistema)
  - planilhas `.csv`/`.xlsx` de clientes, entradas, vendas, estoque e garantias (abre em Excel)
  - todos os recibos e termos em PDF
- **Restaurar backup** a partir do `.json` (somente Dono, com confirmação).
- **Livro de registro para impressão:** gerar um PDF mensal/anual com todas as entradas e saídas (data, cliente, CPF, aparelho, IMEI, série, valor) em formato de tabela, próprio para imprimir e **arquivar fisicamente por anos** (útil em fiscalização ou ocorrência policial).
- Mostrar nas configurações a data do último backup e alerta se passar de 7 dias sem backup.

### 10. Auditoria e segurança
- Log de ações: quem criou, editou, vendeu, cancelou e quando.
- Exclusão sempre lógica (soft delete).
- Senhas e tokens nunca no frontend; variáveis de ambiente documentadas.

### 11. Assinatura (o SaaS)
- Planos sugeridos:
  - **Teste grátis:** 14 dias, tudo liberado
  - **Básico:** R$ 49,90/mês — 1 usuário, até 100 aparelhos/mês
  - **Profissional:** R$ 89,90/mês — 3 usuários, ilimitado, backup automático no Drive, WhatsApp
  - **Rede:** R$ 149,90/mês — várias lojas/filiais, usuários ilimitados
- Cobrança recorrente via Asaas/Mercado Pago com webhook: ao atrasar o pagamento, a loja entra em **modo somente leitura** (consegue ver e exportar os dados, mas não cria novos registros) — nunca bloquear o acesso aos dados dela.
- **Painel do administrador (eu, dono do SaaS):** lista de lojas, plano, status de pagamento, data de cadastro, MRR (receita mensal), opção de dar desconto ou estender teste.
- Landing page simples de vendas com planos, benefícios e botão "Testar grátis".

### 12. Configurações da loja
- Dados e logo da loja, garantia padrão, texto do termo de garantia, texto do termo de compra, legenda das grades, dias para alerta de estoque parado, numeração inicial dos recibos, usuários, conexão com Google Drive, plano e faturas.

---

## DESIGN

- Visual limpo e moderno: fundo claro, cor primária azul-escuro ou verde-petróleo, cartões com cantos arredondados, boa tipografia (Inter).
- Menu lateral no desktop e barra inferior no celular: **Início, Entrada, Venda, Estoque, Clientes, Mais**.
- Botões grandes de ação rápida na tela inicial: **"+ Entrada"** e **"+ Venda"**.
- Máscaras automáticas (CPF, telefone, CEP, R$), atalhos de teclado e foco automático nos campos para cadastrar em menos de 1 minuto.
- Estados vazios amigáveis, mensagens de sucesso/erro claras, confirmação antes de ações irreversíveis.

---

## ENTREGA EM FASES

1. **Fase 1 (MVP):** auth + loja, clientes, entrada de mercadoria, estoque, venda, recibo PDF, termo de compra, backup manual (.zip) e livro de registro para impressão.
2. **Fase 2:** dashboard financeiro, garantias/assistência, despesas, etiquetas QR, envio por WhatsApp, auditoria.
3. **Fase 3:** backup automático no Google Drive, multiusuário com perfis, QR de autenticidade do recibo.
4. **Fase 4 (SaaS):** planos, cobrança recorrente, modo somente leitura, painel administrador, landing page.

Ao final de cada fase: liste o que foi feito, como testar, e as variáveis de ambiente necessárias. Escreva testes para as regras críticas (validação de CPF/IMEI, bloqueio de IMEI duplicado, cálculo de lucro e garantia, isolamento entre lojas).

Comece pela **Fase 1**: primeiro mostre o esquema do banco de dados (tabelas, campos e políticas RLS) e a estrutura de pastas, depois implemente.
