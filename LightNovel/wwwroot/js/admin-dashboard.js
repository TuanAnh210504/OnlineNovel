let currentTransactionPage = 1;
const transactionPageSize = 10; // Can be made dynamic if needed
let currentTransactionSearchTerm = '';
let currentTransactionSearchType = 'UserName'; // Default search type

document.addEventListener('DOMContentLoaded', () => {
    // Check if libraries are present immediately on DOMContentLoaded.
    // If not, it's a fundamental loading issue with the CDN scripts.
    if (typeof React === 'undefined' || typeof ReactDOM === 'undefined' || typeof Recharts === 'undefined') {
        console.error('CRITICAL: React, ReactDOM, or Recharts are not loaded. Check CDN script tags and network activity.');
        const errorMsg = 'Chart libraries (React/Recharts) failed to load. Ensure CDN scripts are loading correctly. Charts cannot be displayed.';
        if (document.getElementById('dashboardChart')) document.getElementById('dashboardChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;
        if (document.getElementById('coinTransactionChart')) document.getElementById('coinTransactionChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;

        // Optionally, still try to load other parts of the dashboard that don't depend on charts
        populateDashboard({}); // Call with empty data or fetch data without chart parts
        loadRecentTransactions(); // This can still proceed

        const dashboardContainer = document.querySelector('.container.mt-4');
        if (dashboardContainer && !dashboardContainer.querySelector('.alert-danger')) {
            const alertDiv = document.createElement('div');
            alertDiv.className = 'alert alert-danger mt-3';
            alertDiv.textContent = 'Error: Core chart libraries failed to load. Some dashboard features may be unavailable. Please check the console for more details.';
            // Prepend to a main content area if available
            const mainContentArea = document.getElementById('dashboard-content') || dashboardContainer;
            mainContentArea.insertBefore(alertDiv, mainContentArea.firstChild);
        }
        return; // Stop further execution if core libraries are missing
    }

    // If libraries are present, proceed as before
    console.log("Chart libraries seem to be loaded. Proceeding with dashboard initialization.");
    loadDashboardData();

    // ... (transaction search button listeners etc.)
    const searchButton = document.getElementById('transactionSearchButton');
    const searchInput = document.getElementById('transactionSearchInput');
    const searchTypeSelect = document.getElementById('transactionSearchType');

    if (searchButton && searchInput && searchTypeSelect) {
        searchButton.addEventListener('click', () => {
            currentTransactionSearchTerm = searchInput.value.trim();
            currentTransactionSearchType = searchTypeSelect.value;
            currentTransactionPage = 1;
            loadRecentTransactions();
        });
        searchInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                searchButton.click();
            }
        });
    } else {
        console.warn("Transaction search elements not found.");
    }
});
function escapeHtml(unsafe) {
    if (unsafe === null || typeof unsafe === 'undefined') return '';
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "'");
}

async function loadRecentTransactions() {
    const transactionsBody = document.getElementById('recentTransactionsBody');
    const paginationUl = document.getElementById('transactionPagination');

    if (transactionsBody) {
        transactionsBody.innerHTML = `<tr><td colspan="5" class="text-center"><div class="spinner-border spinner-border-sm" role="status"><span class="visually-hidden">Loading...</span></div> Loading...</td></tr>`;
    }
    if (paginationUl) {
        paginationUl.innerHTML = ''; // Clear old pagination
    }

    try {
        const params = new URLSearchParams({
            page: currentTransactionPage,
            pageSize: transactionPageSize,
            searchTerm: currentTransactionSearchTerm,
            searchType: currentTransactionSearchType
        });
        const response = await fetch(`/api/AdminAPI/recent-transactions?${params.toString()}`);
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
        }
        const data = await response.json(); // PaginatedResult<CoinTransactionSummary>

        populateRecentTransactionsTable(data.items);
        renderTransactionPagination(data);

    } catch (error) {
        console.error('Failed to load recent transactions:', error);
        if (transactionsBody) {
            transactionsBody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">Failed to load transactions. ${error.message}</td></tr>`;
        }
        if (paginationUl) paginationUl.innerHTML = '';
    }
}

