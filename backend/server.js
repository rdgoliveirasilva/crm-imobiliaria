/* =========================================================
   SERVIDOR EXPRESS — CRM SR Lançamentos
   ========================================================= */

// 🔑 Força o Node a operar em UTC (deve ser a PRIMEIRA linha executável)
process.env.TZ = 'UTC';

// 🔑 dotenv precisa vir ANTES de qualquer require que use process.env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');

require('./config/cloudinary');

const { inicializarSchema } = require('./config/db');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    const t = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    console.log(`[${t}] ${req.method} ${req.url}`);
    next();
});

/* =========================================================
   ROTAS
   ⚠️ Ordem importa: rotas específicas ANTES das genéricas
   ========================================================= */

// Auth
app.use('/api', require('./routes/auth'));

// Empreendimentos (admin + corretor) — ANTES dos routers genéricos
const {
    routerAdmin: empreendimentosAdmin,
    routerCorretor: empreendimentosCorretor
} = require('./routes/empreendimentos');

app.use('/api/admin/empreendimentos', empreendimentosAdmin);
app.use('/api/corretor/empreendimentos', empreendimentosCorretor);


// Admin (genérico — vem depois pra não engolir as rotas específicas)
app.use('/api/admin/whatsapp', require('./routes/whatsapp')());
app.use('/api/admin', require('./routes/admin'));

// Corretor (genérico — vem depois)
app.use('/api/corretor/abordagens', require('./routes/abordagens'));
app.use('/api/corretor', require('./routes/corretor'));

/* =========================================================
   HEALTH CHECK
   ========================================================= */

app.get('/api/health', (req, res) => {
    res.json({ ok: true, hora: new Date().toISOString() });
});

app.get('/api/debug-tz', (req, res) => {
    res.json({
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        agora_iso: new Date().toISOString(),
        agora_local: new Date().toString(),
        offset_minutos: new Date().getTimezoneOffset()
    });
});

/* =========================================================
   FRONTEND ESTÁTICO
   ========================================================= */

const frontendPath = path.join(__dirname, '..', 'frontend');
require('./services/adminPages').registerAdminPages(app, frontendPath);
app.use(express.static(frontendPath));

app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendPath, 'index.html'));
});

/* =========================================================
   ERROR HANDLER
   ========================================================= */

app.use((err, req, res, next) => {
    console.error('[ERRO]', err);
    res.status(500).json({ erro: 'Erro interno do servidor.' });
});

/* =========================================================
   START
   ========================================================= */

const PORT = process.env.PORT || 3000;

async function iniciar() {
    try {
        await inicializarSchema();

        app.listen(PORT, () => {
            const tzAtual = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const offset = new Date().getTimezoneOffset();

            console.log('');
            console.log('═══════════════════════════════════════════════');
            console.log(`  🚀 CRM SR Lançamentos rodando!`);
            console.log(`  → Servidor:  http://localhost:${PORT}`);
            console.log(`  → Timezone:  ${tzAtual} (offset ${offset}min)`);
            console.log(`  → Agora:     ${new Date().toISOString()}`);
            console.log('═══════════════════════════════════════════════');
            console.log('');
        });

    } catch (err) {
        console.error('❌ Erro ao iniciar:', err);
        process.exit(1);
    }
}

iniciar();