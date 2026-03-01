// ==========================================
// 1. CONFIGURATION
// ==========================================
const SHEET_ID = '1acQAhdTTvF0QyWsTiSB3XAe5LHXqSMzeGUF9_FRqATM'; 
const SHEET_NAME = 'Sheet1'; 

let globalData = []; 
let trendChartObj, categoryChartObj;

// ==========================================
// 2. AUTO-CATEGORIZER
// ==========================================
function autoCategorize(merchant, sheetCategory) {
    if (sheetCategory && sheetCategory.toLowerCase() !== 'expense' && sheetCategory !== 'ไม่ได้ระบุ') {
        return sheetCategory;
    }
    if (!merchant) return '💸 โอนเงิน/อื่นๆ';
    
    const m = merchant.toLowerCase();
    if (/ข้าว|อาหาร|ก๋วยเตี๋ยว|เครื่องดื่ม|กาแฟ|ชาบู|หมูกระทะ|คาเฟ่|cafe|coffee|เตี๋ยว|ไก่|หมู|ส้มตำ|ย่างเนย|kfc|mcdonald/.test(m)) return '🍔 อาหาร/เครื่องดื่ม';
    if (/7-11|เซเว่น|lotus|โลตัส|big c|lazada|shopee|mart|ช้อปปิ้ง|ซื้อของ|top|watsons/.test(m)) return '🛒 ช้อปปิ้ง/ของใช้';
    if (/ค่าไฟ|ค่าน้ำ|หอพัก|อินเทอร์เน็ต|ais|true|dtac|บิล|การไฟฟ้า|การประปา/.test(m)) return '🧾 บิล/สาธารณูปโภค';
    if (/น้ำมัน|ปตท|ptt|บางจาก|shell|grab|bolt|เดินทาง|bts|mrt|วิน/.test(m)) return '🚗 เดินทาง/พาหนะ';
    if (/หนังสือ|เครื่องเขียน|ปริ้น|ถ่ายเอกสาร|การศึกษา|b2s|มข|kku/.test(m)) return '📚 การศึกษา';
    if (/ยา|โรงพยาบาล|คลินิก|ฟัน|หมอ/.test(m)) return '💊 สุขภาพ';

    return '💸 โอนเงิน/อื่นๆ';
}

