# CompraFácil 60+

Plataforma acessível de compras de supermercado para pessoas **60+**, conectando clientes (aplicativo Android) a múltiplos mercados locais (**1:N**) pelo **Firebase (plano gratuito Spark)**.

## Arquitetura

| Projeto | Pasta | Tecnologia | Quem usa |
|---|---|---|---|
| Aplicativo Android | `apps/mobile` | React Native + Expo SDK 58 + TypeScript | Cliente 60+ |
| Painel & Landing Page | `apps/web` | React + Vite + Tailwind + TypeScript | Supermercados |
| Tipos e regras comuns | `packages/shared` | TypeScript | Ambos |

```text
apps/mobile      App Android (escolha do mercado, catálogo, foto da lista, carrinho, pedidos, perfil)
apps/web         Landing Page, Login/Cadastro de mercados, Home, Pedidos, Produtos e Perfil
packages/shared  Fases do pedido, horários por dia, código de 4 dígitos, validações, formatação
firestore.rules  Regras de segurança e isolamento por mercado (1:N)
firebase.json    Firebase Hosting (com cabeçalhos de segurança) + Firestore
```

## Funcionalidades

### Aplicativo Android (60+)
- **UX acessível:** fontes grandes (22–30 px), alto contraste, botões ≥ 64 dp, navegação simples em 3 abas (**Produtos**, **Carrinho**, **Pedidos**) + ícone de **Perfil** e seta para **Trocar de mercado**.
- **Sem senha ou cartão:** login anônimo automático persistido no aparelho; pagamento somente na entrega (produtos + frete).
- **Escolha do mercado:** exibe apenas mercados ativos e dentro do horário de funcionamento configurado.
- **Pedido por catálogo ou foto:** o cliente pode escolher produtos por categoria (incluindo *Frios*, *Mercearia*, etc.) ou enviar uma **foto da lista de compras**.
- **Endereços e dados persistentes:** nome (apenas letras), telefone (apenas números) e múltiplos endereços estruturados salvos no Firestore, editáveis no perfil.
- **Acompanhamento e código:** histórico completo de pedidos com busca, filtro por status, cancelamento antes da confirmação, botão **Pedir novamente** e código de entrega de 4 dígitos exibido após confirmação.

### Site (Painel do Supermercado)
- **Landing Page + Cadastro/Login:** página inicial explicativa com acesso para novos mercados se cadastrarem.
- **Home:** guia rápido de uso e resumo das 4 fases do pedido.
- **Pedidos:** recebimento em tempo real com aviso sonoro, contador na aba, filtro pelos 5 status (*Aguardando*, *Preparando*, *Enviado*, *Entregue*, *Cancelado*), busca por `#`, cliente ou produto, visualização da foto da lista, cancelamento em *Aguardando* ou *Preparando* e validação do código na entrega.
- **Produtos:** cadastro e edição (nome e preço obrigatórios, categoria, marca, código de barras, foto local comprimida em JPEG e botão de catálogo de exemplo).
- **Perfil:** edição de logo, nome social, endereço, contato, **horário individual por dia da semana**, switches para pausar o mercado ou manter aberto em feriados/plantão, aviso de alterações não salvas e exclusão de perfil em 2 etapas.

## Configuração e Testes

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com) (plano Spark), ative **Firestore** e **Authentication** (**Anônimo** e **E-mail/senha**).
2. Configure `.env` na raiz com as variáveis `VITE_FIREBASE_*` e `EXPO_PUBLIC_FIREBASE_*`.
3. Instale as dependências e publique as regras:
   ```powershell
   npm install
   npx firebase-tools login
   npx firebase-tools use --add
   npx firebase-tools deploy --only firestore:rules
   ```
4. **Testes e validações:**
   ```powershell
   npm test
   npm run typecheck
   npm run build:web
   ```
5. **Rodar localmente:** `npm run web` (site) e `cd apps/mobile && npx expo start -c --tunnel` (app).
6. **Publicar site:** `npm run deploy:web`
7. **Gerar `.apk` Android:** `cd apps/mobile && npx eas-cli build -p android --profile preview`

## Licença

Projeto privado e proprietário — todos os direitos reservados. Uso, cópia ou distribuição não autorizados são proibidos.
