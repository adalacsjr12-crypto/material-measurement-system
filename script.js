// Armazenamento de medições
let measurements = JSON.parse(localStorage.getItem('measurements')) || [];
let charts = {};

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    loadMeasurements();
    setupEventListeners();
    initializeCharts();
    populateYearFilter();
    setCurrentPeriod();
});

function setupEventListeners() {
    document.getElementById('quickForm').addEventListener('submit', handleQuickEntry);
}

function setCurrentPeriod() {
    const now = new Date();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const currentYear = now.getFullYear();

    document.getElementById('quickMes').value = currentMonth;
    document.getElementById('quickAno').value = currentYear;
}

function populateYearFilter() {
    const yearFilter = document.getElementById('filterYear');
    const currentYear = new Date().getFullYear();

    // Adicionar anos de 2020 até ano atual + 1
    for (let year = 2020; year <= currentYear + 1; year++) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        yearFilter.appendChild(option);
    }
}

function handleQuickEntry(e) {
    e.preventDefault();

    const mes = document.getElementById('quickMes').value;
    const ano = document.getElementById('quickAno').value;

    const measurement = {
        id: Date.now(),
        mes: mes,
        ano: ano,
        periodo: `${mes}/${ano}`,
        data: new Date().toLocaleDateString('pt-BR'),
        tecnico: document.getElementById('quickTecnico').value,
        ordem: document.getElementById('quickOrdem').value,
        local: document.getElementById('quickLocal').value,
        gerencia: document.getElementById('quickGerencia').value,
        material: document.getElementById('quickMaterial').value,
        quantidade: parseFloat(document.getElementById('quickQtd').value),
        unidade: document.getElementById('quickUnidade').value,
        preco: parseFloat(document.getElementById('quickPreco').value),
        assinado: document.getElementById('quickAssinado').value
    };

    measurement.total = measurement.quantidade * measurement.preco;

    // Adicionar à lista
    measurements.push(measurement);
    localStorage.setItem('measurements', JSON.stringify(measurements));

    // Limpar apenas campos de material
    document.getElementById('quickMaterial').value = '';
    document.getElementById('quickQtd').value = '';
    document.getElementById('quickPreco').value = '';
    document.getElementById('quickUnidade').value = 'UN';

    // Recarregar tabela e dashboard
    loadMeasurements();
    updateDashboard();

    // Focar no campo de material
    document.getElementById('quickMaterial').focus();

    // Feedback visual
    showToast('✅ Medição adicionada! Dashboard atualizado.');

    // Auto-sync se configurado
    const sheetsUrl = localStorage.getItem('sheetsUrl');
    if (sheetsUrl) {
        setTimeout(() => syncNow(), 1000);
    }
}

function getFilteredMeasurements() {
    const filterMonth = document.getElementById('filterMonth').value;
    const filterYear = document.getElementById('filterYear').value;

    return measurements.filter(m => {
        if (filterMonth && m.mes !== filterMonth) return false;
        if (filterYear && m.ano !== filterYear) return false;
        return true;
    });
}

function applyFilters() {
    loadMeasurements();
    updateDashboard();
}

