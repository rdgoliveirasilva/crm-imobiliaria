CREATE TABLE IF NOT EXISTS abordagens_corretor (
    corretor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    lista_id INTEGER NOT NULL REFERENCES listas(id) ON DELETE CASCADE,
    saudacoes JSONB NOT NULL DEFAULT '[]'::jsonb,
    follow_up TEXT NOT NULL DEFAULT '',
    proxima_saudacao INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (corretor_id, lista_id)
);
