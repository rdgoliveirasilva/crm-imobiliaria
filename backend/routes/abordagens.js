const express = require('express');
const { pool } = require('../config/db');
const { autenticar, apenasCorretor } = require('../middlewares/auth');
const router = express.Router();
router.use(autenticar, apenasCorretor);
const padrao = 'Olá {nome}, tudo bem? Sou {corretor} da {empresa}. Vi que você demonstrou interesse em "{interesse}". Podemos conversar?';
const followPadrao = 'Olá {nome}, tudo bem? Aqui é {corretor}, da {empresa}. Gostaria de retomar nossa conversa sobre {interesse}. Podemos conversar?';
async function carteira(id, corretor) {
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    const result = await pool.query(`SELECT li.id, li.nome, li.mensagem_whatsapp FROM listas li
        WHERE li.id=$1 AND NOT li.inativa_manual AND EXISTS
        (SELECT 1 FROM lista_corretores lc WHERE lc.lista_id=li.id AND lc.corretor_id=$2)`, [id, corretor]);
    return result.rows[0] || null;
}
function mensagens(body) {
    if (!body || !Array.isArray(body.saudacoes) || body.saudacoes.length > 3 ||
        body.saudacoes.some(v => typeof v !== 'string' || v.length > 4000) ||
        typeof body.follow_up !== 'string' || body.follow_up.length > 4000) return null;
    const saudacoes = body.saudacoes.map(v => v.trim()).filter(Boolean);
    if (!saudacoes.length) return null;
    return { saudacoes, follow_up: body.follow_up.trim() };
}
router.get('/:id', async (req,res) => {
    try {
        const lista = await carteira(Number(req.params.id), req.usuario.id);
        if (!lista) return res.status(404).json({erro:'Carteira não encontrada.'});
        const result = await pool.query('SELECT saudacoes, follow_up FROM abordagens_corretor WHERE corretor_id=$1 AND lista_id=$2', [req.usuario.id, lista.id]);
        const config = result.rows[0];
        res.json({carteira:lista.nome, saudacoes:config?.saudacoes?.length ? config.saudacoes : [lista.mensagem_whatsapp?.trim() || padrao], follow_up:config?.follow_up || followPadrao});
    } catch(e) { console.error('[abordagens]',e.message); res.status(500).json({erro:'Não foi possível carregar as abordagens.'}); }
});
router.put('/:id', async (req,res) => {
    const config = mensagens(req.body);
    if (!config) return res.status(400).json({erro:'Informe de uma a três saudações de até 4.000 caracteres.'});
    try {
        const lista = await carteira(Number(req.params.id), req.usuario.id);
        if (!lista) return res.status(404).json({erro:'Carteira não encontrada.'});
        await pool.query(`INSERT INTO abordagens_corretor(corretor_id,lista_id,saudacoes,follow_up,proxima_saudacao)
          VALUES($1,$2,$3::jsonb,$4,0) ON CONFLICT(corretor_id,lista_id) DO UPDATE SET
          saudacoes=EXCLUDED.saudacoes, follow_up=EXCLUDED.follow_up, proxima_saudacao=0`,
          [req.usuario.id,lista.id,JSON.stringify(config.saudacoes),config.follow_up]);
        res.json({ok:true});
    } catch(e) { console.error('[abordagens]',e.message); res.status(500).json({erro:'Não foi possível salvar as abordagens.'}); }
});
router.post('/:id/proxima', async (req,res) => {
    if (!['saudacao','follow_up'].includes(req.body?.tipo)) return res.status(400).json({erro:'Tipo de abordagem inválido.'});
    try {
        const lista = await carteira(Number(req.params.id), req.usuario.id);
        if (!lista) return res.status(404).json({erro:'Carteira não encontrada.'});
        if (req.body.tipo === 'follow_up') {
            const r = await pool.query('SELECT follow_up FROM abordagens_corretor WHERE corretor_id=$1 AND lista_id=$2', [req.usuario.id,lista.id]);
            return res.json({mensagem:r.rows[0]?.follow_up || followPadrao});
        }
        const r = await pool.query(`INSERT INTO abordagens_corretor(corretor_id,lista_id,saudacoes,proxima_saudacao)
          VALUES($1,$2,$3::jsonb,1) ON CONFLICT(corretor_id,lista_id) DO UPDATE
          SET proxima_saudacao=abordagens_corretor.proxima_saudacao+1
          RETURNING saudacoes, proxima_saudacao`, [req.usuario.id,lista.id,JSON.stringify([lista.mensagem_whatsapp?.trim() || padrao])]);
        const row=r.rows[0], opcoes=row.saudacoes.length ? row.saudacoes : [lista.mensagem_whatsapp?.trim() || padrao];
        res.json({mensagem:opcoes[(row.proxima_saudacao-1)%opcoes.length]});
    } catch(e) { console.error('[abordagens]',e.message); res.status(500).json({erro:'Não foi possível preparar a mensagem.'}); }
});
module.exports = router;
