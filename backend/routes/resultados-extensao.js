/* Montado após autenticar/apenasCorretor em routes/corretor.js. */
const express = require('express');
const { pool } = require('../config/db');
const router = express.Router();

router.post('/resultados', async (req, res) => {
    const { lead_id, lista_id, resultado, idempotency_key } = req.body || {};
    const corretorId = req.usuario.id;
    const validUuid = typeof idempotency_key === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotency_key);
    if (!Number.isSafeInteger(lead_id) || lead_id <= 0 || !Number.isSafeInteger(lista_id) || lista_id <= 0 || !validUuid || !['mensagem_enviada', 'telefone_invalido'].includes(resultado)) {
        return res.status(400).json({ erro: 'Dados inválidos.' });
    }
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`extensao:${corretorId}:${idempotency_key.toLowerCase()}`]);
        const previous = await client.query('SELECT lead_id, lista_id, resultado, status_final FROM extensao_resultados WHERE corretor_id=$1 AND idempotency_key=$2', [corretorId, idempotency_key]);
        if (previous.rows.length) {
            const row = previous.rows[0];
            if (row.lead_id !== lead_id || row.lista_id !== lista_id || row.resultado !== resultado) {
                await client.query('ROLLBACK');
                return res.status(409).json({ erro: 'Identificador já utilizado para outro resultado.' });
            }
            await client.query('COMMIT');
            return res.json({ ok: true, status: row.status_final, repeticao: true });
        }
        const lead = await client.query(`SELECT l.id, l.status FROM leads l
            JOIN listas li ON li.id=l.lista_id
            WHERE l.id=$1 AND l.lista_id=$2 AND l.corretor_id=$3 AND li.inativa_manual=FALSE
              AND EXISTS (SELECT 1 FROM lista_corretores lc WHERE lc.lista_id=li.id AND lc.corretor_id=$3)
            FOR UPDATE OF l`, [lead_id, lista_id, corretorId]);
        if (!lead.rows.length || lead.rows[0].status !== 'novo') {
            await client.query('ROLLBACK');
            return res.status(409).json({ erro: 'Contato não está mais elegível nesta carteira.' });
        }
        const statusFinal = resultado === 'mensagem_enviada' ? 'qualificado' : 'descartado';
        await client.query('UPDATE leads SET status=$1, resultado=$2, decidido_em=NOW() WHERE id=$3', [statusFinal, resultado, lead_id]);
        await client.query('INSERT INTO historico (lead_id, corretor_id, acao, observacao) VALUES ($1,$2,$3,$4)', [lead_id, corretorId, resultado, '']);
        if (statusFinal === 'qualificado') {
            await client.query('UPDATE abordagens_corretor SET proxima_saudacao=proxima_saudacao+1 WHERE corretor_id=$1 AND lista_id=$2', [corretorId, lista_id]);
        }
        await client.query('INSERT INTO extensao_resultados (corretor_id,idempotency_key,lead_id,lista_id,resultado,status_final) VALUES ($1,$2,$3,$4,$5,$6)', [corretorId, idempotency_key, lead_id, lista_id, resultado, statusFinal]);
        await client.query('COMMIT');
        return res.json({ ok: true, status: statusFinal, repeticao: false });
    } catch (error) {
        if (client) { try { await client.query('ROLLBACK'); } catch {} }
        console.error('[extensao/resultados] falha ao registrar resultado');
        return res.status(500).json({ erro: 'Não foi possível registrar o resultado.' });
    } finally {
        if (client) client.release();
    }
});
module.exports = router;