function populateRecentTransactionsTable(transactions) {
    const N_A = "N/A";
    const recentTransactionsTbody = document.getElementById('recentTransactionsBody');
    if (!recentTransactionsTbody) return;

    recentTransactionsTbody.innerHTML = ''; // Clear previous content
    if (transactions && transactions.length > 0) {
        transactions.forEach(transaction => {
            recentTransactionsTbody.innerHTML += `
                <tr>
                    <td>${transaction.userName || N_A}</td>
                    <td>${getTransactionTypeBadge(transaction.type)}</td>
                    <td>${transaction.amount?.toLocaleString() ?? N_A}</td>
                    <td>${formatDate(transaction.createdAt)}</td>
                    <td>${transaction.description || ''}</td>
                </tr>
            `;
        });
    } else {
        recentTransactionsTbody.innerHTML = `<tr><td colspan="5" class="text-center">No transactions found.</td></tr>`;
    }
}

function renderTransactionPagination(paginationData) {
    const paginationUl = document.getElementById('transactionPagination');
    if (!paginationUl) return;

    paginationUl.innerHTML = ''; // Clear existing pagination items
    const totalPages = paginationData.totalPages;
    const currentPage = paginationData.currentPage;

    if (totalPages <= 1) {
        return; // No pagination needed if 0 or 1 page
    }

    let paginationHTML = '';

    // Previous button
    paginationHTML += `
        <li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage - 1}" aria-label="Previous">
                <span aria-hidden="true">«</span>
            </a>
        </li>`;

    // Page numbers logic (similar to HomeAPI.js)
    const maxVisiblePages = 5; // Max number of page links to show (e.g., 1 ... 3 4 5 ... 10)
    let startPage, endPage;

    if (totalPages <= maxVisiblePages) {
        startPage = 1;
        endPage = totalPages;
    } else {
        const maxPagesBeforeCurrentPage = Math.floor(maxVisiblePages / 2);
        const maxPagesAfterCurrentPage = Math.ceil(maxVisiblePages / 2) - 1;
        if (currentPage <= maxPagesBeforeCurrentPage) {
            startPage = 1;
            endPage = maxVisiblePages;
        } else if (currentPage + maxPagesAfterCurrentPage >= totalPages) {
            startPage = totalPages - maxVisiblePages + 1;
            endPage = totalPages;
        } else {
            startPage = currentPage - maxPagesBeforeCurrentPage;
            endPage = currentPage + maxPagesAfterCurrentPage;
        }
    }

    // Always show first page and ellipsis if needed
    if (startPage > 1) {
        paginationHTML += `<li class="page-item"><a class="page-link" href="#" data-page="1">1</a></li>`;
        if (startPage > 2) {
            paginationHTML += '<li class="page-item disabled"><span class="page-link">...</span></li>';
        }
    }

    // Render page links
    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `
            <li class="page-item ${i === currentPage ? 'active' : ''}">
                <a class="page-link" href="#" data-page="${i}">${i}</a>
            </li>`;
    }

    // Always show last page and ellipsis if needed
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHTML += '<li class="page-item disabled"><span class="page-link">...</span></li>';
        }
        paginationHTML += `<li class="page-item"><a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a></li>`;
    }

    // Next button
    paginationHTML += `
        <li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage + 1}" aria-label="Next">
                <span aria-hidden="true">»</span>
            </a>
        </li>`;

    paginationUl.innerHTML = paginationHTML;

    // Add event listeners to new pagination links
    paginationUl.querySelectorAll('a.page-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const pageItem = link.closest('.page-item');
            if (pageItem.classList.contains('disabled') || pageItem.classList.contains('active')) {
                return; // Do nothing if disabled or already active
            }
            const page = parseInt(link.dataset.page);
            if (!isNaN(page)) {
                currentTransactionPage = page;
                loadRecentTransactions();
            }
        });
    });
}
async function loadDashboardData() {
    try {
        const response = await fetch('/api/AdminAPI/dashboard');
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
        }
        const data = await response.json();
        populateDashboard(data);
        initializeCharts(data); // This will now use the dark theme
        loadRecentTransactions();

    } catch (error) {
        console.error('Failed to load dashboard data or initialize parts:', error);
        const dashboardContainer = document.querySelector('.container.mt-4 #dashboard-content') || document.querySelector('.container.mt-4');
        if (dashboardContainer) {
            if (!error.message.includes("Chart libraries")) { // Avoid double error for chart lib issue
                const errorDiv = document.createElement('div');
                errorDiv.className = 'alert alert-danger';
                errorDiv.textContent = `Failed to load dashboard data sections. Error: ${error.message}`;
                dashboardContainer.prepend(errorDiv);
            }
        }
    }
}
//function ensureLibrariesAreReady() {
//    return new Promise((resolve, reject) => {
//        const checkInterval = 100; // ms
//        const maxAttempts = 60; // 6 seconds timeout
//        let attempts = 0;