// ==========================================
// 3. CORE FUNCTIONS (ดึงข้อมูล & แปลงฟอร์แมตวันที่แบบแก้บั๊กแล้ว)
// ==========================================
async function fetchData() {
    const btn = document.querySelector('button');
    const statusIndicator = document.getElementById('status-indicator');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังดึงข้อมูล...';

    try {
        statusIndicator.className = "flex items-center justify-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 text-sm grow md:grow-0";
        statusIndicator.innerHTML = '<div class="w-2 h-2 rounded-full bg-green-500 pulse"></div> Sheet Connected';

        const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_NAME}`;
        const response = await fetch(url);
        const text = await response.text();
        
        const startIdx = text.indexOf('{');
        const endIdx = text.lastIndexOf('}');
        const json = JSON.parse(text.substring(startIdx, endIdx + 1));

        const getVal = (cell) => cell ? (cell.f || cell.v || '') : '';

        let data = json.table.rows.map(row => {
            let rawDate = getVal(row.c[0]);
            let formattedDate = rawDate;

            // ระบบแปลงวันที่ (ป้องกันบั๊กปี 2027)
            if (typeof rawDate === 'string') {
                if (rawDate.startsWith('Date')) {
                    let match = rawDate.match(/Date\((\d+),(\d+),(\d+)/);
                    if (match) {
                        let y = match[1];
                        let m = String(parseInt(match[2]) + 1).padStart(2, '0');
                        let d = match[3].padStart(2, '0');
                        formattedDate = `${y}-${m}-${d}`;
                    }
                } else if (rawDate.includes('/')) {
                    let parts = rawDate.split('/');
                    if (parts.length === 3) {
                        if (parts[0].length === 4) {
                            // กรณี YYYY/MM/DD
                            formattedDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
                        } else {
                            // กรณี DD/MM/YYYY
                            let y = parts[2];
                            if (y.length === 2) y = '20' + y;
                            formattedDate = `${y}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                        }
                    }
                }
            }

            return {
                date: formattedDate,
                time: getVal(row.c[1]),
                amount: row.c[2] ? parseFloat(row.c[2].v) : 0,
                merchant: getVal(row.c[3]),
                category: autoCategorize(getVal(row.c[3]), getVal(row.c[4])),
                ref_no: getVal(row.c[5]) || 'NO_REF'
            };
        });

        globalData = data.filter(item => item.date !== '' && item.date.toLowerCase() !== 'date' && item.date !== 'วันที่');
        
        setupMonthSelector();

    } catch (error) {
        console.error(error);
        statusIndicator.className = "flex items-center justify-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-full text-red-400 text-sm grow md:grow-0";
        statusIndicator.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Error';
        alert('ดึงข้อมูลไม่สำเร็จ ตรวจสอบ Sheet ID หรือสิทธิ์การเข้าถึง');
    } finally {
        btn.innerHTML = originalText;
        const now = new Date();
        document.getElementById('kpi-last-update').innerText = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} น.`;
    }
}

// ==========================================
// 4. MULTI-MONTH SYSTEM (เดือนปัจจุบัน = Default)
// ==========================================
function setupMonthSelector() {
    // 1. หาเดือนปัจจุบันจริงๆ ณ วันนี้ (เช่น 2026-03)
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = String(today.getMonth() + 1).padStart(2, '0');
    const currentMonthString = `${currentYear}-${currentMonth}`;

    // 2. ดึงเดือนทั้งหมดที่มีใน Sheet
    let dataMonths = globalData
        .filter(item => item.date && item.date.length >= 7)
        .map(item => item.date.substring(0, 7));
    
    // 3. เอาเดือนปัจจุบันยัดเข้าไปด้วยเสมอ (เผื่อชีตยังไม่มีข้อมูลของเดือนนี้)
    dataMonths.push(currentMonthString);

    // 4. ตัดเดือนอนาคตทิ้ง (กันคนพิมพ์วันที่ใน Sheet ผิดเป็นปี 2027) และลบอันที่ซ้ำกันออก
    const validMonths = dataMonths.filter(m => m <= currentMonthString);
    const months = [...new Set(validMonths)].sort().reverse(); // เรียงจากล่าสุด -> เก่าสุด
    
    const selector = document.getElementById('month-selector');
    selector.innerHTML = '';

    const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

    months.forEach(m => {
        const [year, month] = m.split('-');
        if (month && !isNaN(parseInt(month))) {
            const opt = document.createElement('option');
            opt.value = m;
            
            // เติมคำว่า (ปัจจุบัน) ให้เดือนปัจจุบัน
            if (m === currentMonthString) {
                opt.text = `${thaiMonths[parseInt(month)-1]} ${year} (ปัจจุบัน)`;
            } else {
                opt.text = `${thaiMonths[parseInt(month)-1]} ${year}`;
            }
            
            selector.appendChild(opt);
        }
    });

    // 5. บังคับเลือกเดือนปัจจุบันเสมอตอนโหลดหน้าเว็บ
    selector.value = currentMonthString;
    
    // 6. สั่งอัปเดตหน้าจอให้โชว์ข้อมูลเดือนปัจจุบัน
    filterByMonth(currentMonthString);
}

function filterByMonth(selectedMonth) {
    const monthData = globalData.filter(item => item.date.startsWith(selectedMonth));
    
    const selector = document.getElementById('month-selector');
    let label = "เดือนนี้";
    if (selector.selectedIndex >= 0) {
        label = selector.options[selector.selectedIndex].text.replace(' (ปัจจุบัน)', ''); // ตัดคำว่าปัจจุบันออกตอนโชว์บนการ์ด
    }
    document.getElementById('kpi-month-label').innerText = label;

    const monthTotalAmount = monthData.reduce((sum, item) => sum + item.amount, 0);
    const monthTotalSlips = monthData.length;
    
    const uniqueDays = new Set(monthData.map(item => item.date)).size;
    const avgPerDay = uniqueDays > 0 ? (monthTotalAmount / uniqueDays) : 0;
    
    const today = new Date();
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const todayAmount = globalData.filter(item => item.date === todayString).reduce((sum, item) => sum + item.amount, 0);

    let maxExpense = 0;
    let maxMerchant = "-";
    if (monthData.length > 0) {
        const maxItem = monthData.reduce((prev, current) => (prev.amount > current.amount) ? prev : current);
        maxExpense = maxItem.amount;
        maxMerchant = maxItem.merchant;
    }

    const categorySums = {};
    monthData.forEach(item => {
        categorySums[item.category] = (categorySums[item.category] || 0) + item.amount;
    });
    const topCategory = Object.keys(categorySums).length > 0 ? Object.keys(categorySums).reduce((a, b) => categorySums[a] > categorySums[b] ? a : b) : '-';

    animateValue("kpi-total", 0, monthTotalAmount, 1000, true);
    animateValue("kpi-today", 0, todayAmount, 1000, true);
    animateValue("kpi-avg", 0, avgPerDay, 1000, true);
    animateValue("kpi-count", 0, monthTotalSlips, 1000, false);
    animateValue("kpi-max", 0, maxExpense, 1000, true);
    
    document.getElementById('kpi-max-merchant').innerHTML = `<i class="fa-solid fa-shop"></i> จ่ายให้: <span class="text-white">${maxMerchant}</span>`;
    
    if (topCategory !== '-') {
        document.getElementById('kpi-top-category').innerHTML = `${topCategory} <span class="text-sm font-normal text-gray-400 block lg:inline">(฿${categorySums[topCategory].toLocaleString()})</span>`;
    } else {
        document.getElementById('kpi-top-category').innerHTML = '-';
    }

    updateCharts(monthData, categorySums);
    updateTable(monthData); 
}

// ==========================================
// 5. UPDATE UI
// ==========================================
function updateTable(data) {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    
    const sortedData = [...data].sort((a, b) => new Date(b.date + 'T' + b.time) - new Date(a.date + 'T' + a.time));

    if (sortedData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="px-6 py-8 text-center text-gray-500">ไม่มีข้อมูลการใช้จ่ายในเดือนนี้</td></tr>`;
        return;
    }

    sortedData.forEach((row, index) => {
        setTimeout(() => {
            const statusHtml = row.ref_no === "NO_REF" 
                ? `<span class="px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded-md text-xs border border-yellow-500/30 whitespace-nowrap"><i class="fa-solid fa-triangle-exclamation"></i> รอตรวจสอบ</span>`
                : `<span class="px-2 py-1 bg-green-500/20 text-green-400 rounded-md text-xs border border-green-500/30 whitespace-nowrap"><i class="fa-solid fa-check"></i> บันทึกแล้ว</span>`;

            const tr = document.createElement('tr');
            tr.className = "animate-fade-in";
            tr.innerHTML = `
                <td class="px-4 lg:px-6 py-4 whitespace-nowrap"><i class="fa-regular fa-calendar text-gray-500 mr-2"></i>${row.date}</td>
                <td class="px-4 lg:px-6 py-4 whitespace-nowrap"><i class="fa-regular fa-clock text-gray-500 mr-2"></i>${row.time}</td>
                <td class="px-4 lg:px-6 py-4 font-bold text-white whitespace-nowrap">฿${row.amount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                <td class="px-4 lg:px-6 py-4 max-w-[200px] truncate" title="${row.merchant}">${row.merchant}</td>
                <td class="px-4 lg:px-6 py-4 text-gray-300 whitespace-nowrap">${row.category}</td>
                <td class="px-4 lg:px-6 py-4 text-center">${statusHtml}</td>
            `;
            tbody.appendChild(tr);
        }, index * 30);
    });
}

