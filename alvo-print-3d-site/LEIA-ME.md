# Alvo Print 3D — site com criação de peças 3D por IA (Meshy)

O cliente carrega uma fotografia → a Meshy AI cria o modelo 3D → o site guarda o **STL** → o cliente vê a peça em 360° e carrega em **SOLICITAR ESTA PEÇA** → abre o **WhatsApp +351 966 381 796** com a mensagem pronta (dados, medidas, material, cor, quantidade, link do modelo 3D, link do STL e fotografia original).

## O que está nesta pasta

```
public/                 ← o site (HTML, CSS e JS normais)
  index.html            página principal
  style.css             estilos
  app.js                criador 3D, orçamento, menu
  assistant.js          assistente "Filo"
  whatsapp.js           mensagens e número do WhatsApp
  modelo.html           página para ver um modelo (link que vai no WhatsApp)
  privacidade.html      política de privacidade
netlify/functions/      ← 3 funções seguras (a chave Meshy só existe aqui)
  generate.mjs          envia a foto para a Meshy
  status.mjs            acompanha o progresso e guarda GLB + STL
  file.mjs              entrega os ficheiros (STL, GLB, foto)
netlify/lib/            lógica partilhada
netlify.toml            configuração do Netlify (sem compilação)
package.json            só uma dependência: @netlify/blobs
tests/                  testes automáticos
```

**Não há compilação.** O Netlify serve a pasta `public` e instala um único pacote para as funções. Os ficheiros ficam guardados no **Netlify Blobs**, que já vem incluído no Netlify. Não precisa de Supabase nem de outra conta.

## Publicar (≈10 minutos)

### 1. GitHub
1. Em https://github.com/new crie um repositório novo, por exemplo `alvo-print-3d-site` (pode ser privado).
2. Carregue em **uploading an existing file** e arraste **todo o conteúdo desta pasta** (as pastas `public`, `netlify`, `tests` e os ficheiros `netlify.toml`, `package.json`, `.gitignore`, `LEIA-ME.md`).
3. **Commit changes**.

### 2. Netlify
1. https://app.netlify.com → **Add new project → Import an existing project → GitHub** → escolha `alvo-print-3d-site`.
2. Não altere nada nas definições de compilação: o `netlify.toml` já trata de tudo. Carregue em **Deploy**.

### 3. A chave da Meshy (obrigatório)
1. No projeto do Netlify: **Project configuration → Environment variables → Add a variable**.
2. Key: `MESHY_API_KEY` · Value: a sua chave (`msy_…`) → **Create variable**.
3. Em **Deploys → Trigger deploy → Deploy project**, publique de novo para a chave ficar ativa.

> A chave fica apenas no servidor do Netlify. Nunca a coloque nos ficheiros do site nem no GitHub.

### 4. Testar
Abra o site, vá a **Criar com IA**, carregue uma fotografia e siga até ao botão do WhatsApp. Uma geração gasta créditos Meshy.

### 5. Domínio (opcional)
Netlify → **Domain management → Add a domain** e siga as instruções DNS. O HTTPS é automático.

## Definições opcionais (variáveis de ambiente)

| Variável | Por omissão | Para quê |
|---|---|---|
| `LIMITE_POR_VISITANTE` | `3` | Criações por pessoa por dia (protege os créditos) |
| `LIMITE_DIARIO_TOTAL` | `30` | Criações no site inteiro por dia |
| `MESHY_COM_TEXTURA` | `nao` | `sim` = modelo com cores (gasta mais créditos; para impressão não é preciso) |
| `MESHY_POLIGONOS` | `100000` | Detalhe da malha (100–300 000). Mais = mais detalhe e ficheiros maiores |
| `MESHY_MODELO` | `latest` | Modelo de IA da Meshy |

Depois de mudar uma variável, faça **Trigger deploy**.

## Notas
- **Tamanho do STL:** a Meshy entrega STL com no máximo 150 mm no lado maior. A escala final é ajustada na preparação da impressão.
- **Ficheiros:** a Meshy apaga os seus ficheiros ao fim de cerca de 3 dias. O site guarda cópias próprias, por isso os links enviados para o WhatsApp continuam a funcionar.
- **Mudar o número de WhatsApp:** edite a linha `WHATSAPP` no início de `public/whatsapp.js`.
- **Testes:** `npm install && npm test`.
