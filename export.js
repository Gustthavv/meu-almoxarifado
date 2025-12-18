// Função para exportar para PDF
async function exportarParaPDF() {
    try {
        const menuBtn = document.querySelector('.menu-btn');
        const originalText = menuBtn.innerHTML;
        menuBtn.innerHTML = '<span>⏳</span> Gerando PDF...';
        
        const db = await idb.openDB('almoxDB', 1);
        const tx = db.transaction('itens', 'readonly');
        const itens = await tx.objectStore('itens').getAll();
        await tx.done;
        
        if (itens.length === 0) {
            showNotification('❌ Nenhum item para exportar!', 'error');
            menuBtn.innerHTML = originalText;
            return;
        }
        
        const dataAtual = new Date().toLocaleDateString('pt-BR');
        const horaAtual = new Date().toLocaleTimeString('pt-BR');
        
        let htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>Inventário Almoxarifado</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; padding: 20px; background: #1e3a8a; color: white; border-radius: 10px; }
                    .logo { width: 80px; height: 80px; }
                    h1 { color: white; margin: 10px 0; }
                    .info { margin: 20px 0; color: #e2e8f0; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th { background-color: #3b82f6; color: white; padding: 12px; text-align: left; }
                    td { padding: 10px; border-bottom: 1px solid #ddd; }
                    tr:nth-child(even) { background-color: #f8fafc; }
                    .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; padding-top: 20px; border-top: 1px solid #ddd; }
                    .total { background-color: #10b981; color: white; padding: 10px; border-radius: 5px; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>📦 Inventário do Almoxarifado</h1>
                    <div class="info">
                        <p><strong>Data:</strong> ${dataAtual} | <strong>Hora:</strong> ${horaAtual}</p>
                        <p><strong>Total de itens:</strong> ${itens.length}</p>
                    </div>
                </div>
                
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Nome</th>
                            <th>Sessão</th>
                            <th>Prateleira</th>
                            <th>Data Cadastro</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        itens.forEach(item => {
            const dataCadastro = new Date(item.dataCadastro).toLocaleDateString('pt-BR');
            htmlContent += `
                <tr>
                    <td><strong>${item.codigo}</strong></td>
                    <td>${item.nome}</td>
                    <td>${item.sessao || '-'}</td>
                    <td>${item.prateleira || '-'}</td>
                    <td>${dataCadastro}</td>
                </tr>
            `;
        });
        
        htmlContent += `
                    </tbody>
                </table>
                
                <div class="total">
                    <p><strong>Resumo:</strong> ${itens.length} itens cadastrados no sistema</p>
                </div>
                
                <div class="footer">
                    <p>Relatório gerado pelo Sistema de Almoxarifado PWA</p>
                    <p>© ${new Date().getFullYear()} - Dados armazenados localmente no dispositivo</p>
                </div>
            </body>
            </html>
        `;
        
        // Criar blob
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        
        a.href = url;
        a.download = `almoxarifado_${dataAtual.replace(/\//g, '-')}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        menuBtn.innerHTML = originalText;
        showNotification('✅ PDF exportado com sucesso!', 'success');
        
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        showNotification('❌ Erro ao gerar PDF', 'error');
        document.querySelector('.menu-btn').innerHTML = '<span>⚙️</span> Menu';
    }
}

// Função para exportar CSV
async function exportarParaCSV() {
    try {
        const db = await idb.openDB('almoxDB', 1);
        const tx = db.transaction('itens', 'readonly');
        const itens = await tx.objectStore('itens').getAll();
        await tx.done;
        
        if (itens.length === 0) {
            showNotification('❌ Nenhum item para exportar!', 'error');
            return;
        }
        
        let csvContent = 'Código,Nome,Sessão,Prateleira,Data Cadastro\n';
        
        itens.forEach(item => {
            const dataCadastro = new Date(item.dataCadastro).toLocaleDateString('pt-BR');
            csvContent += `"${item.codigo}","${item.nome}","${item.sessao || ''}","${item.prateleira || ''}","${dataCadastro}"\n`;
        });
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dataAtual = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        
        a.href = url;
        a.download = `almoxarifado_${dataAtual}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showNotification('✅ CSV exportado com sucesso!', 'success');
        
    } catch (error) {
        console.error('Erro ao exportar CSV:', error);
        showNotification('❌ Erro ao gerar CSV', 'error');
    }
}

// Função para fazer backup completo
async function fazerBackup() {
    try {
        const db = await idb.openDB('almoxDB', 1);
        
        const tx = db.transaction(['itens', 'imagens'], 'readonly');
        const [itens, imagens] = await Promise.all([
            tx.objectStore('itens').getAll(),
            tx.objectStore('imagens').getAll()
        ]);
        await tx.done;
        
        const backupData = {
            itens: itens,
            imagens: imagens.map(img => ({
                codigoItem: img.codigoItem,
                tipo: img.tipo,
                nome: img.nome,
                // Não incluir dataURL completa para evitar arquivos muito grandes
                temFoto: !!img.dataURL
            })),
            metadata: {
                dataBackup: new Date().toISOString(),
                versao: '1.0',
                totalItens: itens.length,
                totalImagens: imagens.length,
                dispositivo: navigator.userAgent
            }
        };
        
        const jsonStr = JSON.stringify(backupData, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dataAtual = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        
        a.href = url;
        a.download = `backup_almoxarifado_${dataAtual}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showNotification('✅ Backup criado com sucesso!', 'success');
        
    } catch (error) {
        console.error('Erro no backup:', error);
        showNotification('❌ Erro ao criar backup', 'error');
    }
}

// Função para limpar dados
async function limparDados() {
    if (!confirm('⚠️ ATENÇÃO: Isso apagará TODOS os seus dados permanentemente!\n\nEsta ação não pode ser desfeita.\n\nTem certeza que deseja continuar?')) {
        return;
    }
    
    try {
        const db = await idb.openDB('almoxDB', 1);
        const tx = db.transaction(['itens', 'imagens'], 'readwrite');
        
        await Promise.all([
            tx.objectStore('itens').clear(),
            tx.objectStore('imagens').clear()
        ]);
        
        await tx.done;
        
        await carregarItens();
        showNotification('🗑️ Todos os dados foram removidos', 'info');
        
    } catch (error) {
        console.error('Erro ao limpar dados:', error);
        showNotification('❌ Erro ao limpar dados', 'error');
    }
}

// Fechar menu ao clicar fora
document.addEventListener('click', (e) => {
    const menu = document.getElementById('dropdownMenu');
    const menuBtn = document.querySelector('.menu-btn');
    
    if (!menu.classList.contains('hidden') && 
        !menu.contains(e.target) && 
        !menuBtn.contains(e.target)) {
        menu.classList.add('hidden');
    }
});