function loadMeasurements() {
    const tbody = document.getElementById('measurementsBody');
    const footer = document.getElementById('measurementsFooter');

    const filtered = getFilteredMeasurements();

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr class="empty-state"><td colspan="13">Nenhuma medição registrada ainda. Use o formulário acima para começar.</td></tr>';
        footer.style.display = 'none';
        return;
    }

    footer.style.display = 'table-footer-group';

    tbody.innerHTML = '';
    let totalGeral = 0;

    filtered.forEach((m, index) => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td><span class="period-badge">${m.periodo}</span></td>
            <td>${m.data}</td>
            <td>${m.tecnico}</td>
            <td>${m.ordem}</td>
            <td>${m.local}</td>
            <td><span class="badge badge-${m.gerencia.toLowerCase()}">${m.gerencia}</span></td>
            <td>${m.material}</td>
            <td>${m.quantidade.toLocaleString('pt-BR')}</td>
            <td>${m.unidade}</td>
            <td>${formatCurrency(m.preco)}</td>
            <td><strong>${formatCurrency(m.total)}</strong></td>
            <td>${m.assinado}</td>
            <td>
                <button onclick="deleteMeasurement(${m.id})" class="btn-delete" title="Excluir">🗑️</button>
            </td>
        `;
        totalGeral += m.total;
    });

    document.getElementById('totalGeral').innerHTML = `<strong>${formatCurrency(totalGeral)}</strong>`;
}

function updateDashboard() {
    const filtered = getFilteredMeasurements();

    // KPIs
    const totalValue = filtered.reduce((sum, m) => sum + m.total, 0);
    const count = filtered.length;
    const average = count > 0 ? totalValue / count : 0;
    const gerencias = new Set(filtered.map(m => m.gerencia)).size;

    document.getElementById('kpiTotal').textContent = formatCurrency(totalValue);
    document.getElementById('kpiCount').textContent = count;
    document.getElementById('kpiAverage').textContent = formatCurrency(average);
    document.getElementById('kpiGerencias').textContent = gerencias;

    // Atualizar gráficos
    updateMonthlyChart(filtered);
    updateGerenciaChart(filtered);
    updateTecnicoChart(filtered);
    updateLocalChart(filtered);
}

function initializeCharts() {
    // Configuração padrão
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#666';

    // Gráfico de Evolução Mensal
    const monthlyCtx = document.getElementById('monthlyChart').getContext('2d');
    charts.monthly = new Chart(monthlyCtx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Valor Total',
                data: [],
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => 'R$ ' + value.toLocaleString('pt-BR')
                    }
                }
            }
        }
    });

    // Gráfico de Gerência (Pizza)
    const gerenciaCtx = document.getElementById('gerenciaChart').getContext('2d');
    charts.gerencia = new Chart(gerenciaCtx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: ['#ffeaa7', '#74b9ff', '#a29bfe', '#fdcb6e']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });

    // Gráfico de Técnicos (Barras)
    const tecnicoCtx = document.getElementById('tecnicoChart').getContext('2d');
    charts.tecnico = new Chart(tecnicoCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Valor Total',
                data: [],
                backgroundColor: '#00d4aa'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => 'R$ ' + value.toLocaleString('pt-BR')
                    }
                }
            }
        }
    });

    // Gráfico de Locais (Barras)
    const localCtx = document.getElementById('localChart').getContext('2d');
    charts.local = new Chart(localCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Valor Total',
                data: [],
                backgroundColor: '#764ba2'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => 'R$ ' + value.toLocaleString('pt-BR')
                    }
                }
            }
        }
    });

    updateDashboard();
}

function updateMonthlyChart(data) {
    const monthlyData = {};

    data.forEach(m => {
        const key = m.periodo;
        if (!monthlyData[key]) {
            monthlyData[key] = 0;
        }
        monthlyData[key] += m.total;
    });

    const sortedKeys = Object.keys(monthlyData).sort((a, b) => {
        const [mesA, anoA] = a.split('/');
        const [mesB, anoB] = b.split('/');
        return new Date(anoA, mesA - 1) - new Date(anoB, mesB - 1);
    });

    const monthNames = {
        '01': 'Jan', '02': 'Fev', '03': 'Mar', '04': 'Abr',
        '05': 'Mai', '06': 'Jun', '07': 'Jul', '08': 'Ago',
        '09': 'Set', '10': 'Out', '11': 'Nov', '12': 'Dez'
    };

    charts.monthly.data.labels = sortedKeys.map(key => {
        const [mes, ano] = key.split('/');
        return `${monthNames[mes]}/${ano}`;
    });
    charts.monthly.data.datasets[0].data = sortedKeys.map(key => monthlyData[key]);
    charts.monthly.update();
}

function updateGerenciaChart(data) {
    const gerenciaData = {};

    data.forEach(m => {
        if (!gerenciaData[m.gerencia]) {
            gerenciaData[m.gerencia] = 0;
        }
        gerenciaData[m.gerencia] += m.total;
    });

    charts.gerencia.data.labels = Object.keys(gerenciaData);
    charts.gerencia.data.datasets[0].data = Object.values(gerenciaData);
    charts.gerencia.update();
}

function updateTecnicoChart(data) {
    const tecnicoData = {};

    data.forEach(m => {
        if (!tecnicoData[m.tecnico]) {
            tecnicoData[m.tecnico] = 0;
        }
        tecnicoData[m.tecnico] += m.total;
    });

    const sorted = Object.entries(tecnicoData)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    charts.tecnico.data.labels = sorted.map(([name]) => name);
    charts.tecnico.data.datasets[0].data = sorted.map(([, value]) => value);
    charts.tecnico.update();
}

function updateLocalChart(data) {
    const localData = {};

    data.forEach(m => {
        if (!localData[m.local]) {
            localData[m.local] = 0;
        }
        localData[m.local] += m.total;
    });

    const sorted = Object.entries(localData)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    charts.local.data.labels = sorted.map(([name]) => name);
    charts.local.data.datasets[0].data = sorted.map(([, value]) => value);
    charts.local.update();
}

function deleteMeasurement(id) {
    if (confirm('Deseja realmente excluir esta medição?')) {
        measurements = measurements.filter(m => m.id !== id);
        localStorage.setItem('measurements', JSON.stringify(measurements));
        loadMeasurements();
        updateDashboard();
        showToast('🗑️ Medição excluída!');
    }
}

function clearAllMeasurements() {
    if (confirm('⚠️ Deseja realmente limpar TODAS as medições? Esta ação não pode ser desfeita!')) {
        measurements = [];
        localStorage.setItem('measurements', JSON.stringify(measurements));
        loadMeasurements();
        updateDashboard();
        showToast('🗑️ Todas as medições foram removidas!');
    }
}

function exportToExcel() {
    if (measurements.length === 0) {
        alert('Nenhuma medição para exportar!');
        return;
    }

    const wb = XLSX.utils.book_new();

    // Aba 1: Todas as medições
    const excelData = [
        ['PERÍODO', 'DATA', 'TÉCNICO', 'ORDEM', 'LOCAL', 'GERÊNCIA', 'MATERIAL APLICADO', 'QT', 'UNIDADE', 'PREÇO', 'VALOR TOTAL', 'ASSINADO POR']
    ];

    measurements.forEach(m => {
        excelData.push([
            m.periodo,
            m.data,
            m.tecnico,
            m.ordem,
            m.local,
            m.gerencia,
            m.material,
            m.quantidade,
            m.unidade,
            m.preco,
            m.total,
            m.assinado
        ]);
    });

    const totalGeral = measurements.reduce((sum, m) => sum + m.total, 0);
    excelData.push([]);
    excelData.push(['', '', '', '', '', '', '', '', '', 'TOTAL GERAL:', totalGeral, '']);

    const ws = XLSX.utils.aoa_to_sheet(excelData);
    ws['!cols'] = [
        { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 15 }, { wch: 20 },
        { wch: 15 }, { wch: 50 }, { wch: 10 }, { wch: 10 }, { wch: 12 },
        { wch: 15 }, { wch: 20 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Medições');

    // Aba 2: Resumo por Gerência
    const summaryData = [['RESUMO POR GERÊNCIA'], [], ['Gerência', 'Quantidade', 'Valor Total']];
    const byGerencia = {};

    measurements.forEach(m => {
        if (!byGerencia[m.gerencia]) {
            byGerencia[m.gerencia] = { count: 0, total: 0 };
        }
        byGerencia[m.gerencia].count++;
        byGerencia[m.gerencia].total += m.total;
    });

    Object.keys(byGerencia).forEach(gerencia => {
        summaryData.push([gerencia, byGerencia[gerencia].count, byGerencia[gerencia].total]);
    });

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo Gerência');

    // Aba 3: Resumo Mensal
    const monthlyData = [['RESUMO MENSAL'], [], ['Período', 'Quantidade', 'Valor Total']];
    const byMonth = {};

    measurements.forEach(m => {
        if (!byMonth[m.periodo]) {
            byMonth[m.periodo] = { count: 0, total: 0 };
        }
        byMonth[m.periodo].count++;
        byMonth[m.periodo].total += m.total;
    });

    Object.keys(byMonth).sort().forEach(periodo => {
        monthlyData.push([periodo, byMonth[periodo].count, byMonth[periodo].total]);
    });

    const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyData);
    XLSX.utils.book_append_sheet(wb, wsMonthly, 'Resumo Mensal');

    // Baixar arquivo
    const filename = `Medicoes_Materiais_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.xlsx`;
    XLSX.writeFile(wb, filename);

    showToast('📥 Excel exportado com sucesso!');
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('show');
    }, 100);

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ========== GOOGLE SHEETS SYNC ==========

function openSyncConfig() {
    const modal = document.getElementById('syncModal');
    modal.style.display = 'flex';

    // Carregar URL salva
    const savedUrl = localStorage.getItem('sheetsUrl');
    if (savedUrl) {
        document.getElementById('sheetsUrl').value = savedUrl;
    }
}

function closeSyncConfig() {
    document.getElementById('syncModal').style.display = 'none';
}

function saveSyncConfig() {
    const url = document.getElementById('sheetsUrl').value.trim();

    if (!url) {
        showSyncStatus('❌ Por favor, insira a URL do Google Apps Script', 'error');
        return;
    }

    if (!url.includes('script.google.com')) {
        showSyncStatus('❌ URL inválida. Deve ser do Google Apps Script', 'error');
        return;
    }

    localStorage.setItem('sheetsUrl', url);
    showSyncStatus('✅ Configuração salva com sucesso!', 'success');

    setTimeout(() => {
        closeSyncConfig();
    }, 1500);
}

async function testConnection() {
    const url = document.getElementById('sheetsUrl').value.trim();

    if (!url) {
        showSyncStatus('❌ Por favor, insira a URL primeiro', 'error');
        return;
    }

    showSyncStatus('🔍 Testando conexão...', 'info');

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.success !== undefined) {
            showSyncStatus('✅ Conexão bem-sucedida!', 'success');
        } else {
            showSyncStatus('⚠️ Resposta inesperada. Verifique a URL', 'warning');
        }
    } catch (error) {
        showSyncStatus('❌ Erro na conexão: ' + error.message, 'error');
    }
}

function showSyncStatus(message, type) {
    const statusDiv = document.getElementById('syncStatus');
    statusDiv.textContent = message;
    statusDiv.className = 'sync-status ' + type;
}

async function syncNow() {
    const url = localStorage.getItem('sheetsUrl');

    if (!url) {
        showToast('⚠️ Configure a sincronização primeiro (botão ⚙️)');
        openSyncConfig();
        return;
    }

    const syncButton = document.getElementById('syncButton');
    const syncIcon = document.getElementById('syncIcon');
    const syncText = document.getElementById('syncText');

    // Indicador de loading
    syncButton.disabled = true;
    syncIcon.textContent = '⏳';
    syncText.textContent = 'Sincronizando...';

    try {
        // 1. Buscar dados do Google Sheets
        const getResponse = await fetch(url);
        const getData = await getResponse.json();

        if (getData.success && getData.data) {
            // Mesclar dados
            const sheetsMeasurements = getData.data.filter(m => m.ID); // Filtrar linhas vazias
            const localMeasurements = measurements;

            // Criar mapa de IDs
            const mergedMap = new Map();

            // Adicionar dados locais
            localMeasurements.forEach(m => {
                mergedMap.set(m.id, m);
            });

            // Adicionar/atualizar com dados do Sheets
            sheetsMeasurements.forEach(m => {
                const measurement = {
                    id: m.ID || m.id,
                    mes: m.Mês || m.mes,
                    ano: m.Ano || m.ano,
                    periodo: m.Período || m.periodo,
                    data: m.Data || m.data,
                    tecnico: m.Técnico || m.tecnico,
                    ordem: m.Ordem || m.ordem,
                    local: m.Local || m.local,
                    gerencia: m.Gerência || m.gerencia,
                    material: m.Material || m.material,
                    quantidade: parseFloat(m.Quantidade || m.quantidade),
                    unidade: m.Unidade || m.unidade,
                    preco: parseFloat(m.Preço || m.preco),
                    total: parseFloat(m.Total || m.total),
                    assinado: m.Assinado || m.assinado
                };
                mergedMap.set(measurement.id, measurement);
            });

            measurements = Array.from(mergedMap.values());
        }

        // 2. Enviar dados mesclados de volta para o Sheets
        const postResponse = await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(measurements)
        });

        // Salvar localmente
        localStorage.setItem('measurements', JSON.stringify(measurements));

        // Atualizar interface
        loadMeasurements();
        updateDashboard();

        syncIcon.textContent = '✅';
        syncText.textContent = 'Sincronizado!';
        showToast('✅ Dados sincronizados com sucesso!');

        setTimeout(() => {
            syncIcon.textContent = '🔄';
            syncText.textContent = 'Sync';
            syncButton.disabled = false;
        }, 2000);

    } catch (error) {
        syncIcon.textContent = '❌';
        syncText.textContent = 'Erro';
        showToast('❌ Erro na sincronização: ' + error.message);

        setTimeout(() => {
            syncIcon.textContent = '🔄';
            syncText.textContent = 'Sync';
            syncButton.disabled = false;
        }, 3000);
    }
}

function viewGuide() {
    window.open('https://github.com/adalacsjr12-crypto/material-measurement-system#sincronização-google-sheets', '_blank');
}

// Auto-sync após adicionar medição
const originalHandleQuickEntry = handleQuickEntry;
handleQuickEntry = function (e) {
    originalHandleQuickEntry(e);

    // Auto-sync se configurado
    const url = localStorage.getItem('sheetsUrl');
    if (url) {
        setTimeout(() => syncNow(), 1000);
    }
};

// Fechar modal ao clicar fora
window.onclick = function (event) {
    const modal = document.getElementById('syncModal');
    if (event.target === modal) {
        closeSyncConfig();
    }
};
