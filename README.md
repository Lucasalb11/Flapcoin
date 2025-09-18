# 🐦 FLAPCOIN - FlapBird Telegram Mini App

**Jogue FlapBird e ganhe XLM real!** 

Um jogo Telegram Mini App integrado com a rede Stellar para recompensas em XLM.

## 🎮 Features

- **Jogo FlapBird** com física realista
- **Sistema de multiplicadores** até 10x
- **Recompensas em XLM** via Stellar Network
- **Telegram Mini App** nativo
- **Sistema de apostas** de 1-10 XLM
- **Leaderboard global**
- **Sistema de referral**

## 🚀 Quick Start

### 1. Clone o repositório
```bash
git clone https://github.com/Lucasalb11/Flapcoin.git
cd Flapcoin
```

### 2. Configure as variáveis de ambiente
```bash
# Copie o arquivo de exemplo
cp config/environment.example .env

# Edite o arquivo .env com seus tokens
nano .env
```

### 3. Configure o Bot do Telegram

1. **Crie um bot no Telegram:**
   - Acesse [@BotFather](https://t.me/BotFather)
   - Digite `/newbot`
   - Escolha um nome para seu bot
   - Escolha um username (deve terminar com "bot")
   - **Guarde o token** que será fornecido

2. **Configure o Mini App:**
   - Digite `/newapp` no BotFather
   - Selecione seu bot
   - Preencha as informações do app
   - **URL do app:** `https://seu-dominio.com` (use ngrok para desenvolvimento)

3. **Adicione o token no .env:**
   ```env
   TELEGRAM_BOT_TOKEN=1234567890:SEU_TOKEN_AQUI
   GAME_URL=https://seu-dominio.com
   ```

### 4. Configure a Stellar Network

1. **Crie uma conta Stellar:**
   - Acesse [Stellar Laboratory](https://laboratory.stellar.org/)
   - Gere um keypair para testnet
   - **Guarde as chaves com segurança!**

2. **Adicione no .env:**
   ```env
   GAME_MASTER_SECRET_KEY=sua_secret_key_stellar
   GAME_MASTER_PUBLIC_KEY=sua_public_key_stellar
   ```

### 5. Instale as dependências
```bash
# Cliente React
cd client
npm install

# Bot Telegram
cd ../bot
npm install

# Servidor Backend
cd ../server
npm install
```

### 6. Execute em desenvolvimento
```bash
# Cliente (React)
cd client
npm start

# Bot (em outro terminal)
cd bot
npm run dev

# Servidor (em outro terminal)
cd server
npm run dev
```

## 📱 Como Testar

### Desenvolvimento Local com ngrok

1. **Instale o ngrok:**
```bash
npm install -g ngrok
```

2. **Exponha seu localhost:**
```bash
ngrok http 3000
```

3. **Configure a URL no BotFather:**
   - Use a URL fornecida pelo ngrok
   - Exemplo: `https://abc123.ngrok.io`

4. **Teste no Telegram:**
   - Acesse seu bot
   - Clique no botão do Mini App

## 🏗️ Estrutura do Projeto

```
Flapcoin/
├── client/          # React Mini App
├── bot/             # Telegram Bot
├── server/          # Backend API
├── contracts/       # Soroban Smart Contracts
├── config/          # Configurações
├── docs/            # Documentação
└── scripts/         # Scripts de deploy
```

## 🔐 Segurança

- ✅ Tokens sensíveis no `.env` (ignorado pelo git)
- ✅ Validação de inputs
- ✅ Rate limiting
- ✅ Chaves Stellar criptografadas
- ✅ Webhook com secret

## 🚀 Deploy

### Produção
```bash
npm run build
npm run deploy
```

### Testnet Stellar
```bash
npm run deploy:testnet
```

### Mainnet Stellar
```bash
npm run deploy:mainnet
```

## 🤝 Contribuição

1. Fork o repositório
2. Crie uma branch (`git checkout -b feature/nova-feature`)
3. Commit suas mudanças (`git commit -m 'Add nova feature'`)
4. Push para a branch (`git push origin feature/nova-feature`)
5. Abra um Pull Request

## 📄 Licença

MIT License - veja [LICENSE](LICENSE) para detalhes.

## 📞 Suporte

- 🐛 **Issues:** [GitHub Issues](https://github.com/Lucasalb11/Flapcoin/issues)
- 💬 **Telegram:** [@flapbird_support](https://t.me/flapbird_support)
- 📧 **Email:** support@flapcoin.app

---

**Feito com ❤️ pela equipe FlapCoin**