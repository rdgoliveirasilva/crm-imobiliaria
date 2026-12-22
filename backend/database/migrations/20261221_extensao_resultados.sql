-- Executar pela infraestrutura de migrações do CRM antes de habilitar a rota.
CREATE TABLE IF NOT EXISTS extensao_resultados (
    corretor_id INTEGER NOT NULL,
    idempotency_key UUID NOT NULL,
    lead_id INTEGER NOT NULL,
    lista_id INTEGER NOT NULL,
    resultado TEXT NOT NULL CHECK (resultado IN ('mensagem_enviada', 'telefone_invalido')),
    status_final TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (corretor_id, idempotency_key)
);