//        function check() {
//            if (typeof React !== 'undefined' && typeof ReactDOM !== 'undefined' && typeof Recharts !== 'undefined') {
//                console.log("Chart libraries (React, ReactDOM, Recharts) are loaded.");
//                resolve();
//            } else {
//                attempts++;
//                if (attempts < maxAttempts) {
//                    // console.log(`Chart libraries not yet loaded. Attempt ${attempts}/${maxAttempts}. Retrying...`);
//                    setTimeout(check, checkInterval);
//                } else {
//                    console.error('Timeout: Failed to load React, ReactDOM, or Recharts after multiple attempts.');
//                    const errorMsg = 'Chart libraries (React/Recharts) failed to load. Charts cannot be displayed.';
//                    if (document.getElementById('dashboardChart')) document.getElementById('dashboardChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;
//                    if (document.getElementById('coinTransactionChart')) document.getElementById('coinTransactionChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;
//                    reject(new Error(errorMsg));
//                }
//            }
//        }
//        check();
//    });
//}
function populateDashboard(data) {
    const N_A = "N/A";
    // ... (update totalNovels, totalChapters, etc. as before)
    document.getElementById('totalNovels').textContent = data.totalNovels ?? N_A;
    document.getElementById('totalChapters').textContent = data.totalChapters ?? N_A;
    document.getElementById('totalUsers').textContent = data.totalUsers ?? N_A;
    document.getElementById('totalViews').textContent = data.totalViews?.toLocaleString() ?? N_A;
    document.getElementById('totalNovelComments').textContent = data.totalNovelComments ?? N_A;
    document.getElementById('totalChapterComments').textContent = data.totalChapterComments ?? N_A;
    document.getElementById('averageNovelsRating').textContent = data.averageRating ? `${data.averageRating.toFixed(1)}/5` : N_A;
    document.getElementById('totalUserReviews').textContent = data.totalUserReviews ?? N_A;

    document.getElementById('coinsInCirculation').textContent = data.totalCoinsInCirculation?.toLocaleString() ?? N_A;
    document.getElementById('totalCoinsPurchased').textContent = data.totalCoinsPurchased?.toLocaleString() ?? N_A;
    document.getElementById('totalCoinsSpent').textContent = data.totalCoinsSpent?.toLocaleString() ?? N_A;
    document.getElementById('totalRevenue').textContent = data.totalRevenue?.toLocaleString() ?? N_A;


    const topNovelsTbody = document.getElementById('topNovelsBody');
    if (topNovelsTbody) {
        topNovelsTbody.innerHTML = '';
        if (data.topNovels && data.topNovels.length > 0) {
            data.topNovels.forEach((novel, index) => {
                topNovelsTbody.innerHTML += `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${novel.title || N_A}</td>
                        <td>${novel.views?.toLocaleString() ?? N_A}</td>
                        <td>${novel.rating ? novel.rating.toFixed(1) + '/5' : N_A}</td>
                        <td>${novel.chapterCount ?? N_A}</td>
                        <td>
                            <a href="/Admin/NovelManagement/Edit/${novel.id}" class="btn btn-sm btn-primary">Edit</a>
                            <a href="/Novel/Index/${novel.id}" class="btn btn-sm btn-info">Details</a>
                        </td>
                    </tr>
                `;
            });
        } else {
            topNovelsTbody.innerHTML = `<tr><td colspan="6" class="text-center">No top novels found.</td></tr>`;
        }
    }
}