function updateCharts(data, catData) {
    const dateSums = {};
    const sortedData = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
    sortedData.forEach(item => {
        const shortDate = item.date.substring(5); 
        dateSums[shortDate] = (dateSums[shortDate] || 0) + item.amount;
    });

    Chart.defaults.color = '#888';
    Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.05)';
    Chart.defaults.font.family = "'Kanit', sans-serif";

    const ctxTrend = document.getElementById('trendChart').getContext('2d');
    let gradient = ctxTrend.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(165, 28, 48, 0.5)');
    gradient.addColorStop(1, 'rgba(165, 28, 48, 0.0)');

    if(trendChartObj) trendChartObj.destroy();
    if (Object.keys(dateSums).length === 0) dateSums["ไม่มีข้อมูล"] = 0;

    trendChartObj = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: Object.keys(dateSums),
            datasets: [{
                label: 'ยอดใช้จ่าย (บาท)',
                data: Object.values(dateSums),
                borderColor: '#ff4d4d',
                backgroundColor: gradient,
                borderWidth: 2,
                pointBackgroundColor: '#0a0a0a',
                pointBorderColor: '#ff4d4d',
                pointBorderWidth: 2,
                pointRadius: 4,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });

    const ctxCat = document.getElementById('categoryChart').getContext('2d');
    if(categoryChartObj) categoryChartObj.destroy();
    
    let catLabels = Object.keys(catData);
    let catValues = Object.values(catData);
    let bgColors = ['#A51C30', '#ff4d4d', '#ff8080', '#4A0B14', '#2a2a2a', '#444444'];
    
    if (catLabels.length === 0) {
        catLabels = ["ไม่มีข้อมูล"];
        catValues = [1];
        bgColors = ['#222'];
    }

    categoryChartObj = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: catLabels,
            datasets: [{
                data: catValues,
                backgroundColor: bgColors,
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: { position: 'bottom', labels: { color: '#ccc', usePointStyle: true, padding: 20 } },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.label === "ไม่มีข้อมูล") return " ฿0";
                            return ` ฿${context.raw.toLocaleString()}`;
                        }
                    }
                }
            }
        }
    });
}

function animateValue(id, start, end, duration, isCurrency) {
    const obj = document.getElementById(id);
    if (!obj) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeOut = progress * (2 - progress);
        const current = Math.floor(easeOut * (end - start) + start);
        
        if(isCurrency) {
            obj.innerHTML = current.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
        } else {
            obj.innerHTML = current.toLocaleString();
        }
        
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = isCurrency ? end.toLocaleString(undefined, {minimumFractionDigits: 2}) : end.toLocaleString();
        }
    };
    window.requestAnimationFrame(step);
}

// ==========================================
// 6. INITIALIZATION
// ==========================================
window.onload = () => {
    fetchData();
};