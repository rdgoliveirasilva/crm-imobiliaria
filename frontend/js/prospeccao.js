/* =========================================================
   PROSPECCAO.JS — Tela de prospecção ativa
   Depende de: api-client.js, acoes.js
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {

    const $ = (id) => document.getElementById(id);

    /* =========================================================
       ESTADO
       ========================================================= */
    let leadAtual = null;
    let processando = false;
    let estatisticasRequest = 0;
    let toastTimer = null;
    let carteiraAtiva = null;
    let visaoGeral = !new URLSearchParams(window.location.search).has('lista');
    let minhasCarteiras = [];
    let agendamentoPendente = null;
    let leadsDaCarteiraAtual = [];
    let historyPage = 1, historyRequest = 0, historyTimer, leadRequest = 0;
    let agendamentosNotificados = {};
    let preparandoWhatsApp = false;

    const LS_CARTEIRA_ATIVA = 'sr_carteira_ativa';

    /* =========================================================
       ELEMENTOS
       ========================================================= */
    const headerUserName       = $('headerUserName');
    const headerCarteiraNome   = $('headerCarteiraNome');
    const progressCount        = $('progressCount');
    const progressFill         = $('progressFill');
    const statQualificadosTop  = $('statQualificadosTop');
    const statRestantesTop     = $('statRestantesTop');

    const waitingState         = $('waitingState');
    const leadState            = $('leadState');
    const btnVerificar         = $('btnVerificar');
    const waitingHistorico     = $('waitingHistorico');
    const historicoCountEspera = $('historicoCountEspera');

    const leadNome             = $('leadNome');
    const leadTelefone         = $('leadTelefone');
    const leadOrigem           = $('leadOrigem');
    const btnLigar             = $('btnLigar');
    const btnWhatsApp          = $('btnWhatsApp');
    const callNotice           = $('callNotice');
    const callNoticeText       = $('callNoticeText');
    const resultList           = $('resultList');
    const observacao           = $('observacao');

    const btnHistoricoEspera = $('btnHistoricoEspera');
    const btnHistorico         = $('btnHistorico');
    const historicoCount       = $('historicoCount');
    const modalHistorico       = $('modalHistorico');
    const btnFecharHistorico   = $('btnFecharHistorico');
    const historicoLista       = $('historicoLista');
    const historicoVazio       = $('historicoVazio');
    const historicoResumo      = $('historicoResumo');

    const modalLigar           = $('modalLigar');
    const modalLigarNome       = $('modalLigarNome');
    const modalLigarNumero     = $('modalLigarNumero');
    const btnFecharLigar       = $('btnFecharLigar');
    const btnCopiarNumero      = $('btnCopiarNumero');
    const btnModalWhatsApp     = $('btnModalWhatsApp');

    const modalAgendamento          = $('modalAgendamento');
    const agendamentoTitulo         = $('agendamentoTitulo');
    const agendamentoSubtitulo      = $('agendamentoSubtitulo');
    const agendamentoLeadNome       = $('agendamentoLeadNome');
    const agendamentoLeadTelefone   = $('agendamentoLeadTelefone');
    const agendamentoData           = $('agendamentoData');
    const agendamentoHora           = $('agendamentoHora');
    const agendamentoLocal          = $('agendamentoLocal');
    const agendamentoDataError      = $('agendamentoDataError');
    const agendamentoHoraError      = $('agendamentoHoraError');
    const btnFecharAgendamento      = $('btnFecharAgendamento');
    const btnCancelarAgendamento    = $('btnCancelarAgendamento');
    const btnSalvarAgendamento      = $('btnSalvarAgendamento');
    const btnSalvarAgendamentoTexto = $('btnSalvarAgendamentoTexto');

    const carteiraSelect   = $('carteiraSelect');
    const carteiraTrigger  = $('carteiraTrigger');
    const carteiraMenu     = $('carteiraMenu');
    const carteiraNome     = $('carteiraNome');
    const carteiraBadge    = $('carteiraBadge');

    const notifContainer   = $('notifContainer');
    const toast            = $('toast');

    /* =========================================================
       TOAST
       ========================================================= */
    function mostrarToast(msg, tipo = 'info') {
        if (!toast) return;
        toast.textContent = msg;
        toast.className = `toast show ${tipo}`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.className = 'toast', 2800);
    }

    /* =========================================================
       INIT
       ========================================================= */
    async function init() {
        const nome = AuthSession.getItem('sr_usuario') || 'Corretor';
        if (headerUserName) headerUserName.textContent = nome.split(' ')[0];

        if (btnVerificar) btnVerificar.addEventListener('click', () => carregarCena());
        if (btnLigar)     btnLigar.addEventListener('click', handleLigar);
        if (btnWhatsApp)  btnWhatsApp.addEventListener('click', handleWhatsApp);

        if (resultList) {
            resultList.querySelectorAll('.result-tag').forEach(btn => {
                btn.addEventListener('click', () => handleTagClick(btn));
            });
        }

        if (btnHistorico)       btnHistorico.addEventListener('click', abrirHistorico);
        if (btnHistoricoEspera) btnHistoricoEspera.addEventListener('click', abrirHistorico);
        if (btnFecharHistorico) btnFecharHistorico.addEventListener('click', fecharHistorico);
        if (modalHistorico) {
            modalHistorico.addEventListener('click', (e) => {
                if (e.target === modalHistorico) fecharHistorico();
            });
        }

        if (btnModalWhatsApp) btnModalWhatsApp.addEventListener('click', e => { e.preventDefault(); void handleWhatsApp(); });
        iniciarAbordagens();
        if (btnFecharLigar) btnFecharLigar.addEventListener('click', () => modalLigar.style.display = 'none');
        if (modalLigar) {
            modalLigar.addEventListener('click', (e) => {
                if (e.target === modalLigar) modalLigar.style.display = 'none';
            });
        }
        if (btnCopiarNumero) btnCopiarNumero.addEventListener('click', copiarNumero);

        if (btnFecharAgendamento)   btnFecharAgendamento.addEventListener('click', fecharModalAgendamento);
        if (btnCancelarAgendamento) btnCancelarAgendamento.addEventListener('click', fecharModalAgendamento);
        if (btnSalvarAgendamento)   btnSalvarAgendamento.addEventListener('click', salvarAgendamento);
        if (modalAgendamento) {
            modalAgendamento.addEventListener('click', (e) => {
                if (e.target === modalAgendamento) fecharModalAgendamento();
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (modalHistorico)   modalHistorico.style.display = 'none';
                if (modalLigar)       modalLigar.style.display = 'none';
                if (modalAgendamento) modalAgendamento.style.display = 'none';
                const editor = document.querySelector('.tag-editor');
                if (editor) editor.remove();
            }
        });

        if (carteiraTrigger && carteiraMenu) {
            carteiraTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const aberto = carteiraMenu.classList.contains('open');
                if (aberto) {
                    fecharMenuCarteiras();
                } else {
                    carregarMinhasCarteiras().then(() => {
                        renderizarMenuCarteiras();
                        abrirMenuCarteiras();
                    });
                }
            });

            document.addEventListener('click', (e) => {
                if (carteiraSelect && !carteiraSelect.contains(e.target)) {
                    fecharMenuCarteiras();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') fecharMenuCarteiras();
            });
        }

        // DELEGAÇÃO no histórico (o container vive sempre, os botões são dinâmicos)
        if (historicoLista && !historicoLista.dataset.delegado) {
            historicoLista.addEventListener('click', (e) => {
                const btn = e.target.closest('.tag-editavel');
                if (!btn) return;
                e.preventDefault();
                e.stopPropagation();
                abrirSeletorTag(btn);
            });
            historicoLista.dataset.delegado = '1';
        }

        // Verifica se veio ?lista=X na URL
        const params = new URLSearchParams(window.location.search);
        const listaUrl = params.get('lista') ? Number(params.get('lista')) : null;

        await carregarMinhasCarteiras();

        if (listaUrl) {
            carteiraAtiva = minhasCarteiras.find(c => c.id === listaUrl) || null;
        }
        if (listaUrl && !carteiraAtiva) {
            mostrarToast('Carteira indisponível para este corretor.', 'error');
            return;
        }
        if (carteiraAtiva) {
            salvarCarteiraAtivaLocalStorage(carteiraAtiva.id);
        }

        atualizarBotaoCarteira();
        renderizarMenuCarteiras();

        await carregarCena();

        // Polling de agendamentos
        setTimeout(() => verificarAgendamentos(), 5000);
        setInterval(verificarAgendamentos, 60000);
    }

    /* =========================================================
       CARREGAR CENA
       ========================================================= */
    async function carregarCena() {
        await carregarProximoLead();
    }

    function mostrarTelaEspera() {
        if (waitingState) waitingState.style.display = 'block';
        if (leadState)    leadState.style.display = 'none';
        removerBadgeAgendamento();
    }

    function mostrarTelaLead() {
        if (waitingState) waitingState.style.display = 'none';
        if (leadState)    leadState.style.display = 'block';
    }

    /* =========================================================
       SELETOR DE CARTEIRA
       ========================================================= */
    function salvarCarteiraAtivaLocalStorage(listaId) {
        if (listaId) {
            localStorage.setItem(LS_CARTEIRA_ATIVA, String(listaId));
        } else {
            localStorage.removeItem(LS_CARTEIRA_ATIVA);
        }
    }

    function lerCarteiraAtivaLocalStorage() {
        const raw = localStorage.getItem(LS_CARTEIRA_ATIVA);
        if (!raw) return null;
        const n = Number(raw);
        return isNaN(n) ? null : n;
    }

    async function carregarMinhasCarteiras() {
        try {
            const { carteiras } = await ApiClient.get('/api/corretor/minhas-carteiras');
            minhasCarteiras = carteiras || [];
            return minhasCarteiras;
        } catch (err) {
            console.error('[carteiras] erro:', err);
            minhasCarteiras = [];
            return [];
        }
    }

    function escolherCarteiraAtiva() {
        if (!minhasCarteiras.length) return null;

        const localId = lerCarteiraAtivaLocalStorage();
        if (localId) {
            const daStorage = minhasCarteiras.find(c => c.id === localId && c.restantes > 0);
            if (daStorage) return daStorage;
        }

        const comFila = minhasCarteiras.filter(c => c.restantes > 0);
        if (comFila.length) return comFila[0];

        return null;
    }

    function atualizarBotaoCarteira() {
        if (!carteiraNome || !carteiraBadge) return;

        if (!carteiraAtiva) {
            carteiraNome.textContent = 'Todas as carteiras';
            carteiraBadge.textContent = minhasCarteiras.reduce((total, c) => total + Number(c.restantes || 0), 0);
            if (headerCarteiraNome) headerCarteiraNome.textContent = 'Prospecção ativa';
            return;
        }

        carteiraNome.textContent = carteiraAtiva.nome;
        carteiraBadge.textContent = carteiraAtiva.restantes;
        if (headerCarteiraNome) headerCarteiraNome.textContent = carteiraAtiva.nome;
    }

    function renderizarMenuCarteiras() {
        if (!carteiraMenu) return;

        if (!minhasCarteiras.length) {
            carteiraMenu.innerHTML = `
                <div class="custom-select-empty" style="padding: 1rem; text-align: center; color: #7a8ba8; font-size: 0.85rem;">
                    Você ainda não tem carteiras.
                </div>
            `;
            return;
        }

        carteiraMenu.innerHTML = `<button type="button" class="carteira-opcao ${visaoGeral ? 'atual' : ''}" data-lista-id="">Todas as carteiras</button>` + CarteiraCategorias.renderizar(minhasCarteiras, c => {
            const atual = carteiraAtiva && c.id === carteiraAtiva.id;
            const concluida = c.restantes === 0;

            const classes = [
                'carteira-opcao',
                atual ? 'atual' : '',
                concluida ? 'concluida' : ''
            ].filter(Boolean).join(' ');

            const status = concluida ? '✓ Concluída' : (c.restantes + ' na fila');

            return `
                <button type="button"
                        class="${classes}"
                        data-lista-id="${c.id}"
                        ${concluida ? 'disabled' : ''}>
                    <i class="fas fa-folder-open opt-icon"></i>
                    <span class="opt-nome">${escapeHtml(c.nome)}</span>
                    <span class="opt-status">${status}</span>
                </button>
            `;
        });

        carteiraMenu.querySelectorAll('.carteira-opcao:not(.concluida)').forEach(opc => {
            opc.addEventListener('click', async () => {
                const listaId = Number(opc.dataset.listaId);
                await trocarCarteira(listaId);
            });
        });
    }

    async function trocarCarteira(listaId) {
        const nova = minhasCarteiras.find(c => c.id === listaId) || null;
        if (listaId && !nova) return;
        visaoGeral = !listaId;

        historyPage=1; $('historySearch').value='';
        carteiraAtiva = nova;
        salvarCarteiraAtivaLocalStorage(listaId);
        atualizarBotaoCarteira();
        renderizarMenuCarteiras();
        fecharMenuCarteiras();

        mostrarToast('Trocando para: ' + (nova ? nova.nome : 'Todas as carteiras'), 'info');

        await carregarProximoLead();
        await atualizarEstatisticas();
    }

    function abrirMenuCarteiras() {
        if (!carteiraMenu || !carteiraTrigger) return;
        carteiraMenu.classList.add('open');
        carteiraTrigger.classList.add('open');
    }

    function fecharMenuCarteiras() {
        if (!carteiraMenu || !carteiraTrigger) return;
        carteiraMenu.classList.remove('open');
        carteiraTrigger.classList.remove('open');
    }

    /* =========================================================
       PRÓXIMO LEAD
       ========================================================= */
    async function carregarProximoLead() {
        const request=++leadRequest;
        processando=true;
        $('resumeProspecting').hidden=true;
        void abrirHistorico();
        try {
            removerBadgeAgendamento();

            let url = '/api/corretor/proximo-lead';
            if (carteiraAtiva && carteiraAtiva.id) {
                url += '?lista_id=' + carteiraAtiva.id;
            }

            const { lead } = await ApiClient.get(url);
            if(request!==leadRequest)return;

            if (!lead) {
                await carregarMinhasCarteiras();
                leadAtual = null;
                if (carteiraAtiva) {
                    mostrarToast('Você concluiu a carteira selecionada! 🎉', 'success');
                }

                await mostrarTelaEsperaInteligente();
                return;
            }

            leadAtual = lead;
            processando = false;
            if (btnWhatsApp) btnWhatsApp.querySelector('span').textContent = 'WhatsApp';

            if (leadNome)     leadNome.textContent = lead.nome;
            if (leadTelefone) leadTelefone.textContent = Acoes.formatarTelefone(lead.telefone) || lead.telefone;
            if (leadOrigem)   leadOrigem.textContent = lead.lista_nome || 'SR Lançamentos';

            if (resultList) {
                resultList.querySelectorAll('.result-tag').forEach(btn => {
                    btn.classList.remove('processing');
                });
            }

            if (observacao) observacao.value = '';
            if (callNotice) callNotice.style.display = 'none';

            mostrarTelaLead();
            void atualizarEstatisticas();

        } catch (err) {
            if(request!==leadRequest)return;
            console.error('[prospeccao] erro ao carregar lead:', err);
            mostrarToast(err.message || 'Erro ao carregar.', 'error');
        } finally {
            if(request===leadRequest)processando = false;
        }
    }

    /* =========================================================
       TELA DE ESPERA
       ========================================================= */
    async function mostrarTelaEsperaInteligente() {
        if (waitingState) waitingState.style.display = 'block';
        if (leadState)    leadState.style.display = 'none';

        try {
            const stats = await ApiClient.get('/api/corretor/estatisticas?resumo=1');
            const temHistorico = stats.trabalhados > 0;

            const waitingIcon  = $('waitingIcon');
            const waitingTitle = $('waitingTitle');
            const waitingText  = $('waitingText');
            const waitingPulse = $('waitingPulse');

            if (temHistorico) {
                waitingState.classList.add('all-done');
                if (waitingIcon)  waitingIcon.innerHTML = '<i class="fas fa-check-double"></i>';
                if (waitingTitle) waitingTitle.textContent = 'Você concluiu sua carteira! 🎉';
                if (waitingText)  waitingText.textContent =
                    'Todos os clientes liberados já foram trabalhados. ' +
                    'Assim que o administrador liberar uma nova lista, ela aparecerá aqui automaticamente.';
                if (waitingPulse) waitingPulse.style.display = 'none';
                if (waitingHistorico) waitingHistorico.style.display = 'block';
                if (historicoCountEspera) historicoCountEspera.textContent = stats.trabalhados;
            } else {
                waitingState.classList.remove('all-done');
                if (waitingIcon)  waitingIcon.innerHTML = '<i class="fas fa-hourglass-half"></i>';
                if (waitingTitle) waitingTitle.textContent = 'Aguarde seu gerente liberar sua nova carteira';
                if (waitingText)  waitingText.textContent =
                    'Você está na fila para receber os próximos clientes. ' +
                    'Assim que o administrador liberar uma nova lista, ela aparecerá aqui automaticamente.';
                if (waitingPulse) waitingPulse.style.display = 'flex';
                if (waitingHistorico) waitingHistorico.style.display = 'none';
            }
        } catch (err) {
            console.error('[prospeccao] erro na tela de espera:', err);
        }
    }

    /* =========================================================
       ESTATÍSTICAS
       ========================================================= */
    async function atualizarEstatisticas() {
        const request = ++estatisticasRequest;
        try {
            const listaId = carteiraAtiva ? carteiraAtiva.id : null;
            const url = listaId
                ? `/api/corretor/estatisticas?resumo=1&lista_id=${listaId}`
                : '/api/corretor/estatisticas?resumo=1';

            const stats = await ApiClient.get(url);
            if (request !== estatisticasRequest || listaId !== (carteiraAtiva ? carteiraAtiva.id : null)) return;

            if (progressCount) progressCount.textContent = `${stats.trabalhados} de ${stats.total} trabalhados`;
            const pct = stats.total > 0 ? (stats.trabalhados / stats.total) * 100 : 0;
            if (progressFill) progressFill.style.width = `${pct}%`;

            if (statQualificadosTop) statQualificadosTop.textContent = stats.trabalhados;
            if (statRestantesTop)    statRestantesTop.textContent    = stats.restantes;
            if (historicoCount)       historicoCount.textContent       = stats.trabalhados;
            if (historicoCountEspera) historicoCountEspera.textContent = stats.trabalhados;

            if (resultList) {
                resultList.querySelectorAll('.result-tag').forEach(btn => {
                    const tag = btn.dataset.tag;
                    const count = (stats.porTag && stats.porTag[tag]) || 0;
                    const el = btn.querySelector('.tag-count');
                    if (el) el.textContent = `+${count}`;
                });
            }
        } catch (err) {
            console.error('[prospeccao] erro nas estatísticas:', err);
        }
    }

    /* =========================================================
       LIGAR
       ========================================================= */
    function handleLigar() {
        if (!leadAtual) return;

        window.ContatoEvents?.record('ligacao', leadAtual.id);
        const res = Acoes.ligar(leadAtual.telefone);
        if (!res.ok) {
            mostrarToast(res.erro || 'Telefone inválido.', 'error');
            return;
        }

        const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        if (res.modo === 'desktop') {
            if (modalLigarNome)   modalLigarNome.textContent = leadAtual.nome;
            if (modalLigarNumero) modalLigarNumero.textContent = Acoes.formatarTelefone(leadAtual.telefone);
            if (btnModalWhatsApp) btnModalWhatsApp.href = Acoes.linkWhatsApp(
                leadAtual,
                AuthSession.getItem('sr_usuario') || 'Corretor'
            );
            if (modalLigar) modalLigar.style.display = 'flex';
        }

        if (callNoticeText) callNoticeText.textContent = `Chamada iniciada às ${hora}. Registre o resultado abaixo.`;
        if (callNotice)     callNotice.style.display = 'flex';
    }

    /* =========================================================
       WHATSAPP
       ========================================================= */
    async function handleWhatsApp() {
        if (!leadAtual || processando || preparandoWhatsApp) return;
        const lead = leadAtual;
        const numero = Acoes.normalizarTelefone(lead.telefone || '');
        if (!numero) { mostrarToast('Telefone inválido.', 'error'); return; }
        const janela = window.open('about:blank', '_blank');
        if (!janela) { mostrarToast('Permita pop-ups para abrir o WhatsApp.', 'error'); return; }
        janela.opener = null;
        preparandoWhatsApp = true;
        const tipo = $('resumeProspecting').hidden ? 'saudacao' : 'follow_up';
        try {
            const { mensagem } = await ApiClient.post(`/api/corretor/abordagens/${lead.lista_id}/proxima`, { tipo });
            const url = Acoes.linkWhatsApp({ ...lead, lista_mensagem: mensagem }, AuthSession.getItem('sr_usuario') || 'Corretor');
            if (tipo === 'follow_up') {
                await ApiClient.patch(`/api/corretor/leads/${lead.id}/qualificacao`, { resultado: 'follow_up' });
                lead.resultado = 'follow_up';
                atualizarCardHistorico(lead.id, 'follow_up');
                window.ContatoEvents?.record('qualificacao', lead.id);
                void atualizarEstatisticas();
            }
            janela.location.href = url;
            window.ContatoEvents?.record('whatsapp', lead.id);
            if (callNoticeText) callNoticeText.textContent = tipo === 'follow_up' ? 'WhatsApp aberto e cliente requalificado como Follow Up.' : 'WhatsApp aberto com mensagem pronta. Registre o resultado abaixo.';
            if (callNotice) callNotice.style.display = 'flex';
            mostrarToast('WhatsApp aberto em nova aba.', 'success');
        } catch (err) {
            janela.close();
            mostrarToast(err.message || 'Não foi possível preparar a mensagem.', 'error');
        } finally { preparandoWhatsApp = false; }
    }

    function iniciarAbordagens() {
        const dialog=$('approachDialog'), select=$('approachWallet'), fields=$('approachFields'), feedback=$('approachFeedback');
        let pedido=0, carregada='', suja=false, salvando=false;
        const inputs=[1,2,3].map(n=>$('approach'+n));
        const follow=$('approachFollow'), save=$('saveApproaches');
        function alterarEstado(texto) { feedback.textContent=texto; }
        async function carregar() {
            const id=select.value, atual=++pedido;
            fields.hidden=true; carregada=''; alterarEstado(id ? 'Carregando abordagens…' : 'Selecione uma carteira para editar.');
            if(!id)return;
            try {
                const data=await ApiClient.get('/api/corretor/abordagens/'+id);
                if(atual!==pedido)return;
                inputs.forEach((el,i)=>el.value=data.saudacoes[i] || ''); follow.value=data.follow_up || '';
                carregada=id; suja=false; fields.hidden=false; alterarEstado('');
            } catch(err) { if(atual===pedido) alterarEstado(err.message || 'Não foi possível carregar.'); }
        }
        $('openApproaches').addEventListener('click', async () => {
            select.innerHTML='<option value="">Selecione uma carteira</option>';
            for(const c of minhasCarteiras){const option=document.createElement('option');option.value=c.id;option.textContent=c.nome;select.append(option);}
            select.value=carteiraAtiva ? String(carteiraAtiva.id) : '';
            fields.hidden=true; suja=false; dialog.showModal();
            await carregar();
        });
        select.addEventListener('change',()=>{ if(suja && !confirm('Descartar alterações não salvas?')) {select.value=carregada;return;} void carregar(); });
        $('approachForm').addEventListener('input',e=>{if(e.target.tagName==='TEXTAREA')suja=true;});
        $('approachForm').addEventListener('click', e => {
            const button=e.target.closest('[data-approach-var]');
            if(!button || salvando) return;
            const campo=$(button.dataset.target), valor=button.dataset.approachVar;
            if(!campo || campo.disabled) return;
            const inicio=campo.selectionStart, fim=campo.selectionEnd;
            if(campo.value.length - (fim-inicio) + valor.length > campo.maxLength) { alterarEstado('Limite de caracteres atingido.'); return; }
            campo.setRangeText(valor, inicio, fim, 'end');
            campo.focus(); suja=true; alterarEstado('');
        });
        function fechar(){ if(salvando)return; if(suja && !confirm('Descartar alterações não salvas?'))return; ++pedido; dialog.close(); }
        $('closeApproaches').addEventListener('click',fechar); $('cancelApproaches').addEventListener('click',fechar);
        dialog.addEventListener('cancel',e=>{if(salvando){e.preventDefault();return;} if(suja && !confirm('Descartar alterações não salvas?'))e.preventDefault(); else ++pedido;});
        $('approachForm').addEventListener('submit',async e=>{
            e.preventDefault(); if(!carregada || select.value!==carregada)return;
            salvando=true; save.disabled=true; select.disabled=true; [...inputs,follow].forEach(el=>el.disabled=true); alterarEstado('Salvando…');
            try {await ApiClient.put('/api/corretor/abordagens/'+carregada,{saudacoes:inputs.map(el=>el.value),follow_up:follow.value});suja=false;alterarEstado('Abordagens salvas para você.');}
            catch(err){alterarEstado(err.message || 'Não foi possível salvar.');}
            finally{salvando=false;save.disabled=false;select.disabled=false;[...inputs,follow].forEach(el=>el.disabled=false);}
        });
    }

    /* =========================================================
       COPIAR NÚMERO
       ========================================================= */
    async function copiarNumero() {
        const texto = modalLigarNumero.textContent;
        try {
            await navigator.clipboard.writeText(texto);
            mostrarToast('Número copiado!', 'success');
        } catch {
            const range = document.createRange();
            range.selectNode(modalLigarNumero);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            document.execCommand('copy');
            mostrarToast('Número copiado!', 'success');
        }
    }

    /* =========================================================
       CLIQUE NA TAG (lead ativo)
       ========================================================= */
    async function handleTagClick(btn) {
        if (!leadAtual || processando) return;

        const tag = btn.dataset.tag;
        window.ContatoEvents?.record('qualificacao', leadAtual.id);

        if (tag === 'agendado' || tag === 'retornar_depois') {
            abrirModalAgendamento({
                leadId: leadAtual.id,
                leadNome: leadAtual.nome,
                leadTelefone: leadAtual.telefone,
                tag,
                modo: 'novo',
                agendamentoAtual: null,
                localAtual: ''
            });
            return;
        }

        await salvarResultadoDireto(leadAtual.id, tag);
    }

    async function salvarResultadoDireto(leadId, tag, agendamentoData = null, agendamentoLocal = null) {
        if (processando) return;
        processando = true;

        const textoObs = observacao ? observacao.value.trim() : '';

        try {
            await ApiClient.post(`/api/corretor/leads/${leadId}/resultado`, {
                resultado: tag,
                observacao: textoObs,
                agendamento_data: agendamentoData,
                agendamento_local: agendamentoLocal
            });

            leadAtual = null;
            mostrarTelaEspera();
            await carregarProximoLead();

        } catch (err) {
            mostrarToast(err.message || 'Erro ao registrar.', 'error');
            processando = false;
        }
    }

    /* =========================================================
       MODAL DE AGENDAMENTO
       ========================================================= */
    function abrirModalAgendamento({ leadId, leadNome, leadTelefone, tag, modo, agendamentoAtual = null, localAtual = '' }) {
        if (!modalAgendamento) {
            console.error('[agendamento] modal não encontrado');
            return;
        }

        agendamentoPendente = { leadId, tag, modo };

        if (tag === 'agendado') {
            if (agendamentoTitulo)    agendamentoTitulo.innerHTML = '<i class="fas fa-calendar-check"></i> Agendamento';
            if (agendamentoSubtitulo) agendamentoSubtitulo.textContent = 'Informe data, hora e local do agendamento';
        } else {
            if (agendamentoTitulo)    agendamentoTitulo.innerHTML = '<i class="fas fa-clock"></i> Retornar depois';
            if (agendamentoSubtitulo) agendamentoSubtitulo.textContent = 'Informe quando quer retornar a ligar';
        }

        if (agendamentoLeadNome)     agendamentoLeadNome.textContent = leadNome || '—';
        if (agendamentoLeadTelefone) agendamentoLeadTelefone.textContent = Acoes.formatarTelefone(leadTelefone) || '—';

        if (agendamentoDataError) agendamentoDataError.classList.remove('visible');
        if (agendamentoHoraError) agendamentoHoraError.classList.remove('visible');
        if (agendamentoData) agendamentoData.classList.remove('error');
        if (agendamentoHora) agendamentoHora.classList.remove('error');

        if (agendamentoAtual) {
            try {
                const dt = parseDataAgendamento(agendamentoAtual);
                const ano    = dt.getFullYear();
                const mes    = String(dt.getMonth() + 1).padStart(2, '0');
                const dia    = String(dt.getDate()).padStart(2, '0');
                const hora   = String(dt.getHours()).padStart(2, '0');
                const minuto = String(dt.getMinutes()).padStart(2, '0');

                if (agendamentoData) agendamentoData.value = `${ano}-${mes}-${dia}`;
                if (agendamentoHora) agendamentoHora.value = `${hora}:${minuto}`;
            } catch {
                if (agendamentoData) agendamentoData.value = '';
                if (agendamentoHora) agendamentoHora.value = '';
            }
        } else {
            if (agendamentoData) agendamentoData.value = '';
            if (agendamentoHora) agendamentoHora.value = '';
        }

        if (agendamentoLocal) agendamentoLocal.value = localAtual || '';

        const hoje = new Date();
        const anoHoje = hoje.getFullYear();
        const mesHoje = String(hoje.getMonth() + 1).padStart(2, '0');
        const diaHoje = String(hoje.getDate()).padStart(2, '0');
        if (agendamentoData) agendamentoData.min = `${anoHoje}-${mesHoje}-${diaHoje}`;

        if (btnSalvarAgendamentoTexto) {
            btnSalvarAgendamentoTexto.textContent = modo === 'novo' ? 'Salvar agendamento' : 'Salvar alteração';
        }

        modalAgendamento.style.display = 'flex';
        setTimeout(() => { if (agendamentoData) agendamentoData.focus(); }, 120);
    }

    function fecharModalAgendamento() {
        if (modalAgendamento) modalAgendamento.style.display = 'none';
        agendamentoPendente = null;
    }

    async function salvarAgendamento() {
        if (!agendamentoPendente) return;

        const { leadId, tag, modo } = agendamentoPendente;

        const data  = agendamentoData ? agendamentoData.value : '';
        const hora  = agendamentoHora ? agendamentoHora.value : '';
        const local = agendamentoLocal ? agendamentoLocal.value.trim() : '';

        let temErro = false;

        if (!data) {
            if (agendamentoDataError) {
                agendamentoDataError.textContent = 'Informe a data.';
                agendamentoDataError.classList.add('visible');
            }
            if (agendamentoData) agendamentoData.classList.add('error');
            temErro = true;
        }

        if (!hora) {
            if (agendamentoHoraError) {
                agendamentoHoraError.textContent = 'Informe a hora.';
                agendamentoHoraError.classList.add('visible');
            }
            if (agendamentoHora) agendamentoHora.classList.add('error');
            temErro = true;
        }

        if (temErro) return;

        const agendamentoDataISO = `${data} ${hora}:00-03:00`;

        if (btnSalvarAgendamento) btnSalvarAgendamento.disabled = true;
        if (btnSalvarAgendamentoTexto) btnSalvarAgendamentoTexto.textContent = 'Salvando...';

        try {
            if (modo === 'novo') {
                await ApiClient.post(`/api/corretor/leads/${leadId}/resultado`, {
                    resultado: tag,
                    observacao: observacao ? observacao.value.trim() : '',
                    agendamento_data: agendamentoDataISO,
                    agendamento_local: local
                });

                mostrarToast(`${tag === 'agendado' ? 'Agendado' : 'Retorno'}: ${formatarDataHora(data, hora)}`, 'success');

                fecharModalAgendamento();
                processando = false;
                leadAtual = null;
                mostrarTelaEspera();
                await carregarProximoLead();

            } else {
                await ApiClient.patch(`/api/corretor/leads/${leadId}/qualificacao`, {
                    resultado: tag,
                    agendamento_data: agendamentoDataISO,
                    agendamento_local: local
                });

                mostrarToast('Agendamento atualizado', 'success');
                fecharModalAgendamento();

                atualizarCardHistorico(leadId, tag, agendamentoDataISO, local);
            }

        } catch (err) {
            mostrarToast(err.message || 'Erro ao salvar.', 'error');
        } finally {
            if (btnSalvarAgendamento) btnSalvarAgendamento.disabled = false;
            if (btnSalvarAgendamentoTexto) {
                btnSalvarAgendamentoTexto.textContent = modo === 'novo' ? 'Salvar agendamento' : 'Salvar alteração';
            }
        }
    }

    /* =========================================================
       HISTÓRICO — ABRE O MODAL COM OS LEADS DA CARTEIRA ATIVA
       ========================================================= */
    async function abrirHistorico() {
        if (!historicoLista) return;
        const request = ++historyRequest;
        const params = new URLSearchParams({status:'trabalhados', pagina:String(historyPage), busca:$('historySearch').value.trim()});
        if(carteiraAtiva?.id) params.set('lista_id',carteiraAtiva.id);
        historicoLista.setAttribute('aria-busy','true');
        $('historyPagination').querySelectorAll('button').forEach(button=>button.disabled=true);
        try {
            const dados=await ApiClient.get('/api/corretor/leads-por-status?'+params);
            if(request!==historyRequest)return;
            historyPage=dados.pagina;
            leadsDaCarteiraAtual=dados.leads || [];
            renderizarListaLeads(leadsDaCarteiraAtual);
            historicoVazio.style.display=dados.total?'none':'block';
            historicoResumo.textContent=`${carteiraAtiva?.nome || 'Todas as carteiras'} · ${dados.total} clientes`;
            $('historyPagination').innerHTML=`<span>${dados.total?(historyPage-1)*30+1:0}–${Math.min(historyPage*30,dados.total)} de ${dados.total}</span><div><button type="button" data-history-page="${historyPage-1}" ${historyPage<=1?'disabled':''} aria-label="Página anterior">‹</button><strong>${historyPage} / ${dados.paginas}</strong><button type="button" data-history-page="${historyPage+1}" ${historyPage>=dados.paginas?'disabled':''} aria-label="Próxima página">›</button></div>`;
        } catch(err) {
            if(request!==historyRequest)return;
            leadsDaCarteiraAtual=[];historicoLista.innerHTML='';historicoVazio.style.display='none';
            historicoResumo.textContent='Não foi possível carregar o histórico.';
            $('historyPagination').innerHTML='<button type="button" data-history-page="1">Tentar novamente</button>';
        } finally { if(request===historyRequest)historicoLista.setAttribute('aria-busy','false'); }
    }

    $('resumeProspecting').addEventListener('click',()=>{if(!processando)void carregarProximoLead();});
    const historyMedia=window.matchMedia('(min-width:1025px)');
    function syncHistoryLayout(){ $('prospectHistory').open=historyMedia.matches; }
    historyMedia.addEventListener('change',syncHistoryLayout);syncHistoryLayout();
    $('historySearch').addEventListener('input',()=>{clearTimeout(historyTimer);++historyRequest;historyTimer=setTimeout(()=>{historyPage=1;void abrirHistorico();},250);});
    $('historyPagination').addEventListener('click',event=>{const button=event.target.closest('[data-history-page]');if(!button||button.disabled)return;historyPage=Number(button.dataset.historyPage);void abrirHistorico();});
    historicoLista.addEventListener('click',event=>{
        if(event.target.closest('.tag-editavel'))return;
        const card=event.target.closest('.historico-item');
        if(card&&!processando)void abrirLeadEspecifico(Number(card.dataset.leadId));
    });

    function renderizarListaLeads(leads) {
        if (!historicoLista) return;

        historicoLista.innerHTML = leads.map(item => {
            const classeCor = tagCor(item.resultado);
            const ehDescartado = item.status === 'descartado' || item.status === 'sem_resposta';
            const data = item.decidido_em
                ? parseDataSegura(item.decidido_em)?.toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo',
                    day: '2-digit', month: '2-digit', year: '2-digit',
                    hour: '2-digit', minute: '2-digit'
                }) || '—'
                : '—';

            let linhaAgendamento = '';
            if (item.agendamento_data) {
                const dtAg = parseDataAgendamento(item.agendamento_data);
                const dtAgStr = dtAg.toLocaleString('pt-BR', {
                    day: '2-digit', month: '2-digit', year: '2-digit',
                    hour: '2-digit', minute: '2-digit'
                });
                linhaAgendamento = `
                    <div class="historico-item-agendamento">
                        <i class="fas fa-calendar-alt"></i>
                        <span>${dtAgStr}${item.agendamento_local ? ` · ${escapeHtml(item.agendamento_local)}` : ''}</span>
                    </div>
                `;
            }

            return `
                <div class="historico-item ${ehDescartado ? 'descartado' : ''}" data-lead-id="${item.id}">
                    <div class="historico-item-top">
                        <button type="button" class="historico-item-nome history-open-lead" data-open-lead="${item.id}">${escapeHtml(item.nome)}</button>
                        <button
                            class="historico-item-tag ${classeCor} tag-editavel"
                            data-lead-id="${item.id}"
                            data-resultado="${item.resultado}"
                            title="Requalificar cliente"
                            type="button"
                        >
                            <span>${escapeHtml(tagParaTexto(item.resultado))}</span>
                            <i class="fas fa-pen" aria-hidden="true"></i>
                        </button>
                    </div>
                    <div class="historico-item-info">
                        <span><i class="fas fa-phone"></i> ${escapeHtml(Acoes.formatarTelefone(item.telefone))}</span>
                        <span class="history-qualified-at"><i class="fas fa-clock" aria-hidden="true"></i> Qualificado em: ${data}</span>
                    </div>
                    ${linhaAgendamento}
                    ${item.observacao
                        ? `<div class="historico-item-obs">
                               <i class="fas fa-comment-dots"></i>
                               <span>${escapeHtml(item.observacao)}</span>
                           </div>`
                        : ''}
                </div>
            `;
        }).join('');
        // Os listeners são tratados por delegação (no init)
    }

    function atualizarCardHistorico(leadId, novaTag, agendamentoDataISO = null, local = '') {
        const btn = document.querySelector(`.historico-item .tag-editavel[data-lead-id="${leadId}"]`);
        if (!btn) return;

        const card = btn.closest('.historico-item');

        btn.dataset.resultado = novaTag;
        btn.className = `historico-item-tag ${tagCor(novaTag)} tag-editavel`;
        btn.innerHTML = `<span>${escapeHtml(tagParaTexto(novaTag))}</span><i class="fas fa-pen" aria-hidden="true"></i>`;

        const ehDescartado = ['sem_interesse', 'telefone_invalido', 'sem_resposta'].includes(novaTag);
        card.classList.toggle('descartado', ehDescartado);

        const linhaAntiga = card.querySelector('.historico-item-agendamento');
        if (linhaAntiga) linhaAntiga.remove();

        if (agendamentoDataISO) {
            const dtAg = parseDataAgendamento(agendamentoDataISO);
            const dtAgStr = dtAg.toLocaleString('pt-BR', {
                day: '2-digit', month: '2-digit', year: '2-digit',
                hour: '2-digit', minute: '2-digit'
            });

            const linhaNova = document.createElement('div');
            linhaNova.className = 'historico-item-agendamento';
            linhaNova.innerHTML = `
                <i class="fas fa-calendar-alt"></i>
                <span>${dtAgStr}${local ? ` · ${escapeHtml(local)}` : ''}</span>
            `;

            const obsAntiga = card.querySelector('.historico-item-obs');
            if (obsAntiga) {
                card.insertBefore(linhaNova, obsAntiga);
            } else {
                card.appendChild(linhaNova);
            }
        }
    }

    function fecharHistorico() {
        if (modalHistorico) modalHistorico.style.display = 'none';
        const editor = document.querySelector('.tag-editor');
        if (editor) editor.remove();
    }

    /* =========================================================
       EDITOR DE TAG INLINE (9 tags)
       ========================================================= */
    function abrirSeletorTag(btn) {
        const leadId = Number(btn.dataset.leadId);
        const resultadoAtual = btn.dataset.resultado;

        const aberto = document.querySelector('.tag-editor');
        if (aberto) aberto.remove();

        const editor = document.createElement('div');
        editor.className = 'tag-editor';
        editor.innerHTML = `
            <div class="tag-editor-header">
                <span>Alterar qualificação</span>
                <button class="tag-editor-close" type="button">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="tag-editor-list">
                ${[
                    { key: 'vendido',           label: 'Vendido',               cor: 'success' },
                    { key: 'agendado',          label: 'Agendado',              cor: 'success' },
                    { key: 'em_atendimento',    label: 'Em atendimento',        cor: 'success' },
                    { key: 'mensagem_enviada',  label: 'Mensagem enviada',      cor: 'warning' },
                    { key: 'retornar_depois',   label: 'Retornar depois',       cor: 'warning' },
                    { key: 'follow_up',         label: 'Follow up',             cor: 'warning' },
                    { key: 'sem_interesse',     label: 'Cliente sem interesse', cor: 'danger'  },
                    { key: 'telefone_invalido', label: 'Telefone inexistente',  cor: 'danger'  },
                    { key: 'sem_resposta',      label: 'Sem resposta',          cor: 'danger'  }
                ].map(t => `
                    <button
                        class="tag-opcao ${t.cor} ${t.key === resultadoAtual ? 'atual' : ''}"
                        type="button"
                        data-novo-resultado="${t.key}"
                    >
                        <span>${t.label}</span>
                        ${t.key === resultadoAtual ? '<i class="fas fa-check"></i>' : ''}
                    </button>
                `).join('')}
            </div>
        `;

        document.body.appendChild(editor);

        const viewport = window.visualViewport;
        const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0;
        const largura = viewport?.width || window.innerWidth;
        const altura = viewport?.height || window.innerHeight;
        const rect = btn.getBoundingClientRect();
        const larguraEditor = Math.min(320, largura - 16);
        editor.style.setProperty('width', larguraEditor + 'px', 'important');
        editor.style.maxHeight = Math.max(80, altura - 16) + 'px';
        const alturaEditor = Math.min(editor.scrollHeight, altura - 16);
        const top = rect.bottom + 8 + alturaEditor <= y + altura - 8
            ? rect.bottom + 8 : Math.max(y + 8, rect.top - alturaEditor - 8);
        editor.style.left = Math.max(x + 8, Math.min(rect.right - larguraEditor, x + largura - larguraEditor - 8)) + 'px';
        editor.style.top = Math.max(y + 8, Math.min(top, y + altura - alturaEditor - 8)) + 'px';

        editor.querySelector('.tag-editor-close').addEventListener('click', () => editor.remove());

        setTimeout(() => {
            const fechar = (e) => {
                if (!editor.contains(e.target) && e.target !== btn) {
                    editor.remove();
                    document.removeEventListener('click', fechar);
                }
            };
            document.addEventListener('click', fechar);
        }, 0);

        editor.querySelectorAll('.tag-opcao').forEach(opc => {
            opc.addEventListener('click', async () => {
                const novoResultado = opc.dataset.novoResultado;
                window.ContatoEvents?.record('qualificacao', leadId);

                if (novoResultado === resultadoAtual) {
                    editor.remove();
                    return;
                }

                if (novoResultado === 'agendado' || novoResultado === 'retornar_depois') {
                    const lead = leadsDaCarteiraAtual.find(l => Number(l.id) === Number(leadId));
                    editor.remove();

                    abrirModalAgendamento({
                        leadId,
                        leadNome: lead ? lead.nome : '—',
                        leadTelefone: lead ? lead.telefone : '—',
                        tag: novoResultado,
                        modo: 'editar',
                        agendamentoAtual: lead ? lead.agendamento_data : null,
                        localAtual: lead ? lead.agendamento_local : ''
                    });
                    return;
                }

                try {
                    await ApiClient.patch(`/api/corretor/leads/${leadId}/qualificacao`, {
                        resultado: novoResultado
                    });

                    mostrarToast(`Alterado para: ${tagParaTexto(novoResultado)}`, 'success');
                    editor.remove();

                    const lead = leadsDaCarteiraAtual.find(l => Number(l.id) === Number(leadId));
                    if (lead) {
                        lead.resultado = novoResultado;
                        lead.status = ['sem_interesse', 'telefone_invalido', 'sem_resposta'].includes(novoResultado)
                            ? 'descartado'
                            : 'qualificado';
                    }

                    atualizarCardHistorico(leadId, novoResultado);

                } catch (err) {
                    console.error('[editar-tag] erro:', err);
                    mostrarToast(err.message || 'Erro ao alterar.', 'error');
                }
            });
        });
    }

    /* =========================================================
       NOTIFICAÇÕES
       ========================================================= */
    async function verificarAgendamentos() {
        try {
            const { agendamentos } = await ApiClient.get('/api/corretor/agendamentos');
            const agora = new Date();

            agendamentos.forEach(ag => {
                if (!ag.agendamento_data) return;

                const dataAgendada = parseDataAgendamento(ag.agendamento_data);
                const diffMin = Math.round((dataAgendada - agora) / 60000);

                const chave30 = `30min-${ag.id}`;
                const chaveHora = `hora-${ag.id}`;

                if (diffMin > 25 && diffMin <= 35 && !agendamentosNotificados[chave30]) {
                    agendamentosNotificados[chave30] = true;
                    mostrarNotificacao({
                        tipo: 'warning',
                        titulo: `Faltam 30min — ${ag.nome}`,
                        msg: `${ag.resultado === 'agendado' ? 'Agendamento' : 'Retorno'} às ${
                            dataAgendada.toLocaleTimeString('pt-BR', {
                                timeZone: 'America/Sao_Paulo',
                                hour: '2-digit',
                                minute: '2-digit'
                            })
                        }${ag.agendamento_local ? ` · ${ag.agendamento_local}` : ''}`,
                        leadId: ag.id
                    });
                }

                if (diffMin >= -5 && diffMin <= 5 && !agendamentosNotificados[chaveHora]) {
                    agendamentosNotificados[chaveHora] = true;
                    mostrarNotificacao({
                        tipo: 'danger',
                        titulo: `É agora! — ${ag.nome}`,
                        msg: `Ligar para ${Acoes.formatarTelefone(ag.telefone)}${
                            ag.agendamento_local ? ` · ${ag.agendamento_local}` : ''
                        }`,
                        leadId: ag.id
                    });
                }
            });

        } catch (err) {
            console.error('[notif] erro:', err);
        }
    }

    function mostrarNotificacao({ tipo, titulo, msg, leadId }) {
        if (!notifContainer) return;

        const el = document.createElement('div');
        el.className = `notif-card ${tipo}`;
        el.innerHTML = `
            <div class="notif-icon">
                <i class="fas ${tipo === 'danger' ? 'fa-bell' : 'fa-clock'}"></i>
            </div>
            <div class="notif-body">
                <span class="notif-title">${escapeHtml(titulo)}</span>
                <span class="notif-msg">${escapeHtml(msg)}</span>
            </div>
            <button class="notif-close" type="button" aria-label="Fechar">
                <i class="fas fa-times"></i>
            </button>
        `;

        el.querySelector('.notif-close').addEventListener('click', (e) => {
            e.stopPropagation();
            el.remove();
        });

        el.addEventListener('click', async (e) => {
            if (e.target.closest('.notif-close')) return;
            el.remove();

            if (leadId) {
                await abrirLeadEspecifico(leadId);
            }
        });

        notifContainer.appendChild(el);

        setTimeout(() => {
            if (el.parentElement) el.remove();
        }, 120000);
    }

    async function abrirLeadEspecifico(leadId) {
        if(processando)return;
        processando=true;
        const request=++leadRequest;
        try {
            const { lead } = await ApiClient.get(`/api/corretor/lead/${leadId}`);
            if(request!==leadRequest)return;

            if (!lead) {
                processando=false;
                mostrarToast('Lead não encontrado.', 'error');
                return;
            }

            leadAtual = lead;
            processando = false;

            if (leadNome)     leadNome.textContent = lead.nome;
            if (leadTelefone) leadTelefone.textContent = Acoes.formatarTelefone(lead.telefone) || lead.telefone;
            if (leadOrigem)   leadOrigem.textContent = lead.lista_nome || 'SR Lançamentos';

            removerBadgeAgendamento();
            mostrarBadgeAgendamento(lead);
            $('resumeProspecting').hidden=false;
            if (btnWhatsApp) btnWhatsApp.querySelector('span').textContent = 'Follow Up';

            if (resultList) {
                resultList.querySelectorAll('.result-tag').forEach(btn => {
                    btn.classList.remove('processing');
                });
            }

            if (observacao) observacao.value = lead.observacao || '';
            if (callNotice) callNotice.style.display = 'none';

            mostrarTelaLead();
            void atualizarEstatisticas();

            leadNome?.focus({preventScroll:true});
            leadState?.scrollIntoView({block:'start',behavior:'auto'});
            mostrarToast('Cliente aberto para novo contato', 'info');

        } catch (err) {
            processando=false;
            console.error('[abrir-lead] erro:', err);
            mostrarToast(err.message || 'Erro ao abrir lead.', 'error');
        }
    }

    function mostrarBadgeAgendamento(lead) {
        const antigo = document.getElementById('badgeAgendamento');
        if (antigo) antigo.remove();

        if (!lead.agendamento_data) return;

        const dt = parseDataAgendamento(lead.agendamento_data);
        const dataStr = dt.toLocaleString('pt-BR', {
            day: '2-digit', month: '2-digit', year: '2-digit',
            hour: '2-digit', minute: '2-digit'
        });

        const badge = document.createElement('div');
        badge.id = 'badgeAgendamento';
        badge.className = 'badge-agendamento';
        badge.innerHTML = `
            <i class="fas fa-calendar-check"></i>
            <span>
                <strong>${lead.resultado === 'agendado' ? 'Agendamento' : 'Retorno'}</strong>
                ${dataStr}
                ${lead.agendamento_local ? ` · ${escapeHtml(lead.agendamento_local)}` : ''}
            </span>
        `;

        const leadCard = document.querySelector('.lead-card');
        if (leadCard) {
            leadCard.insertBefore(badge, leadCard.firstChild);
        }
    }

    function removerBadgeAgendamento() {
        const badge = document.getElementById('badgeAgendamento');
        if (badge) badge.remove();
    }

    /* =========================================================
       UTILS
       ========================================================= */
    function parseDataSegura(iso) {
        if (!iso) return null;
        if (iso instanceof Date) return iso;

        let str = String(iso).trim();
        if (!str || str === 'null' || str === 'undefined') return null;

        str = str.replace(' ', 'T');
        if (str.endsWith('Z')) return new Date(str);

        const match = str.match(/([+-])(\d{2})(:?(\d{2}))?$/);
        if (match) {
            const sinal = match[1];
            const hh = match[2];
            const mm = match[4] || '00';
            str = str.replace(/([+-]\d{2})(:?\d{2})?$/, sinal + hh + ':' + mm);
            return new Date(str);
        }

        return new Date(str + 'Z');
    }

    function tagParaTexto(tag) {
        const mapa = {
            agendado:          'Agendado',
            em_atendimento:    'Em atendimento',
            vendido:           'Vendido',
            mensagem_enviada:  'Mensagem enviada',
            retornar_depois:   'Retornar depois',
            follow_up:         'Follow up',
            sem_interesse:     'Cliente sem interesse',
            telefone_invalido: 'Telefone inexistente',
            sem_resposta:      'Sem resposta'
        };
        return mapa[tag] || tag || '—';
    }

    function tagCor(tag) {
        if (['agendado', 'em_atendimento', 'vendido'].includes(tag)) return 'success';
        if (['mensagem_enviada', 'retornar_depois', 'follow_up'].includes(tag)) return 'warning';
        return 'danger';
    }

    function dataCurta(iso) {
        if (!iso) return '—';
        const d = parseDataSegura(iso);
        if (!d || isNaN(d.getTime())) return '—';
        return d.toLocaleDateString('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: '2-digit'
        });
    }

    function formatarDataHora(dataStr, horaStr) {
        const [ano, mes, dia] = dataStr.split('-');
        return `${dia}/${mes} às ${horaStr}`;
    }

    function parseDataAgendamento(valor) {
        if (!valor) return null;

        const s = String(valor);

        const matchISO = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?Z$/);
        if (matchISO) {
            const [, ano, mes, dia, hora, min, seg] = matchISO;
            return new Date(
                Number(ano), Number(mes) - 1, Number(dia),
                Number(hora), Number(min), Number(seg || 0)
            );
        }

        const matchLocal = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
        if (matchLocal) {
            const [, ano, mes, dia, hora, min, seg] = matchLocal;
            return new Date(
                Number(ano), Number(mes) - 1, Number(dia),
                Number(hora), Number(min), Number(seg || 0)
            );
        }

        if (/[+-]\d{2}:?\d{2}$/.test(s)) {
            return new Date(s);
        }

        return new Date(s);
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /* =========================================================
       START
       ========================================================= */
    init();

});