function getTransactionTypeBadge(type) {
    // Assuming TransactionType enum values: Purchase=0, Spend=1, Refund=2, Bonus=3, Expiration=4
    switch (type) {
        case 0: return '<span class="badge bg-success">Purchase</span>';
        case 1: return '<span class="badge bg-danger">Spend</span>';
        case 2: return '<span class="badge bg-info">Refund</span>';
        case 3: return '<span class="badge bg-warning text-dark">Bonus</span>'; // text-dark for better contrast on yellow
        case 4: return '<span class="badge bg-secondary">Expired</span>';
        default: return `<span class="badge bg-light text-dark">Unknown (${type})</span>`;
    }
}

function formatDate(dateString) {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    // Using browser's local time. For specific timezone like Vietnam, server-side formatting or a client-side library is needed.
    return date.toLocaleString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function initializeCharts(dashboardData) {
    if (typeof React === 'undefined' || typeof ReactDOM === 'undefined' || typeof Recharts === 'undefined') {
        console.error('initializeCharts called, but libraries are STILL not loaded. This indicates a severe loading problem.');
        const errorMsg = 'Chart library not available at chart initialization time.';
        if (document.getElementById('dashboardChart')) document.getElementById('dashboardChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;
        if (document.getElementById('coinTransactionChart')) document.getElementById('coinTransactionChart').innerHTML = `<p class="text-danger">${errorMsg}</p>`;
        return;
    }
    console.log("Proceeding with chart initialization...");

    const { useState, useEffect, createElement } = React; // Destructure createElement for convenience
    const { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } = Recharts;

    // --- DARK THEME COLORS ---
    const darkThemeColors = {
        background: 'transparent', // Let the card's bg-dark show through
        text: '#f8f9fa',           // Light text (Bootstrap's default light)
        axisLine: '#6c757d',       // Gray for axis lines (Bootstrap's secondary)
        gridLine: '#495057',       // Darker gray for grid lines (Bootstrap's dark muted)
        tooltipBackground: '#212529', // Very dark (Bootstrap's body-bg for dark theme)
        tooltipText: '#f8f9fa',
        legendText: '#f8f9fa',
        lineStroke: '#00A3FF',     // A brighter blue for lines (adjust to your preference)
        barFill: '#007bff',         // Bootstrap primary blue for bars
        barFillSpent: '#dc3545',    // Bootstrap danger red
        barFillPurchased: '#28a745' // Bootstrap success green
    };

    //function DashboardChart({ initialViewData }) {
    //    const [timeRange, setTimeRange] = useState('monthly');
    //    const [chartType, setChartType] = useState('line');
    //    const [data, setData] = useState(initialViewData || []);
    //    const [loading, setLoading] = useState(false);
    //    const [error, setError] = useState(null);

    //    useEffect(() => {
    //        if (timeRange !== 'monthly' || !initialViewData || initialViewData.length === 0) {
    //            setLoading(true); setError(null);
    //            fetch(`/api/AdminAPI/statistics?timeRange=${timeRange}`)
    //                .then(response => { if (!response.ok) throw new Error(`Fetch error ${response.status}`); return response.json(); })
    //                .then(apiData => { setData(apiData || []); setLoading(false); })
    //                .catch(err => { console.error(err); setError(err.message); setData([]); setLoading(false); });
    //        } else if (timeRange === 'monthly' && initialViewData) {
    //            setData(initialViewData); setError(null);
    //        }
    //    }, [timeRange, initialViewData]); // Added initialViewData back, but effect should handle it

    //    if (loading) return createElement('p', { style: { color: darkThemeColors.text } }, 'Loading chart data...');
    //    if (error) return createElement('p', { className: 'text-danger', style: { color: '#ffc107' } }, `Error loading chart: ${error}`); // Brighter error text
    //    if (!data || data.length === 0) return createElement('p', { style: { color: darkThemeColors.text } }, 'No data available for this period.');

    //    return createElement('div', { className: "bg-dark text-light rounded-lg shadow p-4 mb-4" }, // Added text-light
    //        createElement('div', { className: "d-flex justify-content-between align-items-center mb-4 flex-wrap" },
    //            createElement('h3', { className: "text-lg font-semibold mb-2 mb-md-0" }, "Novel Views Statistics (Based on the changes of users reading histories)"),
    //            createElement('div', { className: "btn-group flex-wrap", role: "group" },
    //                ['weekly', 'monthly', 'yearly'].map(range =>
    //                    createElement('button', {
    //                        key: range, onClick: () => setTimeRange(range), type: "button",
    //                        className: `btn ${timeRange === range ? 'btn-primary' : 'btn-outline-light'}`
    //                    }, range.charAt(0).toUpperCase() + range.slice(1))
    //                ),
    //                ['line', 'bar'].map(type =>
    //                    createElement('button', {
    //                        key: type, onClick: () => setChartType(type), type: "button",
    //                        className: `btn ${chartType === type ? 'btn-info' : 'btn-outline-light'}`
    //                    }, type.charAt(0).toUpperCase() + type.slice(1))
    //                )
    //            )
    //        ),
    //        createElement('div', { style: { height: '256px', width: '100%' } },
    //            createElement(ResponsiveContainer, null,
    //                chartType === 'line' ?
    //                    createElement(LineChart, { data: data, margin: { top: 5, right: 20, left: -5, bottom: 5 } }, // Adjusted margins
    //                        createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: darkThemeColors.gridLine }),
    //                        createElement(XAxis, { dataKey: "name", stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
    //                        createElement(YAxis, { stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
    //                        createElement(Tooltip, {
    //                            contentStyle: { backgroundColor: darkThemeColors.tooltipBackground, border: `1px solid ${darkThemeColors.gridLine}`, borderRadius: '0.25rem' },
    //                            itemStyle: { color: darkThemeColors.tooltipText },
    //                            labelStyle: { color: darkThemeColors.tooltipText, fontWeight: 'bold' },
    //                            cursor: { fill: 'rgba(108, 117, 125, 0.2)' } // Bootstrap secondary with alpha
    //                        }),
    //                        createElement(Legend, { wrapperStyle: { color: darkThemeColors.legendText, paddingTop: '10px' } }),
    //                        createElement(Line, { type: "monotone", dataKey: "views", name: "Views", stroke: darkThemeColors.lineStroke, strokeWidth: 2, activeDot: { r: 6 }, dot: { r: 3, strokeWidth: 1, fill: darkThemeColors.lineStroke } })
    //                    ) :
    //                    createElement(BarChart, { data: data, margin: { top: 5, right: 20, left: -5, bottom: 5 } }, // Adjusted margins
    //                        createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: darkThemeColors.gridLine }),
    //                        createElement(XAxis, { dataKey: "name", stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
    //                        createElement(YAxis, { stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
    //                        createElement(Tooltip, {
    //                            contentStyle: { backgroundColor: darkThemeColors.tooltipBackground, border: `1px solid ${darkThemeColors.gridLine}`, borderRadius: '0.25rem' },
    //                            itemStyle: { color: darkThemeColors.tooltipText },
    //                            labelStyle: { color: darkThemeColors.tooltipText, fontWeight: 'bold' },
    //                            cursor: { fill: 'rgba(108, 117, 125, 0.2)' }
    //                        }),
    //                        createElement(Legend, { wrapperStyle: { color: darkThemeColors.legendText, paddingTop: '10px' } }),
    //                        createElement(Bar, { dataKey: "views", name: "Views", fill: darkThemeColors.barFill })
    //                    )
    //            )
    //        )
    //    );
    //}

    function CoinTransactionChart({ transactionChartData, selectedYear, onYearChange, availableYears }) {
        const currentData = transactionChartData || [];

        if (!currentData || currentData.length === 0) return createElement('p', { style: { color: darkThemeColors.text } }, 'No coin transaction data available for the selected year.');

        return createElement('div', { className: "bg-dark text-light rounded-lg shadow p-4 mb-4" }, // Added text-light
            createElement('div', { className: "d-flex justify-content-between align-items-center mb-4 flex-wrap" },
                createElement('h3', { className: "text-lg font-semibold mb-2 mb-md-0" }, "Coin Transaction History"),
                createElement('div', null,
                    createElement('select', {
                        className: 'form-select form-select-sm bg-dark text-light border-secondary', // Dark theme for select
                        style: { colorScheme: 'dark' }, // Helps with native select styling in dark mode
                        value: selectedYear,
                        onChange: (e) => onYearChange(parseInt(e.target.value))
                    },
                        availableYears.map(year => createElement('option', { key: year, value: year }, year))
                    )
                )
            ),
            createElement('div', { style: { height: '256px', width: '100%' } },
                createElement(ResponsiveContainer, null,
                    createElement(BarChart, { data: currentData, margin: { top: 5, right: 20, left: -5, bottom: 5 } }, // Adjusted margins
                        createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: darkThemeColors.gridLine }),
                        createElement(XAxis, { dataKey: "name", stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
                        createElement(YAxis, { stroke: darkThemeColors.axisLine, tick: { fill: darkThemeColors.text, fontSize: 12 } }),
                        createElement(Tooltip, {
                            contentStyle: { backgroundColor: darkThemeColors.tooltipBackground, border: `1px solid ${darkThemeColors.gridLine}`, borderRadius: '0.25rem' },
                            itemStyle: { color: darkThemeColors.tooltipText },
                            labelStyle: { color: darkThemeColors.tooltipText, fontWeight: 'bold' },
                            cursor: { fill: 'rgba(108, 117, 125, 0.2)' }
                        }),
                        createElement(Legend, { wrapperStyle: { color: darkThemeColors.legendText, paddingTop: '10px' } }),
                        createElement(Bar, { dataKey: "purchased", name: "Coins Purchased", fill: darkThemeColors.barFillPurchased }),
                        createElement(Bar, { dataKey: "spent", name: "Coins Spent", fill: darkThemeColors.barFillSpent })
                    )
                )
            )
        );
    }

    const dashboardChartElement = document.getElementById('dashboardChart');
    const coinTransactionChartElement = document.getElementById('coinTransactionChart');

    if (dashboardChartElement) {
        if (dashboardData && dashboardData.monthlyData) {
            ReactDOM.render(createElement(DashboardChart, { initialViewData: dashboardData.monthlyData }), dashboardChartElement);
        } else {
            dashboardChartElement.innerHTML = '<p class="text-warning">Monthly data for Novel Views chart not available.</p>';
        }
    } else {
        console.warn('dashboardChart element not found');
    }

    if (coinTransactionChartElement) {
        const CoinTransactionChartWrapper = () => {
            const [year, setYear] = useState(new Date().getFullYear());
            const [chartData, setChartData] = useState(dashboardData && dashboardData.coinTransactionData ? dashboardData.coinTransactionData : []);
            const [loading, setLoading] = useState(false);
            const [error, setError] = useState(null);

            const currentYr = new Date().getFullYear();
            const years = Array.from({ length: 5 }, (_, i) => currentYr - i).reverse(); // Show current year last or first as preferred

            useEffect(() => {
                const initialDataIsForCurrentYear = dashboardData && dashboardData.coinTransactionData && dashboardData.coinTransactionData.length > 0;
                // Fetch if year changed OR if it's current year but no initial data was provided for it
                if (year !== new Date().getFullYear() || (year === new Date().getFullYear() && !initialDataIsForCurrentYear)) {
                    setLoading(true); setError(null);
                    fetch(`/api/AdminAPI/coin-transactions-by-year?year=${year}`)
                        .then(response => { if (!response.ok) throw new Error(`Fetch error ${response.status}`); return response.json(); })
                        .then(apiData => { setChartData(apiData || []); setLoading(false); })
                        .catch(err => { console.error(err); setError(err.message); setChartData([]); setLoading(false); });
                } else if (year === new Date().getFullYear() && initialDataIsForCurrentYear) {
                    setChartData(dashboardData.coinTransactionData); // Use initial data if it's for the current year
                    setError(null); // Clear any previous error
                    setLoading(false); // Ensure loading is false
                }
            }, [year, dashboardData.coinTransactionData]); // Depend on coinTransactionData from props to re-evaluate initial load

            if (loading) return createElement('p', { style: { color: darkThemeColors.text } }, `Loading coin transaction data for ${year}...`);
            if (error) return createElement('p', { className: 'text-danger', style: { color: '#ffc107' } }, `Error: ${error}`);

            return createElement(CoinTransactionChart, {
                transactionChartData: chartData,
                selectedYear: year,
                onYearChange: setYear,
                availableYears: years
            });
        };

        if (dashboardData) {
            ReactDOM.render(createElement(CoinTransactionChartWrapper), coinTransactionChartElement);
        } else {
            coinTransactionChartElement.innerHTML = '<p class="text-warning">Initial dashboard data not available for Coin Transaction chart.</p>';
        }
    } else {
        console.warn('coinTransactionChart element not found');
    }
}