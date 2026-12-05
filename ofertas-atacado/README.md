# Ofertas de Atacado

Comparador de preços de atacado de iPhones e acessórios. React + Tailwind CSS (Vite).

## Rodar

```bash
cd ofertas-atacado
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes do leitor de listas
npm run build      # gera a pasta dist/ para hospedar (Vercel, Netlify, GitHub Pages…)
SINGLE=1 npm run build   # gera um único dist/index.html, que abre direto no navegador
```

## Como funciona com o WhatsApp (sem risco de bloqueio)

- **Nada se conecta ao seu WhatsApp.** Não há robô, API não-oficial, leitura de grupos nem envio automático.
- **Importar:** você copia a mensagem do fornecedor no grupo e cola no app. O texto é lido só no seu navegador.
- **Botão de WhatsApp:** usa o link oficial `https://wa.me/<número>?text=...`, que só abre a conversa com a
  mensagem pronta. Quem aperta "enviar" é você, uma conversa por vez, como qualquer contato normal.
- **Botão Copiar:** copia modelo, capacidade, cor e preço (sem o nome do fornecedor) para colar ao cliente.

Dados ficam salvos no próprio aparelho (`localStorage`).

## Estrutura

- `src/parser.js`: lê as listas coladas (modelo, GB/TB, cor, preço, condição). Aceita linhas completas
  (`IPHONE 17 PRO MAX 256GB PRETO R$ 8.750`), formatos curtos (`17 pro max 256 preto/branco 8750`) e listas com
  título + linhas de cor que herdam o modelo e a capacidade.
- `src/App.jsx`: busca, filtros, ordenação, contador e destaque de "Melhor preço" (por modelo + capacidade).
- `src/components/`: card da oferta, importação e cadastro de fornecedores.
- `src/data.js`: dados fictícios para teste.
