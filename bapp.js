// Configuração do IndexedDB
const dbPromise = idb.openDB('almoxDB', 1, {
    upgrade(db) {
        if (!db.objectStoreNames.contains('itens')) {
            const store = db.createObjectStore('itens', { keyPath: 'codigo' });
            store.createIndex('sessao_idx', 'sessao');
            store.createIndex('prateleira_idx', 'prateleira');
        }
        if (!db.objectStoreNames.contains('imagens')) {
            db.createObjectStore('imagens', { keyPath: 'codigoItem' });
        }
    }
});

// Elementos DOM
const form = document.getElementById('itemForm');
const listaItens = document.getElementById('listaItens');
const contadorItens = document.getElementById('contadorItens');
const barraPesquisa = document.getElementById('barraPesquisa');
const btnPesquisar = document.getElementById('btnPesquisar');
const btnSalvar = document.getElementById('btnSalvar');
const fileUploadArea = document.getElementById('fileUploadArea');

// Evento do formulário
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const item = {
        codigo: document.getElementById('codigo').value.trim(),
        nome: document.getElementById('nome').value.trim(),
        sessao: document.getElementById('sessao').value.trim() || 'Geral',
        prateleira: document.getElementById('prateleira').value.trim() || 'Não especificada',
        dataCadastro: new Date().toISOString()
    };
    
    const fotoFile = document.getElementById('foto').files[0];
    
    try {
        // Mostrar estado de loading
        btnSalvar.classList.add('loading');
        btnSalvar.disabled = true;
        
        await salvarItem(item, fotoFile);
        
        // Mostrar sucesso
        btnSalvar.classList.remove('loading');
        btnSalvar.classList.add('success');
        btnSalvar.innerHTML = '<span class="btn-icon">✅</span> Item Salvo!';
        
        // Resetar formulário
        form.reset();
        resetFileUpload();
        
        // Recarregar lista
        await carregarItens();
        
        // Restaurar botão após 2 segundos
        setTimeout(() => {
            btnSalvar.classList.remove('success');
            btnSalvar.disabled = false;
            btnSalvar.innerHTML = '<span class="btn-icon">💾</span> Salvar Item no Almoxarifado';
        }, 2000);
        
    } catch (error) {
        btnSalvar.classList.remove('loading');
        btnSalvar.disabled = false;
        showNotification('❌ Erro: ' + error.message, 'error');
    }
});

// Função para salvar item
async function salvarItem(item, fotoFile) {
    const db = await dbPromise;
    const tx = db.transaction(['itens', 'imagens'], 'readwrite');
    
    // Verificar se código já existe
    const existe = await tx.objectStore('itens').get(item.codigo);
    if (existe) {
        throw new Error('Código já existe! Use um código único.');
    }
    
    // Salvar item
    await tx.objectStore('itens').add(item);
    
    // Salvar foto se existir
    if (fotoFile) {
        const imagemDataURL = await fileParaBase64(fotoFile);
        await tx.objectStore('imagens').put({
            codigoItem: item.codigo,
            dataURL: imagemDataURL,
            tipo: fotoFile.type,
            nome: fotoFile.name
        });
    }
    
    await tx.done;
}

// Converter arquivo para Base64
function fileParaBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Função de pesquisa
async function pesquisarItens(termo) {
    const db = await dbPromise;
    const tx = db.transaction('itens', 'readonly');
    const todosItens = await tx.objectStore('itens').getAll();
    await tx.done;
    
    if (!termo || termo.trim() === '') {
        return { resultados: todosItens, termo: '' };
    }
    
    termo = termo.toLowerCase().trim();
    
    const resultados = todosItens.filter(item => {
        return (
            (item.codigo && item.codigo.toLowerCase().includes(termo)) ||
            (item.nome && item.nome.toLowerCase().includes(termo)) ||
            (item.sessao && item.sessao.toLowerCase().includes(termo)) ||
            (item.prateleira && item.prateleira.toLowerCase().includes(termo))
        );
    });
    
    return { resultados, termo };
}

