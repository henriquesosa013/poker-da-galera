# Instruções de build — Poker da Galera

## Pré-requisitos

- Node.js 24 (ou 22.18 em diante; testado com Node 24) e npm.
- MongoDB só para contas e modo Ranqueada. Sem ele, o jogo compila e roda no modo Casual.

## Instalação das dependências

```bash
npm install
```

No Render, o comando de build é `npm install --include=dev && npm run build`, porque o Vite e o plugin
React estão em `devDependencies` e são necessários para compilar.

## Ambiente

- `PORT` (opcional): porta do servidor em produção. Padrão 3001. O Render define essa variável sozinho.
- `CLIENT_ORIGIN` (opcional): só necessário se o front-end for servido de outra origem que não o próprio servidor.

- `MONGODB_URI` (opcional): endereço do MongoDB. No computador fica no arquivo `.env` (modelo em `.env.example`), que não vai para o GitHub; no Render, no painel do serviço.
- `MEMORY_DB=1` (só desenvolvimento): contas em memória, sem banco. Recusada com `NODE_ENV=production`.

## Build

```bash
npm run build
```

Compila o cliente (`client/`) para `dist/` com o Vite. O servidor não precisa de compilação.

## Verificação do build

1. `npm run build` termina com `built in ...` e sem erros (um aviso de bundle acima de 500 kB é esperado e não afeta o uso).
2. `dist/index.html` existe.
3. Subir `npm start` e abrir `http://localhost:3001/health`, que deve responder `{"ok":true,"rooms":0}`.
4. Abrir `http://localhost:3001/sala/ABC123` entrega o app (o roteamento é feito no cliente).

## Desenvolvimento local

```bash
npm run dev
```

Sobe o servidor (porta 3001) e o Vite (porta 5173) juntos; abra `http://localhost:5173`.

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| `vite: command not found` no Render | dependências de desenvolvimento não instaladas | usar `npm install --include=dev` no build |
| Página em branco ao abrir `/sala/CODIGO` direto | `dist/` não existe | rodar `npm run build` antes de `npm start` |
| Cliente não conecta em `npm run dev` | servidor da porta 3001 não está rodando | usar `npm run dev` (sobe os dois) |
| Aviso de contas fora do ar | `MONGODB_URI` errada ou IP não liberado no Atlas | conferir o endereço e a lista de IPs em Network Access |
| Porta em uso | outro processo na 3001 ou 5173 | definir `PORT` ou encerrar o outro processo |
| Fontes arredondadas não aparecem | sem acesso à internet para o Google Fonts | o jogo funciona com fonte arredondada do sistema como alternativa |