// Exibir resultados da pesquisa
async function exibirResultadosPesquisa(resultados, termoBusca = '') {
    const db = await dbPromise;
    const listaItens = document.getElementById('listaItens');
    const contadorItens = document.getElementById('contadorItens');
    
    listaItens.innerHTML = '';
    
    if (!resultados || resultados.length === 0) {
        const mensagem = termoBusca ? 
            `Nenhum item encontrado para "${termoBusca}"` : 
            'Nenhum item cadastrado ainda';
        
        listaItens.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">${termoBusca ? '🔍' : '📦'}</div>
                <p class="empty-text">${mensagem}</p>
                <p class="empty-hint">
                    ${termoBusca ? 'Tente outros termos de busca' : 'Toque em "+ Novo" para começar'}
                </p>
            </div>
        `;
        
        contadorItens.textContent = termoBusca ? '0 itens encontrados' : '0 itens cadastrados';
        return;
    }
    
    // Ordenar por data (mais recentes primeiro)
    resultados.sort((a, b) => new Date(b.dataCadastro) - new Date(a.dataCadastro));
    
    for (const item of resultados) {
        const tx = db.transaction('imagens', 'readonly');
        const imagemObj = await tx.objectStore('imagens').get(item.codigo);
        await tx.done;
        
        const itemCard = document.createElement('div');
        itemCard.className = 'item-card';
        itemCard.innerHTML = `
            <div class="item-header">
                ${imagemObj ? 
                    `<img src="${imagemObj.dataURL}" alt="${item.nome}" class="item-image">` : 
                    `<div class="no-image">📦</div>`
                }
                <div class="item-info">
                    <h3 class="item-name">${item.nome}</h3>
                    <span class="item-code">${item.codigo}</span>
                </div>
            </div>
            
            <div class="item-details">
                <div class="detail-item">
                    <span class="detail-label">Sessão</span>
                    <span class="detail-value">${item.sessao || '—'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Prateleira</span>
                    <span class="detail-value">${item.prateleira || '—'}</span>
                </div>
            </div>
        `;
        
        listaItens.appendChild(itemCard);
    }
    
    // Atualizar contador
    const texto = termoBusca ? 
        `${resultados.length} item${resultados.length !== 1 ? 's' : ''} encontrado${resultados.length !== 1 ? 's' : ''} para "${termoBusca}"` :
        `${resultados.length} item${resultados.length !== 1 ? 's' : ''} cadastrado${resultados.length !== 1 ? 's' : ''}`;
    
    contadorItens.textContent = texto;
}

// Carregar todos os itens
async function carregarItens() {
    const db = await dbPromise;
    const tx = db.transaction('itens', 'readonly');
    const todosItens = await tx.objectStore('itens').getAll();
    await tx.done;
    await exibirResultadosPesquisa(todosItens);
}

// Eventos de pesquisa
btnPesquisar.addEventListener('click', async () => {
    const termo = barraPesquisa.value;
    const { resultados, termo: termoBusca } = await pesquisarItens(termo);
    await exibirResultadosPesquisa(resultados, termoBusca);
});

// Pesquisa em tempo real
let timeoutPesquisa;
barraPesquisa.addEventListener('input', () => {
    clearTimeout(timeoutPesquisa);
    timeoutPesquisa = setTimeout(async () => {
        const termo = barraPesquisa.value;
        const { resultados, termo: termoBusca } = await pesquisarItens(termo);
        await exibirResultadosPesquisa(resultados, termoBusca);
    }, 300);
});

// Pesquisar com Enter
barraPesquisa.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        btnPesquisar.click();
    }
});

// Preview da imagem
document.getElementById('foto').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        fileUploadArea.innerHTML = `
            <div style="text-align: center; padding: 1rem;">
                <img src="${e.target.result}" style="width: 100px; height: 100px; border-radius: 12px; object-fit: cover; margin-bottom: 0.5rem;">
                <div style="color: #10b981; font-size: 0.9rem;">✓ Foto selecionada</div>
                <button type="button" onclick="resetFileUpload()" style="margin-top: 0.5rem; padding: 0.5rem 1rem; background: #ef4444; color: white; border: none; border-radius: 8px; font-size: 0.85rem;">
                    Remover Foto
                </button>
            </div>
        `;
    };
    reader.readAsDataURL(file);
});

// Resetar upload de arquivo
window.resetFileUpload = function() {
    fileUploadArea.innerHTML = `
        <input type="file" 
               id="foto" 
               class="file-input" 
               accept="image/*" 
               capture="environment">
        <div class="file-label">
            <div class="file-icon">📷</div>
            <div>Toque para adicionar foto</div>
            <div class="file-hint">Tire uma foto ou selecione da galeria</div>
        </div>
    `;
    
    // Re-ativar event listener
    document.getElementById('foto').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            fileUploadArea.innerHTML = `
                <div style="text-align: center; padding: 1rem;">
                    <img src="${e.target.result}" style="width: 100px; height: 100px; border-radius: 12px; object-fit: cover; margin-bottom: 0.5rem;">
                    <div style="color: #10b981; font-size: 0.9rem;">✓ Foto selecionada</div>
                    <button type="button" onclick="resetFileUpload()" style="margin-top: 0.5rem; padding: 0.5rem 1rem; background: #ef4444; color: white; border: none; border-radius: 8px; font-size: 0.85rem;">
                        Remover Foto
                    </button>
                </div>
            `;
        };
        reader.readAsDataURL(file);
    });
};

// Mostrar notificação
function showNotification(mensagem, tipo = 'info') {
    const notifAnterior = document.querySelector('.notification');
    if (notifAnterior) {
        notifAnterior.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${tipo}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">${tipo === 'success' ? '✅' : tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span class="notification-text">${mensagem}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => notification.classList.add('show'), 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Carregar itens ao iniciar
document.addEventListener('DOMContentLoaded', carregarItens);